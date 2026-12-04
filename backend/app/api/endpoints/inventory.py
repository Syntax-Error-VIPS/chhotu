from copy import deepcopy
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
import json
import secrets
import time
from typing import Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Query
from app.api.endpoints.operations import record_audit_log
from app.core.config import settings
from app.core.logging_config import logger
from app.core.security import get_current_user, get_redis_client, rate_limit, require_roles
from app.db.local_store import load_shop_scope, save_shop_scope
from app.db.supabase_client import get_supabase
from app.schemas.inventory import (
    BillCreate,
    BulkImportRequest,
    CustomerCreate,
    CustomerUpdate,
    LedgerCreate,
    OrderCreate,
    OrderUpdate,
    ProductCreate,
    ProductUpdate,
    PurchaseCreate,
)


def _dec(val: object) -> Decimal:
    try:
        return Decimal(str(val if val is not None else 0))
    except Exception:
        return Decimal("0")


def _money(val: object) -> float:
    return float(_dec(val).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))

router = APIRouter()

STARTER_KIRANA_CATALOG = [
    {"name": "Kurkure", "hindi_name": "कुरकुरे", "price": 20, "cost_price": 16, "unit": "packet", "stock": 11, "category": "Dairy & Snacks", "expiry": "2027-02-15", "barcode": "8901491101813", "gst_rate": 5, "hsn_code": "1905", "image_url": ""},
    {"name": "Sugar", "hindi_name": "चीनी / शक्कर", "price": 50, "cost_price": 43, "unit": "kg", "stock": 25, "category": "Staples", "expiry": "2027-08-01", "barcode": "890100000002", "gst_rate": 0, "hsn_code": "1701", "image_url": ""},
    {"name": "Atta", "hindi_name": "आटा", "price": 48, "cost_price": 41, "unit": "kg", "stock": 40, "category": "Staples", "expiry": "2027-03-10", "barcode": "890100000003", "gst_rate": 0, "hsn_code": "1101", "image_url": ""},
    {"name": "Cooking Oil", "hindi_name": "तेल", "price": 140, "cost_price": 124, "unit": "litre", "stock": 8, "category": "Oils", "expiry": "2027-01-20", "barcode": "890100000004", "gst_rate": 5, "hsn_code": "1512", "image_url": ""},
    {"name": "Toor Dal", "hindi_name": "तूर दाल", "price": 120, "cost_price": 102, "unit": "kg", "stock": 15, "category": "Staples", "expiry": "2026-12-18", "barcode": "890100000005", "gst_rate": 0, "hsn_code": "0713", "image_url": ""},
    {"name": "Basmati Rice", "hindi_name": "बासमती चावल", "price": 70, "cost_price": 58, "unit": "kg", "stock": 50, "category": "Staples", "expiry": "2027-11-15", "barcode": "890100000006", "gst_rate": 0, "hsn_code": "1006", "image_url": ""},
    {"name": "Tea Leaves", "hindi_name": "चाय पत्ती", "price": 110, "cost_price": 92, "unit": "packet", "stock": 12, "category": "Dairy & Snacks", "expiry": "2027-06-30", "barcode": "890100000007", "gst_rate": 5, "hsn_code": "0902", "image_url": ""},
    {"name": "Soaps", "hindi_name": "साबुन", "price": 35, "cost_price": 28, "unit": "piece", "stock": 20, "category": "Personal Care", "expiry": "2028-01-01", "barcode": "890100000008", "gst_rate": 18, "hsn_code": "3401", "image_url": ""},
    {"name": "Toothpaste", "hindi_name": "कोलगेट / मंजन", "price": 55, "cost_price": 45, "unit": "piece", "stock": 14, "category": "Personal Care", "expiry": "2027-10-12", "barcode": "890100000009", "gst_rate": 18, "hsn_code": "3306", "image_url": ""},
    {"name": "Salt", "hindi_name": "नमक", "price": 25, "cost_price": 19, "unit": "packet", "stock": 30, "category": "Staples", "expiry": "2028-05-01", "barcode": "890100000010", "gst_rate": 0, "hsn_code": "2501", "image_url": ""},
    {"name": "Milk", "hindi_name": "दूध", "price": 32, "cost_price": 28, "unit": "packet", "stock": 18, "category": "Dairy & Snacks", "expiry": "2026-12-03", "barcode": "890100000011", "gst_rate": 0, "hsn_code": "0401", "image_url": ""},
    {"name": "Bread", "hindi_name": "ब्रेड", "price": 40, "cost_price": 33, "unit": "packet", "stock": 9, "category": "Dairy & Snacks", "expiry": "2026-12-05", "barcode": "890100000012", "gst_rate": 0, "hsn_code": "1905", "image_url": ""},
    {"name": "Butter", "hindi_name": "मक्खन", "price": 56, "cost_price": 48, "unit": "packet", "stock": 12, "category": "Dairy & Snacks", "expiry": "2027-02-20", "barcode": "890100000013", "gst_rate": 12, "hsn_code": "0405", "image_url": ""},
    {"name": "Parle-G", "hindi_name": "पारले-जी बिस्कुट", "price": 10, "cost_price": 8, "unit": "packet", "stock": 45, "category": "Dairy & Snacks", "expiry": "2027-07-10", "barcode": "8901719110016", "gst_rate": 5, "hsn_code": "1905", "image_url": ""},
    {"name": "Maggi", "hindi_name": "मैगी", "price": 14, "cost_price": 11.5, "unit": "packet", "stock": 36, "category": "Dairy & Snacks", "expiry": "2027-05-25", "barcode": "8901058851298", "gst_rate": 12, "hsn_code": "1902", "image_url": ""},
    {"name": "Detergent", "hindi_name": "सर्फ / डिटर्जेंट", "price": 65, "cost_price": 54, "unit": "packet", "stock": 16, "category": "Personal Care", "expiry": "2028-03-01", "barcode": "890100000016", "gst_rate": 18, "hsn_code": "3402", "image_url": ""},
    {"name": "Shampoo", "hindi_name": "शैम्पू", "price": 120, "cost_price": 98, "unit": "bottle", "stock": 10, "category": "Personal Care", "expiry": "2027-12-15", "barcode": "890100000017", "gst_rate": 18, "hsn_code": "3305", "image_url": ""},
    {"name": "Mustard Oil", "hindi_name": "सरसों का तेल", "price": 165, "cost_price": 145, "unit": "litre", "stock": 14, "category": "Oils", "expiry": "2027-09-30", "barcode": "890100000018", "gst_rate": 5, "hsn_code": "1514", "image_url": ""},
    {"name": "Moong Dal", "hindi_name": "मूंग दाल", "price": 115, "cost_price": 96, "unit": "kg", "stock": 20, "category": "Staples", "expiry": "2027-04-12", "barcode": "890100000019", "gst_rate": 0, "hsn_code": "0713", "image_url": ""},
    {"name": "Besan", "hindi_name": "बेसन", "price": 85, "cost_price": 71, "unit": "kg", "stock": 18, "category": "Staples", "expiry": "2027-01-28", "barcode": "890100000020", "gst_rate": 0, "hsn_code": "1106", "image_url": ""},
]

