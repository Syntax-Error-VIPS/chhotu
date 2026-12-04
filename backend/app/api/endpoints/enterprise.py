"""Enterprise retail operations: supplier Khata, multi-batch stock, wastage adjustments, and shop backup."""

from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from app.api.endpoints.inventory import _get_client, _handle_db_error, _next_id, get_shop_store, save_local_store
from app.api.endpoints.operations import record_audit_log
from app.core.security import get_current_user, require_roles
from app.schemas.inventory import BackupRestoreRequest, BatchCreate, StockAdjustmentCreate, SupplierPaymentCreate

router = APIRouter()


@router.get("/suppliers")
async def list_supplier_payables(current_user: dict = Depends(get_current_user)):
    """Aggregate purchase invoices and supplier settlements into accounts-payable balances."""
    shop_id = current_user["shopId"]
    supabase = _get_client()
    purchases: list[dict] = []
    payments: list[dict] = []

    if supabase:
        try:
            pres = supabase.table("purchases").select("*").eq("shop_id", shop_id).execute()
            purchases = pres.data or []
            sp_res = supabase.table("supplier_payments").select("*").eq("shop_id", shop_id).order("created_at", desc=True).execute()
            payments = sp_res.data or []
        except Exception as exc:
            _handle_db_error(exc, "list_supplier_payables")
    else:
        store = get_shop_store(shop_id)
        purchases = store["purchases"]
        payments = store["supplier_payments"]

    summary: dict[str, dict] = {}
    for p in purchases:
        sname = (p.get("supplier_name") or "Unknown Supplier").strip()
        key = sname.lower()
        rec = summary.setdefault(key, {
            "supplier_name": sname,
            "total_purchased": 0.0,
            "total_paid": 0.0,
            "balance_due": 0.0,
            "invoice_count": 0,
        })
        rec["total_purchased"] = round(rec["total_purchased"] + float(p.get("total_amount") or 0), 2)
        rec["total_paid"] = round(rec["total_paid"] + float(p.get("paid_amount") or 0), 2)
        rec["invoice_count"] += 1

    for sp in payments:
        sname = (sp.get("supplier_name") or "Unknown Supplier").strip()
        key = sname.lower()
        rec = summary.setdefault(key, {
            "supplier_name": sname,
            "total_purchased": 0.0,
            "total_paid": 0.0,
            "balance_due": 0.0,
            "invoice_count": 0,
        })
        rec["total_paid"] = round(rec["total_paid"] + float(sp.get("amount") or 0), 2)

    for rec in summary.values():
        rec["balance_due"] = round(max(0.0, rec["total_purchased"] - rec["total_paid"]), 2)

    return {
        "suppliers": sorted(summary.values(), key=lambda x: x["balance_due"], reverse=True),
        "purchases": purchases[:50],
        "payments": payments[:50],
    }


@router.post("/suppliers/pay")
async def pay_supplier(
    payload: SupplierPaymentCreate,
    current_user: dict = Depends(require_roles("owner", "manager")),
):
    shop_id = current_user["shopId"]
    actor = current_user.get("name") or "Owner"
    row = {
        "shop_id": shop_id,
        "supplier_name": payload.supplier_name.strip(),
        "purchase_id": payload.purchase_id,
        "amount": round(float(payload.amount), 2),
        "mode": payload.mode,
        "note": payload.note or "",
        "actor_name": actor,
    }
    supabase = _get_client()
    if supabase:
        try:
            res = supabase.table("supplier_payments").insert(row).execute()
            if res.data:
                record_audit_log(shop_id, actor, current_user.get("role", "owner"), "supplier_payment", "supplier", str(res.data[0]["id"]), {"supplier": row["supplier_name"], "amount": row["amount"]})
                return res.data[0]
        except Exception as exc:
            _handle_db_error(exc, "pay_supplier")

    created = {"id": _next_id(), **row, "created_at": datetime.now(timezone.utc).isoformat()}
    get_shop_store(shop_id)["supplier_payments"].insert(0, created)
    save_local_store(shop_id)
    record_audit_log(shop_id, actor, current_user.get("role", "owner"), "supplier_payment", "supplier", str(created["id"]), {"supplier": row["supplier_name"], "amount": row["amount"]})
    return created


