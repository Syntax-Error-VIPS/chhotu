from copy import deepcopy
import json
import time
from fastapi import APIRouter, Depends, HTTPException
from app.core.security import get_current_user, rate_limit
from app.db.supabase_client import get_supabase
from app.schemas.inventory import (
    BillCreate,
    BulkImportRequest,
    CustomerUpdate,
    LedgerCreate,
    OrderCreate,
    OrderUpdate,
    ProductCreate,
    ProductUpdate,
    PurchaseCreate,
)

router = APIRouter()

DEFAULT_PRODUCTS = [
    {"id": 1, "name": "Kurkure", "hindi_name": "कुरकुरे", "price": 20, "cost_price": 16, "unit": "packet", "stock": 11, "category": "Dairy & Snacks", "expiry": "2027-02-15", "barcode": "8901491101813", "gst_rate": 5, "hsn_code": "1905"},
    {"id": 2, "name": "Sugar", "hindi_name": "चीनी / शक्कर", "price": 50, "cost_price": 43, "unit": "kg", "stock": 25, "category": "Staples", "expiry": "2027-08-01", "barcode": "890100000002", "gst_rate": 0, "hsn_code": "1701"},
    {"id": 3, "name": "Atta", "hindi_name": "आटा", "price": 48, "cost_price": 41, "unit": "kg", "stock": 40, "category": "Staples", "expiry": "2027-03-10", "barcode": "890100000003", "gst_rate": 0, "hsn_code": "1101"},
    {"id": 4, "name": "Cooking Oil", "hindi_name": "तेल", "price": 140, "cost_price": 124, "unit": "litre", "stock": 8, "category": "Oils", "expiry": "2027-01-20", "barcode": "890100000004", "gst_rate": 5, "hsn_code": "1512"},
    {"id": 5, "name": "Toor Dal", "hindi_name": "तूर दाल", "price": 120, "cost_price": 102, "unit": "kg", "stock": 15, "category": "Staples", "expiry": "2026-12-18", "barcode": "890100000005", "gst_rate": 0, "hsn_code": "0713"},
    {"id": 6, "name": "Basmati Rice", "hindi_name": "बासमती चावल", "price": 70, "cost_price": 58, "unit": "kg", "stock": 50, "category": "Staples", "expiry": "2027-11-15", "barcode": "890100000006", "gst_rate": 0, "hsn_code": "1006"},
    {"id": 7, "name": "Tea Leaves", "hindi_name": "चाय पत्ती", "price": 110, "cost_price": 92, "unit": "packet", "stock": 12, "category": "Dairy & Snacks", "expiry": "2027-06-30", "barcode": "890100000007", "gst_rate": 5, "hsn_code": "0902"},
    {"id": 8, "name": "Soaps", "hindi_name": "साबुन", "price": 35, "cost_price": 28, "unit": "piece", "stock": 20, "category": "Personal Care", "expiry": "2028-01-01", "barcode": "890100000008", "gst_rate": 18, "hsn_code": "3401"},
    {"id": 9, "name": "Toothpaste", "hindi_name": "कोलगेट / मंजन", "price": 55, "cost_price": 45, "unit": "piece", "stock": 14, "category": "Personal Care", "expiry": "2027-10-12", "barcode": "890100000009", "gst_rate": 18, "hsn_code": "3306"},
    {"id": 10, "name": "Salt", "hindi_name": "नमक", "price": 25, "cost_price": 19, "unit": "packet", "stock": 30, "category": "Staples", "expiry": "2028-05-01", "barcode": "890100000010", "gst_rate": 0, "hsn_code": "2501"},
    {"id": 11, "name": "Milk", "hindi_name": "दूध", "price": 32, "cost_price": 28, "unit": "packet", "stock": 18, "category": "Dairy & Snacks", "expiry": "2026-12-03", "barcode": "890100000011", "gst_rate": 0, "hsn_code": "0401"},
    {"id": 12, "name": "Bread", "hindi_name": "ब्रेड", "price": 40, "cost_price": 33, "unit": "packet", "stock": 9, "category": "Dairy & Snacks", "expiry": "2026-12-05", "barcode": "890100000012", "gst_rate": 0, "hsn_code": "1905"},
    {"id": 13, "name": "Butter", "hindi_name": "मक्खन", "price": 56, "cost_price": 48, "unit": "packet", "stock": 12, "category": "Dairy & Snacks", "expiry": "2027-02-20", "barcode": "890100000013", "gst_rate": 12, "hsn_code": "0405"},
    {"id": 14, "name": "Parle-G", "hindi_name": "पारले-जी बिस्कुट", "price": 10, "cost_price": 8, "unit": "packet", "stock": 45, "category": "Dairy & Snacks", "expiry": "2027-07-10", "barcode": "8901719110016", "gst_rate": 5, "hsn_code": "1905"},
    {"id": 15, "name": "Maggi", "hindi_name": "मैगी", "price": 14, "cost_price": 11.5, "unit": "packet", "stock": 36, "category": "Dairy & Snacks", "expiry": "2027-05-25", "barcode": "8901058851298", "gst_rate": 12, "hsn_code": "1902"},
    {"id": 16, "name": "Detergent", "hindi_name": "सर्फ / डिटर्जेंट", "price": 65, "cost_price": 54, "unit": "packet", "stock": 16, "category": "Personal Care", "expiry": "2028-03-01", "barcode": "890100000016", "gst_rate": 18, "hsn_code": "3402"},
    {"id": 17, "name": "Shampoo", "hindi_name": "शैम्पू", "price": 120, "cost_price": 98, "unit": "bottle", "stock": 10, "category": "Personal Care", "expiry": "2027-12-15", "barcode": "890100000017", "gst_rate": 18, "hsn_code": "3305"},
    {"id": 18, "name": "Mustard Oil", "hindi_name": "सरसों का तेल", "price": 165, "cost_price": 145, "unit": "litre", "stock": 14, "category": "Oils", "expiry": "2027-09-30", "barcode": "890100000018", "gst_rate": 5, "hsn_code": "1514"},
    {"id": 19, "name": "Moong Dal", "hindi_name": "मूंग दाल", "price": 115, "cost_price": 96, "unit": "kg", "stock": 20, "category": "Staples", "expiry": "2027-04-12", "barcode": "890100000019", "gst_rate": 0, "hsn_code": "0713"},
    {"id": 20, "name": "Besan", "hindi_name": "बेसन", "price": 85, "cost_price": 71, "unit": "kg", "stock": 18, "category": "Staples", "expiry": "2027-01-28", "barcode": "890100000020", "gst_rate": 0, "hsn_code": "1106"},
]