_SHOP_STORES: dict[str, dict] = {}
_IDEMPOTENCY_CACHE: dict[tuple[str, str], dict] = {}
_SEQ = int(time.time() * 1000)


def save_local_store(shop_id: str) -> None:
    if shop_id in _SHOP_STORES:
        save_shop_scope(shop_id, _SHOP_STORES[shop_id])


def save_local_stores() -> None:
    for sid in list(_SHOP_STORES.keys()):
        save_shop_scope(sid, _SHOP_STORES[sid])


def _next_id() -> int:
    global _SEQ
    _SEQ += 1
    return _SEQ


def get_shop_store(shop_id: str) -> dict:
    if shop_id not in _SHOP_STORES:
        persisted = load_shop_scope(shop_id, None)
        if isinstance(persisted, dict):
            _SHOP_STORES[shop_id] = persisted
        elif shop_id == "shop_01":
            now_iso = datetime.now(timezone.utc).isoformat()
            _SHOP_STORES[shop_id] = {
                "products": [
                    {
                        "id": idx + 1,
                        **deepcopy(p),
                        "mrp": p["price"],
                        "wholesale_price": round(float(p["price"]) * 0.92, 2),
                        "low_stock_threshold": 10.0,
                        "shop_id": shop_id,
                    }
                    for idx, p in enumerate(STARTER_KIRANA_CATALOG)
                ],
                "customers": [
                    {"id": 1, "name": "Ramesh", "phone": "9876543210", "gstin": "", "credit_limit": 0.0, "balance": 350.0, "shop_id": shop_id},
                    {"id": 2, "name": "Sunita", "phone": "9123456789", "gstin": "", "credit_limit": 0.0, "balance": 0.0, "shop_id": shop_id},
                    {"id": 3, "name": "Mohan", "phone": "9988776655", "gstin": "", "credit_limit": 0.0, "balance": 150.0, "shop_id": shop_id},
                ],
                "ledger": [
                    {"id": 1, "customer_id": 1, "customer_name": "Ramesh", "amount": 350.0, "type": "credit", "note": "Opening Udhaar", "created_at": now_iso, "shop_id": shop_id},
                    {"id": 2, "customer_id": 3, "customer_name": "Mohan", "amount": 150.0, "type": "credit", "note": "Opening Udhaar", "created_at": now_iso, "shop_id": shop_id},
                ],
                "bills": [],
                "orders": [
                    {
                        "id": 1,
                        "customer_name": "Ramesh",
                        "phone": "9876543210",
                        "tracking_code": "ORD-SHOP01",
                        "items": [
                            {"name": "Atta", "qty": 5, "unit": "kg", "price": 240},
                            {"name": "Cooking Oil", "qty": 1, "unit": "litre", "price": 140},
                        ],
                        "total": 380.0,
                        "status": "Pending",
                        "created_at": now_iso,
                        "shop_id": shop_id,
                    }
                ],
                "purchases": [],
                "batches": [],
                "adjustments": [],
                "supplier_payments": [],
                "invoice_seq": {},
            }
        else:
            _SHOP_STORES[shop_id] = {
                "products": [],
                "customers": [],
                "ledger": [],
                "bills": [],
                "orders": [],
                "purchases": [],
                "batches": [],
                "adjustments": [],
                "supplier_payments": [],
                "invoice_seq": {},
            }
    return _SHOP_STORES[shop_id]


def _get_client():
    try:
        return get_supabase()
    except Exception as exc:
        logger.error("Supabase unavailable in inventory: %s", exc)
        if settings.STRICT_DB_MODE:
            raise HTTPException(status_code=503, detail="Database connection unavailable")
        return None


def _handle_db_error(exc: Exception, action: str) -> None:
    logger.error("Inventory DB failure during %s: %s", action, exc)
    if settings.STRICT_DB_MODE:
        raise HTTPException(status_code=503, detail=f"Database error during {action}")


def _select_by_shop_strict(supabase, table_name: str, shop_id: str) -> list:
    res = supabase.table(table_name).select("*").eq("shop_id", shop_id).execute()
    return res.data or []


def _apply_list_query(
    rows: list,
    q: Optional[str] = None,
    from_date: Optional[str] = None,
    to_date: Optional[str] = None,
    since: Optional[str] = None,
    offset: int = 0,
    limit: Optional[int] = None,
    search_fields: tuple[str, ...] = ("name", "customer_name", "invoice_number"),
) -> list:
    out = rows
    if q:
        needle = q.strip().lower()
        out = [
            r for r in out
            if any(needle in str(r.get(f) or "").lower() for f in search_fields)
        ]
    if since:
        out = [r for r in out if str(r.get("created_at") or r.get("date") or "") > since]
    if from_date:
        out = [r for r in out if str(r.get("date") or r.get("created_at") or "")[:10] >= from_date]
    if to_date:
        out = [r for r in out if str(r.get("date") or r.get("created_at") or "")[:10] <= to_date]
    if offset > 0:
        out = out[offset:]
    if limit is not None and limit > 0:
        out = out[:limit]
    return out


def _current_fiscal_year() -> str:
    now = datetime.now(timezone.utc)
    start_yr = now.year if now.month >= 4 else now.year - 1
    return f"{start_yr % 100:02d}-{(start_yr + 1) % 100:02d}"


def _next_invoice_number(supabase, shop_id: str) -> str:
    fy = _current_fiscal_year()
    if supabase:
        try:
            res = supabase.rpc("next_invoice_number", {"p_shop_id": shop_id, "p_fiscal_year": fy}).execute()
            if res.data:
                return str(res.data)
        except Exception as exc:
            logger.warning("RPC next_invoice_number fallback used: %s", exc)
    store = get_shop_store(shop_id)
    seqs = store.setdefault("invoice_seq", {})
    next_n = int(seqs.get(fy, 0)) + 1
    seqs[fy] = next_n
    return f"INV/{fy}/{next_n:04d}"


def _get_seller_state_code(supabase, shop_id: str) -> str:
    if supabase:
        try:
            ures = supabase.table("users").select("state_code,gstin").eq("shop_id", shop_id).limit(1).execute()
            if ures.data:
                u = ures.data[0]
                gstin = str(u.get("gstin") or "")
                return str(u.get("state_code") or (gstin[:2] if len(gstin) >= 2 and gstin[:2].isdigit() else "07"))
        except Exception:
            pass
    from app.api.endpoints.auth import _LOCAL_USERS
    for u in _LOCAL_USERS:
        if u.get("shopId") == shop_id:
            gstin = str(u.get("gstin") or "")
            return str(u.get("state_code") or (gstin[:2] if len(gstin) >= 2 and gstin[:2].isdigit() else "07"))
    return "07"