@router.get("/products/{product_id}/batches")
async def list_product_batches(product_id: int, current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            res = supabase.table("product_batches").select("*").eq("shop_id", shop_id).eq("product_id", product_id).order("expiry", desc=False).execute()
            return res.data or []
        except Exception as exc:
            _handle_db_error(exc, "list_product_batches")
    return [b for b in get_shop_store(shop_id)["batches"] if b.get("product_id") == product_id]


@router.post("/products/{product_id}/batches")
async def add_product_batch(
    product_id: int,
    payload: BatchCreate,
    current_user: dict = Depends(require_roles("owner", "manager")),
):
    shop_id = current_user["shopId"]
    row = {
        "shop_id": shop_id,
        "product_id": product_id,
        "batch_no": payload.batch_no.strip(),
        "qty": float(payload.qty),
        "cost_price": float(payload.cost_price),
        "expiry": payload.expiry,
    }
    supabase = _get_client()
    if supabase:
        try:
            pres = supabase.table("products").select("*").eq("shop_id", shop_id).eq("id", product_id).limit(1).execute()
            if not pres.data:
                raise HTTPException(status_code=404, detail="Product not found")
            next_stock = round(float(pres.data[0].get("stock") or 0) + row["qty"], 2)
            supabase.table("products").update({"stock": next_stock, "cost_price": row["cost_price"]}).eq("id", product_id).eq("shop_id", shop_id).execute()
            bres = supabase.table("product_batches").insert(row).execute()
            if bres.data:
                record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "batch_added", "product", str(product_id), {"batch_no": row["batch_no"], "qty": row["qty"]})
                return bres.data[0]
        except HTTPException:
            raise
        except Exception as exc:
            _handle_db_error(exc, "add_product_batch")

    store = get_shop_store(shop_id)
    prod = next((p for p in store["products"] if p["id"] == product_id), None)
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")
    prod["stock"] = round(float(prod.get("stock") or 0) + row["qty"], 2)
    prod["cost_price"] = row["cost_price"]
    created = {"id": _next_id(), **row, "created_at": datetime.now(timezone.utc).isoformat()}
    store["batches"].insert(0, created)
    save_local_store(shop_id)
    record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "batch_added", "product", str(product_id), {"batch_no": row["batch_no"], "qty": row["qty"]})
    return created