# Isolated in-memory fallback store keyed strictly by shop_id when Supabase isn't configured
_SHOP_STORES: dict[str, dict] = {}
_SEQ = int(time.time() * 1000)


def _next_id() -> int:
    global _SEQ
    _SEQ += 1
    return _SEQ


def get_shop_store(shop_id: str) -> dict:
    if shop_id not in _SHOP_STORES:
        _SHOP_STORES[shop_id] = {
            "products": [dict(p, shop_id=shop_id) for p in deepcopy(DEFAULT_PRODUCTS)],
            "customers": [
                {"id": 1, "name": "Ramesh", "phone": "9876543210", "balance": 350, "shop_id": shop_id},
                {"id": 2, "name": "Sunita", "phone": "9123456789", "balance": 0, "shop_id": shop_id},
                {"id": 3, "name": "Mohan", "phone": "9988776655", "balance": 150, "shop_id": shop_id},
            ] if shop_id == "shop_01" else [],
            "ledger": [],
            "bills": [],
            "orders": [],
            "purchases": [],
        }
    return _SHOP_STORES[shop_id]


def _get_client():
    try:
        return get_supabase()
    except Exception:
        return None


def _select_by_shop_strict(supabase, table_name: str, shop_id: str) -> list:
    """Strictly filter by shop_id — never fall back to an unfiltered cross-shop select."""
    res = supabase.table(table_name).select("*").eq("shop_id", shop_id).execute()
    return res.data or []