def _compute_server_bill_math(
    data: BillCreate,
    catalog: list,
    seller_state_code: str,
) -> dict:
    catalog_by_name = {(p.get("name") or "").strip().lower(): p for p in catalog}
    reconciled_items: list[dict] = []
    subtotal_dec = Decimal("0")

    for it in data.items:
        d = it.model_dump()
        qty_dec = _dec(d.get("qty") or 0)
        cat_match = catalog_by_name.get((d.get("name") or "").strip().lower())
        if cat_match and not data.is_return and _dec(cat_match.get("price") or 0) > 0:
            unit_price = _dec(cat_match["price"])
            wholesale = _dec(cat_match.get("wholesale_price") or 0)
            submitted_unit = (_dec(d.get("price") or 0) / qty_dec) if qty_dec > 0 else unit_price
            use_wholesale = wholesale > 0 and (bool(d.get("is_wholesale")) or abs(submitted_unit - wholesale) <= Decimal("0.05"))
            authoritative_unit = wholesale if use_wholesale else unit_price
            line_price = _money(authoritative_unit * qty_dec)
            d["price"] = line_price
            d["is_wholesale"] = bool(use_wholesale)
            d["gst_rate"] = float(cat_match.get("gst_rate") or d.get("gst_rate") or 0.0)
            if not d.get("hsn_code") and cat_match.get("hsn_code"):
                d["hsn_code"] = cat_match["hsn_code"]
        subtotal_dec += _dec(d.get("price") or 0)
        reconciled_items.append(d)

    if not reconciled_items:
        subtotal_dec = _dec(data.subtotal if data.subtotal is not None else data.total)

    subtotal_val = _money(max(Decimal("0"), subtotal_dec))
    subtotal_q = _dec(subtotal_val)
    discount_q = min(subtotal_q, max(Decimal("0"), _dec(data.discount or 0)))
    discount_val = _money(discount_q)
    taxable_q = max(Decimal("0"), subtotal_q - discount_q)

    tax_inclusive = bool(getattr(data, "tax_inclusive", False))
    has_item_rates = any(float(it.get("gst_rate") or 0) > 0 for it in reconciled_items)

    if has_item_rates and subtotal_q > 0:
        gst_dec = Decimal("0")
        for it in reconciled_items:
            line_share = (_dec(it.get("price") or 0) / subtotal_q) * taxable_q
            rate = _dec(it.get("gst_rate") or 0)
            if tax_inclusive and rate > 0:
                gst_dec += (line_share * rate) / (Decimal("100") + rate)
            else:
                gst_dec += (line_share * rate) / Decimal("100")
        gst_amount = _money(gst_dec)
        base_for_rate = (taxable_q - _dec(gst_amount)) if tax_inclusive else taxable_q
        effective_rate = _money((_dec(gst_amount) / base_for_rate) * Decimal("100")) if base_for_rate > 0 else 0.0
    elif float(data.gst_rate or 0) > 0:
        effective_rate = float(data.gst_rate or 0)
        rate_dec = _dec(effective_rate)
        if tax_inclusive:
            gst_amount = _money((taxable_q * rate_dec) / (Decimal("100") + rate_dec))
        else:
            gst_amount = _money((taxable_q * rate_dec) / Decimal("100"))
    else:
        effective_rate = 0.0
        gst_amount = 0.0

    total = _money(taxable_q) if tax_inclusive else _money(taxable_q + _dec(gst_amount))
    buyer_gstin = (data.buyer_gstin or "").strip().upper()
    buyer_state = (data.buyer_state_code or (buyer_gstin[:2] if len(buyer_gstin) >= 2 and buyer_gstin[:2].isdigit() else "") or seller_state_code).strip()
    if buyer_state == seller_state_code:
        cgst = _money(_dec(gst_amount) / Decimal("2"))
        sgst = _money(_dec(gst_amount) - _dec(cgst))
        igst = 0.0
    else:
        cgst = 0.0
        sgst = 0.0
        igst = gst_amount

    return {
        "items": reconciled_items,
        "subtotal": subtotal_val,
        "discount": discount_val,
        "gst_rate": effective_rate,
        "gst_amount": gst_amount,
        "cgst_amount": cgst,
        "sgst_amount": sgst,
        "igst_amount": igst,
        "buyer_gstin": buyer_gstin,
        "buyer_state_code": buyer_state,
        "tax_inclusive": tax_inclusive,
        "total": total,
    }


def _check_idempotency(shop_id: str, key: Optional[str], supabase) -> Optional[dict]:
    if not key:
        return None
    cached = _IDEMPOTENCY_CACHE.get((shop_id, key))
    if cached:
        return cached
    r = get_redis_client()
    if r is not None:
        try:
            raw = r.get(f"idem:{shop_id}:{key}")
            if raw:
                return json.loads(raw)
        except Exception:
            pass
    if supabase:
        try:
            res = supabase.table("bills").select("*").eq("shop_id", shop_id).eq("idempotency_key", key).limit(1).execute()
            if res.data:
                return res.data[0]
        except Exception:
            pass
    return None


def _save_idempotency(shop_id: str, key: Optional[str], obj: dict) -> None:
    if not key:
        return
    _IDEMPOTENCY_CACHE[(shop_id, key)] = obj
    r = get_redis_client()
    if r is not None:
        try:
            r.setex(f"idem:{shop_id}:{key}", 86400, json.dumps(obj, default=str))
        except Exception:
            pass


def _product_payload(data: ProductCreate, shop_id: str) -> dict:
    cost_price = data.cost_price if data.cost_price is not None else round(float(data.price) * 0.85, 2)
    return {
        "name": data.name.strip(),
        "hindi_name": (data.hindi_name or "").strip(),
        "price": float(data.price),
        "cost_price": float(cost_price),
        "mrp": float(data.mrp or 0.0),
        "wholesale_price": float(data.wholesale_price or 0.0),
        "low_stock_threshold": float(data.low_stock_threshold if data.low_stock_threshold is not None else 10.0),
        "unit": data.unit,
        "stock": float(data.stock),
        "category": data.category or "Staples",
        "expiry": data.expiry,
        "barcode": data.barcode,
        "gst_rate": float(data.gst_rate or 0.0),
        "hsn_code": data.hsn_code or "",
        "image_url": data.image_url or "",
        "shop_id": shop_id,
    }


@router.get("/public/shop/{shop_id}", dependencies=[Depends(rate_limit("public_shop", 45, 60))])
async def get_public_shop(shop_id: str):
    from app.api.endpoints.auth import _LOCAL_USERS

    shop_meta = {"shopId": shop_id, "shopName": "Kirana Storefront", "address": "", "upiId": ""}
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
                    "image_url": p.get("image_url", ""),
                }
                for p in pres
            ]
            return {**shop_meta, "products": public_items}
        except Exception as exc:
            _handle_db_error(exc, "get_public_shop")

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
            "image_url": p.get("image_url", ""),
        }
        for p in store["products"]
    ]
    return {**shop_meta, "products": public_items}