@router.get("/stock-adjustments")
async def list_stock_adjustments(current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            res = supabase.table("stock_adjustments").select("*").eq("shop_id", shop_id).order("created_at", desc=True).limit(100).execute()
            return res.data or []
        except Exception as exc:
            _handle_db_error(exc, "list_stock_adjustments")
    return get_shop_store(shop_id)["adjustments"][:100]


@router.post("/stock-adjustments")
async def create_stock_adjustment(
    payload: StockAdjustmentCreate,
    current_user: dict = Depends(require_roles("owner", "manager")),
):
    """Record damaged, expired, shrinkage, or physical recount stock changes with audit trail."""
    shop_id = current_user["shopId"]
    actor = current_user.get("name") or "Owner"
    supabase = _get_client()

    if supabase:
        try:
            pres = supabase.table("products").select("*").eq("shop_id", shop_id).eq("id", payload.product_id).limit(1).execute()
            if not pres.data:
                raise HTTPException(status_code=404, detail="Product not found")
            prod = pres.data[0]
            next_stock = round(max(0.0, float(prod.get("stock") or 0) + float(payload.delta)), 3)
            supabase.table("products").update({"stock": next_stock}).eq("id", prod["id"]).eq("shop_id", shop_id).execute()
            row = {
                "shop_id": shop_id,
                "product_id": prod["id"],
                "product_name": prod["name"],
                "delta": float(payload.delta),
                "reason": payload.reason,
                "note": payload.note or "",
                "actor_name": actor,
            }
            ares = supabase.table("stock_adjustments").insert(row).execute()
            record_audit_log(shop_id, actor, current_user.get("role", "owner"), "stock_adjusted", "product", str(prod["id"]), {"delta": payload.delta, "reason": payload.reason})
            return {"adjustment": ares.data[0] if ares.data else row, "new_stock": next_stock}
        except HTTPException:
            raise
        except Exception as exc:
            _handle_db_error(exc, "create_stock_adjustment")

    store = get_shop_store(shop_id)
    prod = next((p for p in store["products"] if p["id"] == payload.product_id), None)
    if not prod:
        raise HTTPException(status_code=404, detail="Product not found")
    next_stock = round(max(0.0, float(prod.get("stock") or 0) + float(payload.delta)), 3)
    prod["stock"] = next_stock
    entry = {
        "id": _next_id(),
        "shop_id": shop_id,
        "product_id": prod["id"],
        "product_name": prod["name"],
        "delta": float(payload.delta),
        "reason": payload.reason,
        "note": payload.note or "",
        "actor_name": actor,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    store["adjustments"].insert(0, entry)
    save_local_store(shop_id)
    record_audit_log(shop_id, actor, current_user.get("role", "owner"), "stock_adjusted", "product", str(prod["id"]), {"delta": payload.delta, "reason": payload.reason})
    return {"adjustment": entry, "new_stock": next_stock}


@router.post("/backup/restore")
async def restore_shop_backup(
    payload: BackupRestoreRequest,
    current_user: dict = Depends(require_roles("owner")),
):
    """Restore JSON backup archive to persistent shop database."""
    shop_id = current_user["shopId"]
    supabase = _get_client()

    if supabase:
        try:
            for tbl, rows in (
                ("products", payload.products),
                ("customers", payload.customers),
                ("ledger", payload.ledger),
                ("bills", payload.bills),
                ("orders", payload.orders),
            ):
                if rows:
                    clean_rows = [{**{k: v for k, v in r.items() if k != "id"}, "shop_id": shop_id} for r in rows]
                    supabase.table(tbl).upsert(clean_rows).execute()
            record_audit_log(shop_id, current_user.get("name", "Owner"), "owner", "backup_restored", "shop", shop_id)
            return {"status": "restored", "shopId": shop_id}
        except Exception as exc:
            _handle_db_error(exc, "restore_shop_backup")

    store = get_shop_store(shop_id)
    if payload.products:
        store["products"] = [{**r, "shop_id": shop_id} for r in payload.products]
    if payload.customers:
        store["customers"] = [{**r, "shop_id": shop_id} for r in payload.customers]
    if payload.ledger:
        store["ledger"] = [{**r, "shop_id": shop_id} for r in payload.ledger]
    if payload.bills:
        store["bills"] = [{**r, "shop_id": shop_id} for r in payload.bills]
    if payload.orders:
        store["orders"] = [{**r, "shop_id": shop_id} for r in payload.orders]
    save_local_store(shop_id)
    record_audit_log(shop_id, current_user.get("name", "Owner"), "owner", "backup_restored", "shop", shop_id)
    return {"status": "restored", "shopId": shop_id}


@router.get("/backup/export")
async def export_shop_backup(current_user: dict = Depends(require_roles("owner"))):
    """Export full shop archive JSON for disaster recovery & CA archival."""
    shop_id = current_user["shopId"]
    supabase = _get_client()
    payload = {
        "version": "3.1.0",
        "shopId": shop_id,
        "exportedAt": datetime.now(timezone.utc).isoformat(),
    }
    if supabase:
        try:
            for tbl in ("products", "customers", "ledger", "bills", "purchases", "orders", "stock_adjustments", "supplier_payments"):
                res = supabase.table(tbl).select("*").eq("shop_id", shop_id).execute()
                payload[tbl] = res.data or []
            record_audit_log(shop_id, current_user.get("name", "Owner"), "owner", "backup_exported", "shop", shop_id)
            return payload
        except Exception as exc:
            _handle_db_error(exc, "export_shop_backup")

    store = get_shop_store(shop_id)
    for key in ("products", "customers", "ledger", "bills", "purchases", "orders", "adjustments", "supplier_payments"):
        payload[key] = store.get(key, [])
    record_audit_log(shop_id, current_user.get("name", "Owner"), "owner", "backup_exported", "shop", shop_id)
    return payload