def _product_payload(data: ProductCreate, shop_id: str) -> dict:
    cost_price = data.cost_price if data.cost_price is not None else round(float(data.price) * 0.85, 2)
    return {
        "name": data.name.strip(),
        "hindi_name": (data.hindi_name or "").strip(),
        "price": float(data.price),
        "cost_price": float(cost_price),
        "unit": data.unit,
        "stock": float(data.stock),
        "category": data.category or "Staples",
        "expiry": data.expiry,
        "barcode": data.barcode,
        "gst_rate": float(data.gst_rate or 0.0),
        "hsn_code": data.hsn_code or "",
        "shop_id": shop_id,
    }


@router.get("/public/shop/{shop_id}", dependencies=[Depends(rate_limit("public_shop", 45, 60))])
async def get_public_shop(shop_id: str):
    """Public read-only storefront endpoint for CustomerOrderView (/shop/{shop_id})."""
    from app.api.endpoints.auth import _LOCAL_USERS

    shop_meta = {"shopId": shop_id, "shopName": "Chhotu Kirana Store", "address": "", "upiId": ""}
    supabase = _get_client()
    if supabase:
        try:
            ures = supabase.table("users").select("shop_id,shop_name,address,upi_id").eq("shop_id", shop_id).execute()
            if ures.data:
                u = ures.data[0]
                shop_meta = {
                    "shopId": shop_id,
                    "shopName": u.get("shop_name") or shop_meta["shopName"],
                    "address": u.get("address") or "",
                    "upiId": u.get("upi_id") or "",
                }
            pres = _select_by_shop_strict(supabase, "products", shop_id)
            public_items = [
                {
                    "id": p.get("id"),
                    "name": p.get("name"),
                    "hindi_name": p.get("hindi_name", ""),
                    "price": p.get("price"),
                    "unit": p.get("unit"),
                    "stock": p.get("stock"),
                    "category": p.get("category", "Staples"),
                }
                for p in pres
            ]
            return {**shop_meta, "products": public_items}
        except Exception:
            pass

    for u in _LOCAL_USERS:
        if u.get("shopId") == shop_id:
            shop_meta = {
                "shopId": shop_id,
                "shopName": u.get("shopName") or shop_meta["shopName"],
                "address": u.get("address") or "",
                "upiId": u.get("upiId") or "",
            }
            break
    store = get_shop_store(shop_id)
    public_items = [
        {
            "id": p.get("id"),
            "name": p.get("name"),
            "hindi_name": p.get("hindi_name", ""),
            "price": p.get("price"),
            "unit": p.get("unit"),
            "stock": p.get("stock"),
            "category": p.get("category", "Staples"),
        }
        for p in store["products"]
    ]
    return {**shop_meta, "products": public_items}