@router.get("/public/order/{tracking_code}", dependencies=[Depends(rate_limit("public_order_track", 45, 60))])
async def track_public_order(tracking_code: str):
    code = tracking_code.strip().upper()
    supabase = _get_client()
    if supabase:
        try:
            res = supabase.table("orders").select("id,tracking_code,customer_name,total,status,delivery_slot,created_at").eq("tracking_code", code).limit(1).execute()
            if res.data:
                return res.data[0]
        except Exception as exc:
            _handle_db_error(exc, "track_public_order")
    if "shop_01" not in _SHOP_STORES:
        get_shop_store("shop_01")
    for store in _SHOP_STORES.values():
        for o in store["orders"]:
            if str(o.get("tracking_code") or "").upper() == code:
                return {
                    "id": o["id"],
                    "tracking_code": o["tracking_code"],
                    "customer_name": o.get("customer_name"),
                    "total": o.get("total"),
                    "status": o.get("status", "Pending"),
                    "delivery_slot": o.get("delivery_slot", ""),
                }
    raise HTTPException(status_code=404, detail="Order tracking code not found")


@router.get("/products")
async def get_products(
    q: Optional[str] = Query(default=None),
    limit: Optional[int] = Query(default=None, ge=1, le=5000),
    offset: int = Query(default=0, ge=0),
    current_user: dict = Depends(get_current_user),
):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            rows = _select_by_shop_strict(supabase, "products", shop_id)
            return _apply_list_query(rows, q=q, offset=offset, limit=limit, search_fields=("name", "hindi_name", "barcode", "category"))
        except Exception as exc:
            _handle_db_error(exc, "get_products")
    return _apply_list_query(get_shop_store(shop_id)["products"], q=q, offset=offset, limit=limit, search_fields=("name", "hindi_name", "barcode", "category"))


@router.post("/products")
async def add_product(data: ProductCreate, current_user: dict = Depends(require_roles("owner", "manager"))):
    shop_id = current_user["shopId"]
    payload = _product_payload(data, shop_id)
    supabase = _get_client()
    if supabase:
        try:
            resp = supabase.table("products").insert(payload).execute()
            if resp.data:
                record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "product_created", "product", str(resp.data[0]["id"]), {"name": payload["name"]})
                return resp.data
        except Exception as exc:
            _handle_db_error(exc, "add_product")
    item = {"id": _next_id(), **payload}
    get_shop_store(shop_id)["products"].insert(0, item)
    save_local_store(shop_id)
    record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "product_created", "product", str(item["id"]), {"name": payload["name"]})
    return [item]


@router.post("/products/starter-kit")
async def install_starter_catalog(current_user: dict = Depends(require_roles("owner", "manager"))):
    shop_id = current_user["shopId"]
    rows = [dict(p, shop_id=shop_id, mrp=p["price"], wholesale_price=round(p["price"] * 0.92, 2), low_stock_threshold=10) for p in deepcopy(STARTER_KIRANA_CATALOG)]
    supabase = _get_client()
    if supabase:
        try:
            resp = supabase.table("products").insert(rows).execute()
            if resp.data:
                record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "starter_catalog_loaded", "product", "", {"count": len(resp.data)})
                return {"imported": len(resp.data), "products": resp.data}
        except Exception as exc:
            _handle_db_error(exc, "install_starter_catalog")

    store = get_shop_store(shop_id)["products"]
    created = []
    for r in rows:
        item = {"id": _next_id(), **r}
        store.append(item)
        created.append(item)
    save_local_store(shop_id)
    record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "starter_catalog_loaded", "product", "", {"count": len(created)})
    return {"imported": len(created), "products": created}


@router.post("/products/bulk")
async def bulk_import_products(
    data: BulkImportRequest,
    current_user: dict = Depends(require_roles("owner", "manager")),
):
    shop_id = current_user["shopId"]
    rows = [_product_payload(it, shop_id) for it in data.items]
    supabase = _get_client()
    if supabase:
        try:
            resp = supabase.table("products").insert(rows).execute()
            if resp.data:
                record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "bulk_import", "product", "", {"count": len(resp.data)})
                return {"imported": len(resp.data), "products": resp.data}
        except Exception as exc:
            _handle_db_error(exc, "bulk_import_products")
    store = get_shop_store(shop_id)["products"]
    created = []
    for r in rows:
        item = {"id": _next_id(), **r}
        store.insert(0, item)
        created.append(item)
    save_local_store(shop_id)
    record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "bulk_import", "product", "", {"count": len(created)})
    return {"imported": len(created), "products": created}


@router.put("/products/{product_id}")
async def update_product(
    product_id: int,
    data: ProductUpdate,
    current_user: dict = Depends(require_roles("owner", "manager")),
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
                record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "product_updated", "product", str(product_id), updates)
                return resp.data
        except Exception as exc:
            _handle_db_error(exc, "update_product")
    for prod in get_shop_store(shop_id)["products"]:
        if prod["id"] == product_id:
            prod.update(updates)
            save_local_store(shop_id)
            record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "product_updated", "product", str(product_id), updates)
            return [prod]
    raise HTTPException(status_code=404, detail="Product not found for this shop")


@router.get("/customers")
async def get_customers(current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            return _select_by_shop_strict(supabase, "customers", shop_id)
        except Exception as exc:
            _handle_db_error(exc, "get_customers")
    return get_shop_store(shop_id)["customers"]


@router.post("/customers")
async def create_customer(
    data: CustomerCreate,
    current_user: dict = Depends(get_current_user),
):
    """Create or return existing customer by name so counter quick-adds persist server-side."""
    shop_id = current_user["shopId"]
    clean_name = data.name.strip()
    clean_phone = (data.phone or "N/A").strip() or "N/A"
    clean_gstin = (data.gstin or "").strip().upper()
    row = {
        "name": clean_name,
        "phone": clean_phone,
        "gstin": clean_gstin,
        "credit_limit": float(data.credit_limit or 0.0),
        "due_date": data.due_date,
        "balance": 0.0,
        "shop_id": shop_id,
    }
    supabase = _get_client()
    if supabase:
        try:
            existing = supabase.table("customers").select("*").eq("shop_id", shop_id).ilike("name", clean_name).limit(1).execute()
            if existing.data:
                cust = existing.data[0]
                if clean_phone != "N/A" and cust.get("phone") != clean_phone:
                    upd = supabase.table("customers").update({"phone": clean_phone}).eq("id", cust["id"]).eq("shop_id", shop_id).execute()
                    return upd.data[0] if upd.data else cust
                return cust
            res = supabase.table("customers").insert(row).execute()
            if res.data:
                return res.data[0]
        except Exception as exc:
            _handle_db_error(exc, "create_customer")

    store = get_shop_store(shop_id)
    existing_local = next((c for c in store["customers"] if c["name"].lower() == clean_name.lower()), None)
    if existing_local:
        if clean_phone != "N/A":
            existing_local["phone"] = clean_phone
            save_local_store(shop_id)
        return existing_local
    created = {"id": _next_id(), **row}
    store["customers"].insert(0, created)
    save_local_store(shop_id)
    return created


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
        except Exception as exc:
            _handle_db_error(exc, "update_customer")
    for c in get_shop_store(shop_id)["customers"]:
        if c["id"] == customer_id:
            c.update(updates)
            save_local_stores()
            return [c]
    raise HTTPException(status_code=404, detail="Customer not found for this shop")


@router.get("/ledger")
async def get_ledger(
    since: Optional[str] = Query(default=None),
    limit: Optional[int] = Query(default=None, ge=1, le=5000),
    offset: int = Query(default=0, ge=0),
    current_user: dict = Depends(get_current_user),
):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            rows = _select_by_shop_strict(supabase, "ledger", shop_id)
            return _apply_list_query(rows, since=since, offset=offset, limit=limit)
        except Exception as exc:
            _handle_db_error(exc, "get_ledger")
    return _apply_list_query(get_shop_store(shop_id)["ledger"], since=since, offset=offset, limit=limit)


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
                c_res = supabase.table("customers").select("*").eq("id", data.customer_id).eq("shop_id", shop_id).execute()
                if c_res.data:
                    cust = c_res.data[0]
            if not cust:
                c_res = supabase.table("customers").select("*").eq("shop_id", shop_id).ilike("name", customer_name).execute()
                if c_res.data:
                    cust = c_res.data[0]

            if cust:
                curr_bal = float(cust.get("balance") or 0)
                limit = float(cust.get("credit_limit") or 0)
                if entry_type == "credit" and limit > 0 and (curr_bal + amount) > limit:
                    raise HTTPException(status_code=400, detail=f"Credit limit ₹{limit:g} exceeded for {cust.get('name', customer_name)}")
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
            record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), f"ledger_{entry_type}", "ledger", str(created_id), {"customer": customer_name, "amount": amount})
            return {"status": "success", "id": created_id, "customer_id": cust_id, "new_balance": new_bal}
        except HTTPException:
            raise
        except Exception as exc:
            _handle_db_error(exc, "add_ledger")

    store = get_shop_store(shop_id)
    cust = None
    if data.customer_id is not None:
        cust = next((c for c in store["customers"] if c["id"] == data.customer_id), None)
    if not cust:
        cust = next((c for c in store["customers"] if c["name"].lower() == customer_name.lower()), None)

    if cust:
        curr_bal = float(cust.get("balance") or 0)
        limit = float(cust.get("credit_limit") or 0)
        if entry_type == "credit" and limit > 0 and (curr_bal + amount) > limit:
            raise HTTPException(status_code=400, detail=f"Credit limit ₹{limit:g} exceeded for {cust['name']}")
        cust["balance"] = round(curr_bal + amount if entry_type == "credit" else max(0.0, curr_bal - amount), 2)
    else:
        cust = {
            "id": _next_id(),
            "name": customer_name,
            "phone": data.phone or "N/A",
            "gstin": "",
            "credit_limit": 0.0,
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
        "created_at": datetime.now(timezone.utc).isoformat(),
        "shop_id": shop_id,
    })
    save_local_store(shop_id)
    record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), f"ledger_{entry_type}", "ledger", str(entry_id), {"customer": cust["name"], "amount": amount})
    return {"status": "success", "id": entry_id, "customer_id": cust["id"], "new_balance": cust["balance"]}


@router.delete("/ledger/{entry_id}")
async def delete_ledger_entry(
    entry_id: int,
    current_user: dict = Depends(require_roles("owner", "manager")),
):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            row_res = supabase.table("ledger").select("*").eq("id", entry_id).eq("shop_id", shop_id).execute()
            if row_res.data:
                entry = row_res.data[0]
                amt = float(entry.get("amount") or 0)
                cust_res = None
                if entry.get("customer_id"):
                    cust_res = supabase.table("customers").select("*").eq("id", entry["customer_id"]).eq("shop_id", shop_id).execute()
                if not cust_res or not cust_res.data:
                    cust_res = supabase.table("customers").select("*").eq("shop_id", shop_id).ilike("name", entry.get("customer_name", "")).execute()
                if cust_res and cust_res.data:
                    c = cust_res.data[0]
                    bal = float(c.get("balance") or 0)
                    reverted = max(0.0, bal - amt) if entry.get("type") == "credit" else bal + amt
                    supabase.table("customers").update({"balance": round(reverted, 2)}).eq("id", c["id"]).eq("shop_id", shop_id).execute()
                supabase.table("ledger").delete().eq("id", entry_id).eq("shop_id", shop_id).execute()
                record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "ledger_deleted", "ledger", str(entry_id))
                return {"status": "deleted", "id": entry_id}
        except Exception as exc:
            _handle_db_error(exc, "delete_ledger_entry")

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
        save_local_store(shop_id)
        record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "ledger_deleted", "ledger", str(entry_id))
    return {"status": "deleted", "id": entry_id}


@router.get("/bills")
async def get_bills(
    q: Optional[str] = Query(default=None),
    from_date: Optional[str] = Query(default=None),
    to_date: Optional[str] = Query(default=None),
    since: Optional[str] = Query(default=None),
    limit: Optional[int] = Query(default=None, ge=1, le=5000),
    offset: int = Query(default=0, ge=0),
    current_user: dict = Depends(get_current_user),
):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            rows = _select_by_shop_strict(supabase, "bills", shop_id)
            return _apply_list_query(rows, q=q, from_date=from_date, to_date=to_date, since=since, offset=offset, limit=limit, search_fields=("customer_name", "invoice_number", "payment_mode"))
        except Exception as exc:
            _handle_db_error(exc, "get_bills")
    return _apply_list_query(get_shop_store(shop_id)["bills"], q=q, from_date=from_date, to_date=to_date, since=since, offset=offset, limit=limit, search_fields=("customer_name", "invoice_number", "payment_mode"))


def _validate_return_quantities(shop_id: str, original_bill_id: int, return_items: list[dict], supabase) -> None:
    """Prevent duplicate or over-quantity returns against an original bill."""
    orig_bill = None
    prior_returns: list[dict] = []
    if supabase:
        try:
            bres = supabase.table("bills").select("*").eq("shop_id", shop_id).eq("id", original_bill_id).limit(1).execute()
            orig_bill = bres.data[0] if bres.data else None
            rres = supabase.table("bills").select("*").eq("shop_id", shop_id).eq("original_bill_id", original_bill_id).eq("is_return", True).execute()
            prior_returns = rres.data or []
        except Exception as exc:
            _handle_db_error(exc, "validate_return_quantities")
    else:
        bills = get_shop_store(shop_id)["bills"]
        orig_bill = next((b for b in bills if b["id"] == original_bill_id), None)
        prior_returns = [b for b in bills if b.get("original_bill_id") == original_bill_id and b.get("is_return")]

    if not orig_bill:
        raise HTTPException(status_code=404, detail=f"Original invoice #{original_bill_id} not found")

    raw_orig_items = orig_bill.get("items")
    orig_items = json.loads(raw_orig_items) if isinstance(raw_orig_items, str) else (raw_orig_items or [])
    sold_qty: dict[str, float] = {}
    for it in orig_items:
        nm = (it.get("name") or "").strip().lower()
        sold_qty[nm] = sold_qty.get(nm, 0.0) + float(it.get("qty") or 0)

    returned_qty: dict[str, float] = {}
    for rb in prior_returns:
        raw_ri = rb.get("items")
        ri = json.loads(raw_ri) if isinstance(raw_ri, str) else (raw_ri or [])
        for it in ri:
            nm = (it.get("name") or "").strip().lower()
            returned_qty[nm] = returned_qty.get(nm, 0.0) + float(it.get("qty") or 0)

    for it in return_items:
        nm = (it.get("name") or "").strip().lower()
        req = float(it.get("qty") or 0)
        allowed = round(sold_qty.get(nm, 0.0) - returned_qty.get(nm, 0.0), 3)
        if req > allowed + 1e-6:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot return {req:g} of {it.get('name')} (only {max(0.0, allowed):g} remaining on Bill #{original_bill_id})",
            )