@router.get("/products")
async def get_products(current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            return _select_by_shop_strict(supabase, "products", shop_id)
        except Exception:
            pass
    return get_shop_store(shop_id)["products"]


@router.post("/products")
async def add_product(data: ProductCreate, current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    payload = _product_payload(data, shop_id)
    supabase = _get_client()
    if supabase:
        try:
            resp = supabase.table("products").insert(payload).execute()
            if resp.data:
                return resp.data
        except Exception:
            pass
    item = {"id": _next_id(), **payload}
    get_shop_store(shop_id)["products"].insert(0, item)
    return [item]


@router.post("/products/bulk")
async def bulk_import_products(data: BulkImportRequest, current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    rows = [_product_payload(it, shop_id) for it in data.items]
    supabase = _get_client()
    if supabase:
        try:
            resp = supabase.table("products").insert(rows).execute()
            if resp.data:
                return {"imported": len(resp.data), "products": resp.data}
        except Exception:
            pass
    store = get_shop_store(shop_id)["products"]
    created = []
    for r in rows:
        item = {"id": _next_id(), **r}
        store.insert(0, item)
        created.append(item)
    return {"imported": len(created), "products": created}


@router.put("/products/{product_id}")
async def update_product(
    product_id: int,
    data: ProductUpdate,
    current_user: dict = Depends(get_current_user),
):
    shop_id = current_user["shopId"]
    updates = {k: v for k, v in data.model_dump().items() if v is not None}
    supabase = _get_client()
    if supabase and updates:
        try:
            resp = (
                supabase.table("products")
                .update(updates)
                .eq("id", product_id)
                .eq("shop_id", shop_id)
                .execute()
            )
            if resp.data:
                return resp.data
        except Exception:
            pass
    for prod in get_shop_store(shop_id)["products"]:
        if prod["id"] == product_id:
            prod.update(updates)
            return [prod]
    raise HTTPException(status_code=404, detail="Product not found for this shop")


@router.get("/customers")
async def get_customers(current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            return _select_by_shop_strict(supabase, "customers", shop_id)
        except Exception:
            pass
    return get_shop_store(shop_id)["customers"]


@router.put("/customers/{customer_id}")
async def update_customer(
    customer_id: int,
    data: CustomerUpdate,
    current_user: dict = Depends(get_current_user),
):
    shop_id = current_user["shopId"]
    updates = {k: v for k, v in data.model_dump().items() if v is not None}
    supabase = _get_client()
    if supabase and updates:
        try:
            resp = (
                supabase.table("customers")
                .update(updates)
                .eq("id", customer_id)
                .eq("shop_id", shop_id)
                .execute()
            )
            if resp.data:
                return resp.data
        except Exception:
            pass
    for c in get_shop_store(shop_id)["customers"]:
        if c["id"] == customer_id:
            c.update(updates)
            return [c]
    raise HTTPException(status_code=404, detail="Customer not found for this shop")


@router.get("/ledger")
async def get_ledger(current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            return _select_by_shop_strict(supabase, "ledger", shop_id)
        except Exception:
            pass
    return get_shop_store(shop_id)["ledger"]


@router.post("/ledger")
async def add_ledger(data: LedgerCreate, current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    customer_name = data.customer_name.strip()
    amount = float(data.amount)
    entry_type = data.type
    note = data.note or ("Udhaar added" if entry_type == "credit" else "Payment received")

    supabase = _get_client()
    if supabase:
        try:
            cust = None
            if data.customer_id is not None:
                c_res = (
                    supabase.table("customers")
                    .select("*")
                    .eq("id", data.customer_id)
                    .eq("shop_id", shop_id)
                    .execute()
                )
                if c_res.data:
                    cust = c_res.data[0]
            if not cust:
                c_res = (
                    supabase.table("customers")
                    .select("*")
                    .eq("shop_id", shop_id)
                    .ilike("name", customer_name)
                    .execute()
                )
                if c_res.data:
                    cust = c_res.data[0]

            if cust:
                curr_bal = float(cust.get("balance") or 0)
                new_bal = round(curr_bal + amount if entry_type == "credit" else max(0.0, curr_bal - amount), 2)
                supabase.table("customers").update({"balance": new_bal}).eq("id", cust["id"]).eq("shop_id", shop_id).execute()
                cust_id = cust["id"]
                customer_name = cust.get("name", customer_name)
            else:
                new_bal = round(amount if entry_type == "credit" else 0.0, 2)
                c_ins = supabase.table("customers").insert({
                    "name": customer_name,
                    "phone": data.phone or "N/A",
                    "balance": new_bal,
                    "shop_id": shop_id,
                }).execute()
                cust_id = c_ins.data[0]["id"] if c_ins.data else None

            ledger_row = {
                "customer_name": customer_name,
                "customer_id": cust_id,
                "amount": amount,
                "type": entry_type,
                "note": note,
                "shop_id": shop_id,
            }
            resp = supabase.table("ledger").insert(ledger_row).execute()
            created_id = resp.data[0]["id"] if resp.data else _next_id()
            return {"status": "success", "id": created_id, "customer_id": cust_id, "new_balance": new_bal}
        except Exception:
            pass

    store = get_shop_store(shop_id)
    cust = None
    if data.customer_id is not None:
        cust = next((c for c in store["customers"] if c["id"] == data.customer_id), None)
    if not cust:
        cust = next((c for c in store["customers"] if c["name"].lower() == customer_name.lower()), None)

    if cust:
        curr_bal = float(cust.get("balance") or 0)
        cust["balance"] = round(curr_bal + amount if entry_type == "credit" else max(0.0, curr_bal - amount), 2)
    else:
        cust = {
            "id": _next_id(),
            "name": customer_name,
            "phone": data.phone or "N/A",
            "balance": round(amount if entry_type == "credit" else 0.0, 2),
            "shop_id": shop_id,
        }
        store["customers"].append(cust)

    entry_id = _next_id()
    store["ledger"].insert(0, {
        "id": entry_id,
        "customer_id": cust["id"],
        "customer_name": cust["name"],
        "amount": amount,
        "type": entry_type,
        "note": note,
        "shop_id": shop_id,
    })
    return {"status": "success", "id": entry_id, "customer_id": cust["id"], "new_balance": cust["balance"]}


@router.delete("/ledger/{entry_id}")
async def delete_ledger_entry(entry_id: int, current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            row_res = (
                supabase.table("ledger")
                .select("*")
                .eq("id", entry_id)
                .eq("shop_id", shop_id)
                .execute()
            )
            if row_res.data:
                entry = row_res.data[0]
                amt = float(entry.get("amount") or 0)
                cust_res = None
                if entry.get("customer_id"):
                    cust_res = (
                        supabase.table("customers")
                        .select("*")
                        .eq("id", entry["customer_id"])
                        .eq("shop_id", shop_id)
                        .execute()
                    )
                if not cust_res or not cust_res.data:
                    cust_res = (
                        supabase.table("customers")
                        .select("*")
                        .eq("shop_id", shop_id)
                        .ilike("name", entry.get("customer_name", ""))
                        .execute()
                    )
                if cust_res and cust_res.data:
                    c = cust_res.data[0]
                    bal = float(c.get("balance") or 0)
                    reverted = max(0.0, bal - amt) if entry.get("type") == "credit" else bal + amt
                    supabase.table("customers").update({"balance": round(reverted, 2)}).eq("id", c["id"]).eq("shop_id", shop_id).execute()
                supabase.table("ledger").delete().eq("id", entry_id).eq("shop_id", shop_id).execute()
                return {"status": "deleted", "id": entry_id}
        except Exception:
            pass

    store = get_shop_store(shop_id)
    idx = next((i for i, e in enumerate(store["ledger"]) if e["id"] == entry_id), None)
    if idx is not None:
        entry = store["ledger"].pop(idx)
        amt = float(entry.get("amount") or 0)
        cust = next(
            (c for c in store["customers"] if c["id"] == entry.get("customer_id") or c["name"].lower() == (entry.get("customer_name") or "").lower()),
            None,
        )
        if cust:
            bal = float(cust.get("balance") or 0)
            cust["balance"] = round(max(0.0, bal - amt) if entry.get("type") == "credit" else bal + amt, 2)
    return {"status": "deleted", "id": entry_id}


@router.get("/bills")
async def get_bills(current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            return _select_by_shop_strict(supabase, "bills", shop_id)
        except Exception:
            pass
    return get_shop_store(shop_id)["bills"]


@router.post("/bills")
async def create_bill(data: BillCreate, current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    items_list = [it.model_dump() for it in data.items]
    subtotal = float(data.subtotal if data.subtotal is not None else data.total)
    paid_amount = float(data.paid_amount if data.paid_amount is not None else (0.0 if data.payment_mode == "udhaar" else data.total))
    bill_row = {
        "customer_name": (data.customer_name or "Cash Customer").strip(),
        "customer_id": data.customer_id,
        "items": json.dumps(items_list),
        "subtotal": subtotal,
        "discount": float(data.discount or 0.0),
        "gst_rate": float(data.gst_rate or 0.0),
        "gst_amount": float(data.gst_amount or 0.0),
        "total": float(data.total),
        "payment_mode": data.payment_mode or "cash",
        "paid_amount": paid_amount,
        "udhaar_amount": float(data.udhaar_amount or 0.0),
        "is_return": bool(data.is_return),
        "shop_id": shop_id,
    }
    stock_sign = 1 if data.is_return else -1

    supabase = _get_client()
    if supabase:
        try:
            resp = supabase.table("bills").insert(bill_row).execute()
            for item in items_list:
                item_name = (item.get("name") or "").strip()
                qty_sold = float(item.get("qty") or 0)
                if item_name and qty_sold > 0:
                    prod_res = (
                        supabase.table("products")
                        .select("*")
                        .eq("shop_id", shop_id)
                        .ilike("name", item_name)
                        .execute()
                    )
                    if prod_res.data:
                        prod = prod_res.data[0]
                        curr_stock = float(prod.get("stock") or 0)
                        new_stock = round(max(0.0, curr_stock + stock_sign * qty_sold), 2)
                        supabase.table("products").update({"stock": new_stock}).eq("id", prod["id"]).eq("shop_id", shop_id).execute()
            if resp.data:
                return resp.data
        except Exception:
            pass

    store = get_shop_store(shop_id)
    for item in items_list:
        item_name = (item.get("name") or "").strip().lower()
        qty_sold = float(item.get("qty") or 0)
        for prod in store["products"]:
            if (prod.get("name") or "").lower() == item_name:
                prod["stock"] = round(max(0.0, float(prod.get("stock") or 0) + stock_sign * qty_sold), 2)
                break

    created = {
        "id": _next_id(),
        **bill_row,
        "items": items_list,
    }
    store["bills"].insert(0, created)
    return [created]


@router.delete("/bills/{bill_id}")
async def delete_bill(bill_id: int, current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            b_res = (
                supabase.table("bills")
                .select("*")
                .eq("id", bill_id)
                .eq("shop_id", shop_id)
                .execute()
            )
            if b_res.data:
                bill = b_res.data[0]
                raw_items = bill.get("items")
                items = json.loads(raw_items) if isinstance(raw_items, str) else (raw_items or [])
                restore_sign = -1 if bill.get("is_return") else 1
                for item in items:
                    name = (item.get("name") or "").strip()
                    qty = float(item.get("qty") or 0)
                    if name and qty > 0:
                        p_res = (
                            supabase.table("products")
                            .select("*")
                            .eq("shop_id", shop_id)
                            .ilike("name", name)
                            .execute()
                        )
                        if p_res.data:
                            p = p_res.data[0]
                            next_stock = round(max(0.0, float(p.get("stock") or 0) + restore_sign * qty), 2)
                            supabase.table("products").update({"stock": next_stock}).eq("id", p["id"]).eq("shop_id", shop_id).execute()
                supabase.table("bills").delete().eq("id", bill_id).eq("shop_id", shop_id).execute()
                return {"status": "deleted", "id": bill_id}
        except Exception:
            pass

    store = get_shop_store(shop_id)
    idx = next((i for i, b in enumerate(store["bills"]) if b["id"] == bill_id), None)
    if idx is not None:
        bill = store["bills"].pop(idx)
        restore_sign = -1 if bill.get("is_return") else 1
        for item in bill.get("items") or []:
            for p in store["products"]:
                if (p.get("name") or "").lower() == (item.get("name") or "").lower():
                    p["stock"] = round(max(0.0, float(p.get("stock") or 0) + restore_sign * float(item.get("qty") or 0)), 2)
    return {"status": "deleted", "id": bill_id}


@router.get("/purchases")
async def get_purchases(current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            return _select_by_shop_strict(supabase, "purchases", shop_id)
        except Exception:
            pass
    return get_shop_store(shop_id)["purchases"]


@router.post("/purchases")
async def record_purchase(data: PurchaseCreate, current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    items_list = [it.model_dump() for it in data.items]
    row = {
        "supplier_name": data.supplier_name.strip(),
        "invoice_no": (data.invoice_no or "").strip(),
        "items": json.dumps(items_list),
        "total_amount": float(data.total_amount),
        "paid_amount": float(data.paid_amount),
        "note": data.note or "",
        "shop_id": shop_id,
    }
    supabase = _get_client()
    if supabase:
        try:
            resp = supabase.table("purchases").insert(row).execute()
            for it in items_list:
                p_res = (
                    supabase.table("products")
                    .select("*")
                    .eq("shop_id", shop_id)
                    .ilike("name", it["name"].strip())
                    .execute()
                )
                if p_res.data:
                    p = p_res.data[0]
                    next_stock = round(float(p.get("stock") or 0) + float(it["qty"]), 2)
                    supabase.table("products").update({"stock": next_stock, "cost_price": float(it["cost_price"])}).eq("id", p["id"]).eq("shop_id", shop_id).execute()
            if resp.data:
                return resp.data
        except Exception:
            pass

    store = get_shop_store(shop_id)
    for it in items_list:
        for p in store["products"]:
            if (p.get("name") or "").lower() == it["name"].strip().lower():
                p["stock"] = round(float(p.get("stock") or 0) + float(it["qty"]), 2)
                p["cost_price"] = float(it["cost_price"])
                break
    created = {"id": _next_id(), **row, "items": items_list}
    store["purchases"].insert(0, created)
    return [created]


@router.get("/orders")
async def get_orders(current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            return _select_by_shop_strict(supabase, "orders", shop_id)
        except Exception:
            pass
    return get_shop_store(shop_id)["orders"]


@router.post("/orders", dependencies=[Depends(rate_limit("public_order", 25, 60))])
async def create_order(data: OrderCreate):
    shop_id = (data.shop_id or "shop_01").strip()
    items_list = [it.model_dump() for it in data.items]
    order_row = {
        "customer_name": data.customer_name.strip(),
        "phone": data.phone,
        "items": json.dumps(items_list),
        "total": float(data.total),
        "status": "Pending",
        "shop_id": shop_id,
    }
    supabase = _get_client()
    if supabase:
        try:
            resp = supabase.table("orders").insert(order_row).execute()
            if resp.data:
                return resp.data
        except Exception:
            pass
    created = {
        "id": _next_id(),
        "customer_name": order_row["customer_name"],
        "phone": data.phone,
        "items": items_list,
        "total": order_row["total"],
        "status": "Pending",
        "shop_id": shop_id,
    }
    get_shop_store(shop_id)["orders"].insert(0, created)
    return [created]


@router.put("/orders/{order_id}")
async def update_order(
    order_id: int,
    data: OrderUpdate,
    current_user: dict = Depends(get_current_user),
):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            response = (
                supabase.table("orders")
                .update({"status": data.status})
                .eq("id", order_id)
                .eq("shop_id", shop_id)
                .execute()
            )
            if response.data:
                return response.data
        except Exception:
            pass
    for o in get_shop_store(shop_id)["orders"]:
        if o["id"] == order_id:
            o["status"] = data.status
            return [o]
    raise HTTPException(status_code=404, detail="Order not found for this shop")