@router.post("/bills")
async def create_bill(
    data: BillCreate,
    x_idempotency_key: Optional[str] = Header(default=None),
    current_user: dict = Depends(get_current_user),
):
    shop_id = current_user["shopId"]
    supabase = _get_client()

    existing_idem = _check_idempotency(shop_id, x_idempotency_key, supabase)
    if existing_idem:
        return [existing_idem]

    if supabase:
        try:
            catalog = _select_by_shop_strict(supabase, "products", shop_id)
        except Exception as exc:
            _handle_db_error(exc, "load_catalog_for_bill")
            catalog = []
    else:
        catalog = get_shop_store(shop_id)["products"]

    if data.is_return and data.original_bill_id:
        _validate_return_quantities(shop_id, data.original_bill_id, [it.model_dump() for it in data.items], supabase)

    seller_state = _get_seller_state_code(supabase, shop_id)
    math = _compute_server_bill_math(data, catalog, seller_state)
    items_list = math["items"]
    total = math["total"]

    if not data.is_return:
        catalog_map = {(p.get("name") or "").strip().lower(): p for p in catalog}
        for it in items_list:
            cat_match = catalog_map.get((it.get("name") or "").strip().lower())
            req_qty = float(it.get("qty") or 0)
            if cat_match and float(cat_match.get("stock") or 0) + 1e-6 < req_qty:
                raise HTTPException(
                    status_code=400,
                    detail=f"Insufficient stock for {cat_match.get('name')} (only {cat_match.get('stock', 0)} {cat_match.get('unit', 'unit')} left)",
                )

    paid_amount = float(data.paid_amount if data.paid_amount is not None else (0.0 if data.payment_mode == "udhaar" else total))
    paid_amount = round(min(total, max(0.0, paid_amount)), 2)
    udhaar_amount = round(max(0.0, total - paid_amount), 2) if data.payment_mode in ("udhaar", "split") else 0.0

    # Credit limit check before accepting Udhaar/Split bill
    if not data.is_return and udhaar_amount > 0:
        cust = None
        if supabase:
            try:
                if data.customer_id:
                    cres = supabase.table("customers").select("*").eq("shop_id", shop_id).eq("id", data.customer_id).limit(1).execute()
                    cust = cres.data[0] if cres.data else None
                elif data.customer_name:
                    cres = supabase.table("customers").select("*").eq("shop_id", shop_id).ilike("name", data.customer_name.strip()).limit(1).execute()
                    cust = cres.data[0] if cres.data else None
            except Exception:
                cust = None
        else:
            custs = get_shop_store(shop_id)["customers"]
            cust = next((c for c in custs if (data.customer_id and c["id"] == data.customer_id) or c["name"].lower() == (data.customer_name or "").strip().lower()), None)
        if cust:
            lim = float(cust.get("credit_limit") or 0)
            if lim > 0 and (float(cust.get("balance") or 0) + udhaar_amount) > lim:
                raise HTTPException(status_code=400, detail=f"Credit limit ₹{lim:g} exceeded for {cust.get('name')}")

    invoice_number = _next_invoice_number(supabase, shop_id)
    cashier_name = data.cashier_name or current_user.get("name") or "Counter"
    bill_row = {
        "customer_name": (data.customer_name or "Cash Customer").strip(),
        "customer_id": data.customer_id,
        "invoice_number": invoice_number,
        "original_bill_id": data.original_bill_id,
        "items": json.dumps(items_list),
        "subtotal": math["subtotal"],
        "discount": math["discount"],
        "gst_rate": math["gst_rate"],
        "gst_amount": math["gst_amount"],
        "cgst_amount": math["cgst_amount"],
        "sgst_amount": math["sgst_amount"],
        "igst_amount": math["igst_amount"],
        "buyer_gstin": math["buyer_gstin"],
        "buyer_state_code": math["buyer_state_code"],
        "tax_inclusive": math["tax_inclusive"],
        "upi_ref": (data.upi_ref or "").strip(),
        "total": total,
        "payment_mode": data.payment_mode or "cash",
        "paid_amount": paid_amount,
        "udhaar_amount": udhaar_amount,
        "tendered_amount": data.tendered_amount,
        "change_returned": float(data.change_returned or 0.0),
        "is_return": bool(data.is_return),
        "cashier_name": cashier_name,
        "shop_id": shop_id,
    }
    if x_idempotency_key:
        bill_row["idempotency_key"] = x_idempotency_key
    stock_sign = 1 if data.is_return else -1

    if supabase:
        try:
            try:
                rpc_res = supabase.rpc("create_bill_atomic", {
                    "p_shop_id": shop_id,
                    "p_customer_id": data.customer_id,
                    "p_customer_name": bill_row["customer_name"],
                    "p_items": items_list,
                    "p_subtotal": bill_row["subtotal"],
                    "p_discount": bill_row["discount"],
                    "p_gst_rate": bill_row["gst_rate"],
                    "p_gst_amount": bill_row["gst_amount"],
                    "p_total": bill_row["total"],
                    "p_payment_mode": bill_row["payment_mode"],
                    "p_paid_amount": bill_row["paid_amount"],
                    "p_udhaar_amount": bill_row["udhaar_amount"],
                    "p_is_return": bill_row["is_return"],
                    "p_cashier_name": cashier_name,
                    "p_idempotency_key": x_idempotency_key,
                    "p_invoice_number": invoice_number,
                    "p_original_bill_id": data.original_bill_id,
                    "p_cgst_amount": bill_row["cgst_amount"],
                    "p_sgst_amount": bill_row["sgst_amount"],
                    "p_igst_amount": bill_row["igst_amount"],
                    "p_buyer_gstin": bill_row["buyer_gstin"],
                    "p_buyer_state_code": bill_row["buyer_state_code"],
                    "p_upi_ref": bill_row["upi_ref"],
                    "p_tax_inclusive": bill_row["tax_inclusive"],
                }).execute()
                if rpc_res.data:
                    created_obj = rpc_res.data[0] if isinstance(rpc_res.data, list) else rpc_res.data
                    created_obj["ledger_synced"] = bool(not data.is_return and bill_row["payment_mode"] in ("udhaar", "split") and udhaar_amount > 0)
                    _save_idempotency(shop_id, x_idempotency_key, created_obj)
                    record_audit_log(shop_id, cashier_name, current_user.get("role", "owner"), "bill_return" if data.is_return else "bill_created", "bill", str(created_obj.get("id", "")), {"invoice_number": invoice_number, "total": bill_row["total"], "mode": bill_row["payment_mode"]})
                    return [created_obj]
            except Exception as rpc_exc:
                if "Insufficient stock" in str(rpc_exc):
                    raise HTTPException(status_code=400, detail=str(rpc_exc))

            resp = supabase.table("bills").insert(bill_row).execute()
            for item in items_list:
                item_name = (item.get("name") or "").strip()
                qty_sold = float(item.get("qty") or 0)
                if item_name and qty_sold > 0:
                    prod_res = supabase.table("products").select("*").eq("shop_id", shop_id).ilike("name", item_name).execute()
                    if prod_res.data:
                        prod = prod_res.data[0]
                        curr_stock = float(prod.get("stock") or 0)
                        new_stock = round(max(0.0, curr_stock + stock_sign * qty_sold), 2)
                        supabase.table("products").update({"stock": new_stock}).eq("id", prod["id"]).eq("shop_id", shop_id).execute()
            if resp.data:
                created_obj = resp.data[0]
                if not data.is_return and bill_row["payment_mode"] in ("udhaar", "split") and udhaar_amount > 0:
                    cust_id = data.customer_id
                    cname = bill_row["customer_name"]
                    c_res = supabase.table("customers").select("*").eq("shop_id", shop_id).ilike("name", cname).limit(1).execute()
                    if c_res.data:
                        cust_row = c_res.data[0]
                        cust_id = cust_row["id"]
                        new_bal = _money(float(cust_row.get("balance") or 0) + udhaar_amount)
                        supabase.table("customers").update({"balance": new_bal}).eq("id", cust_id).eq("shop_id", shop_id).execute()
                    else:
                        c_ins = supabase.table("customers").insert({"shop_id": shop_id, "name": cname, "phone": "N/A", "balance": udhaar_amount}).execute()
                        cust_id = c_ins.data[0]["id"] if c_ins.data else None
                    supabase.table("ledger").insert({
                        "shop_id": shop_id, "customer_id": cust_id, "customer_name": cname,
                        "amount": udhaar_amount, "type": "credit", "note": f"Bill {invoice_number}"
                    }).execute()
                    created_obj["ledger_synced"] = True
                    created_obj["customer_id"] = cust_id
                _save_idempotency(shop_id, x_idempotency_key, created_obj)
                record_audit_log(shop_id, cashier_name, current_user.get("role", "owner"), "bill_return" if data.is_return else "bill_created", "bill", str(created_obj.get("id", "")), {"invoice_number": invoice_number, "total": bill_row["total"], "mode": bill_row["payment_mode"]})
                return [created_obj]
        except HTTPException:
            raise
        except Exception as exc:
            _handle_db_error(exc, "create_bill")

    store = get_shop_store(shop_id)
    for item in items_list:
        item_name = (item.get("name") or "").strip().lower()
        qty_sold = float(item.get("qty") or 0)
        for prod in store["products"]:
            if (prod.get("name") or "").lower() == item_name:
                prod["stock"] = round(max(0.0, float(prod.get("stock") or 0) + stock_sign * qty_sold), 2)
                if not data.is_return and qty_sold > 0:
                    rem = qty_sold
                    matching_batches = sorted(
                        [b for b in store["batches"] if b.get("product_id") == prod["id"] and float(b.get("qty") or 0) > 0],
                        key=lambda b: str(b.get("expiry") or "9999-12-31"),
                    )
                    for b in matching_batches:
                        if rem <= 0:
                            break
                        avail = float(b.get("qty") or 0)
                        take = min(avail, rem)
                        b["qty"] = round(avail - take, 3)
                        rem = round(rem - take, 3)
                break

    ledger_synced = False
    new_cust_balance = None
    resolved_cust_id = data.customer_id
    if not data.is_return and bill_row["payment_mode"] in ("udhaar", "split") and udhaar_amount > 0:
        cname = bill_row["customer_name"]
        cust = next(
            (c for c in store["customers"] if (data.customer_id and c["id"] == data.customer_id) or c["name"].lower() == cname.lower()),
            None,
        )
        if cust:
            cust["balance"] = _money(float(cust.get("balance") or 0) + udhaar_amount)
        else:
            cust = {"id": _next_id(), "name": cname, "phone": "N/A", "gstin": "", "credit_limit": 0.0, "balance": udhaar_amount, "shop_id": shop_id}
            store["customers"].append(cust)
        resolved_cust_id = cust["id"]
        new_cust_balance = cust["balance"]
        store["ledger"].insert(0, {
            "id": _next_id(),
            "customer_id": cust["id"],
            "customer_name": cust["name"],
            "amount": udhaar_amount,
            "type": "credit",
            "note": f"Bill {invoice_number}",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "shop_id": shop_id,
        })
        ledger_synced = True

    created = {
        "id": _next_id(),
        **bill_row,
        "customer_id": resolved_cust_id,
        "items": items_list,
        "ledger_synced": ledger_synced,
        **({"new_customer_balance": new_cust_balance} if new_cust_balance is not None else {}),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    store["bills"].insert(0, created)
    save_local_store(shop_id)
    _save_idempotency(shop_id, x_idempotency_key, created)
    record_audit_log(shop_id, cashier_name, current_user.get("role", "owner"), "bill_return" if data.is_return else "bill_created", "bill", str(created["id"]), {"invoice_number": invoice_number, "total": bill_row["total"], "mode": bill_row["payment_mode"]})
    return [created]


@router.delete("/bills/{bill_id}")
async def delete_bill(
    bill_id: int,
    current_user: dict = Depends(require_roles("owner", "manager")),
):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            b_res = supabase.table("bills").select("*").eq("id", bill_id).eq("shop_id", shop_id).execute()
            if b_res.data:
                bill = b_res.data[0]
                raw_items = bill.get("items")
                items = json.loads(raw_items) if isinstance(raw_items, str) else (raw_items or [])
                restore_sign = -1 if bill.get("is_return") else 1
                for item in items:
                    name = (item.get("name") or "").strip()
                    qty = float(item.get("qty") or 0)
                    if name and qty > 0:
                        p_res = supabase.table("products").select("*").eq("shop_id", shop_id).ilike("name", name).execute()
                        if p_res.data:
                            p = p_res.data[0]
                            next_stock = round(max(0.0, float(p.get("stock") or 0) + restore_sign * qty), 2)
                            supabase.table("products").update({"stock": next_stock}).eq("id", p["id"]).eq("shop_id", shop_id).execute()

                udhaar_amt = float(bill.get("udhaar_amount") or 0)
                if not bill.get("is_return") and udhaar_amt > 0 and bill.get("customer_name"):
                    cres = supabase.table("customers").select("*").eq("shop_id", shop_id).ilike("name", bill["customer_name"]).limit(1).execute()
                    if cres.data:
                        c = cres.data[0]
                        next_bal = round(max(0.0, float(c.get("balance") or 0) - udhaar_amt), 2)
                        supabase.table("customers").update({"balance": next_bal}).eq("id", c["id"]).eq("shop_id", shop_id).execute()

                supabase.table("bills").delete().eq("id", bill_id).eq("shop_id", shop_id).execute()
                record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "bill_deleted", "bill", str(bill_id))
                return {"status": "deleted", "id": bill_id}
        except Exception as exc:
            _handle_db_error(exc, "delete_bill")

    store = get_shop_store(shop_id)
    idx = next((i for i, b in enumerate(store["bills"]) if b["id"] == bill_id), None)
    if idx is not None:
        bill = store["bills"].pop(idx)
        restore_sign = -1 if bill.get("is_return") else 1
        for item in bill.get("items") or []:
            for p in store["products"]:
                if (p.get("name") or "").lower() == (item.get("name") or "").lower():
                    p["stock"] = round(max(0.0, float(p.get("stock") or 0) + restore_sign * float(item.get("qty") or 0)), 2)
        udhaar_amt = float(bill.get("udhaar_amount") or 0)
        if not bill.get("is_return") and udhaar_amt > 0:
            cust = next((c for c in store["customers"] if c["name"].lower() == (bill.get("customer_name") or "").lower()), None)
            if cust:
                cust["balance"] = round(max(0.0, float(cust.get("balance") or 0) - udhaar_amt), 2)
        save_local_store(shop_id)
        record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "bill_deleted", "bill", str(bill_id))
    return {"status": "deleted", "id": bill_id}


@router.get("/purchases")
async def get_purchases(current_user: dict = Depends(get_current_user)):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            return _select_by_shop_strict(supabase, "purchases", shop_id)
        except Exception as exc:
            _handle_db_error(exc, "get_purchases")
    return get_shop_store(shop_id)["purchases"]


@router.post("/purchases")
async def record_purchase(
    data: PurchaseCreate,
    current_user: dict = Depends(require_roles("owner", "manager")),
):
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
                p_res = supabase.table("products").select("*").eq("shop_id", shop_id).ilike("name", it["name"].strip()).execute()
                if p_res.data:
                    p = p_res.data[0]
                    next_stock = round(float(p.get("stock") or 0) + float(it["qty"]), 2)
                    supabase.table("products").update({"stock": next_stock, "cost_price": float(it["cost_price"])}).eq("id", p["id"]).eq("shop_id", shop_id).execute()
                    try:
                        supabase.table("product_batches").insert({
                            "shop_id": shop_id,
                            "product_id": p["id"],
                            "batch_no": it.get("batch_no") or row["invoice_no"] or f"PUR-{int(time.time())}",
                            "qty": float(it["qty"]),
                            "cost_price": float(it["cost_price"]),
                            "expiry": it.get("expiry") or p.get("expiry"),
                        }).execute()
                    except Exception:
                        pass
            if resp.data:
                record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "purchase_recorded", "purchase", str(resp.data[0]["id"]), {"supplier": row["supplier_name"], "total": row["total_amount"]})
                return resp.data
        except Exception as exc:
            _handle_db_error(exc, "record_purchase")

    store = get_shop_store(shop_id)
    for it in items_list:
        for p in store["products"]:
            if (p.get("name") or "").lower() == it["name"].strip().lower():
                p["stock"] = round(float(p.get("stock") or 0) + float(it["qty"]), 2)
                p["cost_price"] = float(it["cost_price"])
                store["batches"].insert(0, {
                    "id": _next_id(),
                    "shop_id": shop_id,
                    "product_id": p["id"],
                    "batch_no": it.get("batch_no") or row["invoice_no"] or f"PUR-{len(store['batches']) + 1}",
                    "qty": float(it["qty"]),
                    "cost_price": float(it["cost_price"]),
                    "expiry": it.get("expiry") or p.get("expiry"),
                    "created_at": datetime.now(timezone.utc).isoformat(),
                })
                break
    created = {"id": _next_id(), **row, "items": items_list, "created_at": datetime.now(timezone.utc).isoformat()}
    store["purchases"].insert(0, created)
    save_local_store(shop_id)
    record_audit_log(shop_id, current_user.get("name", "Owner"), current_user.get("role", "owner"), "purchase_recorded", "purchase", str(created["id"]), {"supplier": row["supplier_name"], "total": row["total_amount"]})
    return [created]


@router.get("/orders")
async def get_orders(
    limit: Optional[int] = Query(default=None, ge=1, le=5000),
    offset: int = Query(default=0, ge=0),
    current_user: dict = Depends(get_current_user),
):
    shop_id = current_user["shopId"]
    supabase = _get_client()
    if supabase:
        try:
            return _apply_list_query(_select_by_shop_strict(supabase, "orders", shop_id), offset=offset, limit=limit)
        except Exception as exc:
            _handle_db_error(exc, "get_orders")
    return _apply_list_query(get_shop_store(shop_id)["orders"], offset=offset, limit=limit)


@router.post("/orders", dependencies=[Depends(rate_limit("public_order", 25, 60))])
async def create_order(data: OrderCreate):
    shop_id = (data.shop_id or "shop_01").strip()
    phone_digits = "".join(ch for ch in (data.phone or "") if ch.isdigit())
    if data.phone and len(phone_digits) < 10:
        raise HTTPException(status_code=400, detail="Please enter a valid 10-digit mobile number")

    supabase = _get_client()
    catalog = _select_by_shop_strict(supabase, "products", shop_id) if supabase else get_shop_store(shop_id)["products"]
    by_name = {(p.get("name") or "").strip().lower(): p for p in catalog}

    verified_items: list[dict] = []
    verified_total_dec = Decimal("0")
    for it in data.items:
        d = it.model_dump()
        match = by_name.get(it.name.strip().lower())
        qty_dec = _dec(it.qty or 0)
        if match:
            if float(match.get("stock") or 0) + 1e-6 < float(qty_dec):
                raise HTTPException(status_code=400, detail=f"Only {match.get('stock')} {match.get('unit', 'unit')} left for {match.get('name')}")
            d["price"] = _money(_dec(match.get("price") or 0) * qty_dec)
        verified_total_dec += _dec(d.get("price") or 0)
        verified_items.append(d)

    verified_total = _money(verified_total_dec) if verified_items else _money(data.total)
    tracking_code = f"ORD-{secrets.token_hex(3).upper()}"
    order_row = {
        "customer_name": data.customer_name.strip(),
        "phone": data.phone or "",
        "delivery_address": (data.delivery_address or "").strip(),
        "delivery_slot": (data.delivery_slot or "").strip(),
        "tracking_code": tracking_code,
        "items": json.dumps(verified_items),
        "total": verified_total,
        "status": "Pending",
        "shop_id": shop_id,
    }
    if supabase:
        try:
            resp = supabase.table("orders").insert(order_row).execute()
            if resp.data:
                return resp.data
        except Exception as exc:
            _handle_db_error(exc, "create_order")
    created = {
        "id": _next_id(),
        "customer_name": order_row["customer_name"],
        "phone": order_row["phone"],
        "delivery_address": order_row["delivery_address"],
        "delivery_slot": order_row["delivery_slot"],
        "tracking_code": tracking_code,
        "items": verified_items,
        "total": verified_total,
        "status": "Pending",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "shop_id": shop_id,
    }
    get_shop_store(shop_id)["orders"].insert(0, created)
    save_local_store(shop_id)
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
        except Exception as exc:
            _handle_db_error(exc, "update_order")
    for o in get_shop_store(shop_id)["orders"]:
        if o["id"] == order_id:
            o["status"] = data.status
            save_local_store(shop_id)
            return [o]
    raise HTTPException(status_code=404, detail="Order not found for this shop")
