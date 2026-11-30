from fastapi import APIRouter
from app.db.supabase_client import get_supabase
from app.schemas.inventory import (
    ProductCreate, ProductUpdate, BillCreate,
    LedgerCreate, CustomerUpdate, OrderCreate, OrderUpdate
)
import json
import time

router = APIRouter()

DEFAULT_PRODUCTS = [
    {"id": 1, "name": "Kurkure", "hindi_name": "कुरकुरे", "price": 20, "cost_price": 16, "unit": "packet", "stock": 11, "category": "Dairy & Snacks", "expiry": "2027-02-15", "barcode": "8901491101813"},
    {"id": 2, "name": "Sugar", "hindi_name": "चीनी / शक्कर", "price": 50, "cost_price": 43, "unit": "kg", "stock": 25, "category": "Staples", "expiry": "2027-08-01", "barcode": "890100000002"},
    {"id": 3, "name": "Atta", "hindi_name": "आटा", "price": 48, "cost_price": 41, "unit": "kg", "stock": 40, "category": "Staples", "expiry": "2027-03-10", "barcode": "890100000003"},
    {"id": 4, "name": "Cooking Oil", "hindi_name": "तेल", "price": 140, "cost_price": 124, "unit": "litre", "stock": 8, "category": "Oils", "expiry": "2027-01-20", "barcode": "890100000004"},
    {"id": 5, "name": "Toor Dal", "hindi_name": "तूर दाल", "price": 120, "cost_price": 102, "unit": "kg", "stock": 15, "category": "Staples", "expiry": "2026-12-18", "barcode": "890100000005"},
    {"id": 6, "name": "Basmati Rice", "hindi_name": "बासमती चावल", "price": 70, "cost_price": 58, "unit": "kg", "stock": 50, "category": "Staples", "expiry": "2027-11-15", "barcode": "890100000006"},
    {"id": 7, "name": "Tea Leaves", "hindi_name": "चाय पत्ती", "price": 110, "cost_price": 92, "unit": "packet", "stock": 12, "category": "Dairy & Snacks", "expiry": "2027-06-30", "barcode": "890100000007"},
    {"id": 8, "name": "Soaps", "hindi_name": "साबुन", "price": 35, "cost_price": 28, "unit": "piece", "stock": 20, "category": "Personal Care", "expiry": "2028-01-01", "barcode": "890100000008"},
    {"id": 9, "name": "Toothpaste", "hindi_name": "कोलगेट / मंजन", "price": 55, "cost_price": 45, "unit": "piece", "stock": 14, "category": "Personal Care", "expiry": "2027-10-12", "barcode": "890100000009"},
    {"id": 10, "name": "Salt", "hindi_name": "नमक", "price": 25, "cost_price": 19, "unit": "packet", "stock": 30, "category": "Staples", "expiry": "2028-05-01", "barcode": "890100000010"},
    {"id": 11, "name": "Milk", "hindi_name": "दूध", "price": 32, "cost_price": 28, "unit": "packet", "stock": 18, "category": "Dairy & Snacks", "expiry": "2026-12-03", "barcode": "890100000011"},
    {"id": 12, "name": "Bread", "hindi_name": "ब्रेड", "price": 40, "cost_price": 33, "unit": "packet", "stock": 9, "category": "Dairy & Snacks", "expiry": "2026-12-05", "barcode": "890100000012"},
    {"id": 13, "name": "Butter", "hindi_name": "मक्खन", "price": 56, "cost_price": 48, "unit": "packet", "stock": 12, "category": "Dairy & Snacks", "expiry": "2027-02-20", "barcode": "890100000013"},
    {"id": 14, "name": "Parle-G", "hindi_name": "पारले-जी बिस्कुट", "price": 10, "cost_price": 8, "unit": "packet", "stock": 45, "category": "Dairy & Snacks", "expiry": "2027-07-10", "barcode": "8901719110016"},
    {"id": 15, "name": "Maggi", "hindi_name": "मैगी", "price": 14, "cost_price": 11.5, "unit": "packet", "stock": 36, "category": "Dairy & Snacks", "expiry": "2027-05-25", "barcode": "8901058851298"},
    {"id": 16, "name": "Detergent", "hindi_name": "सर्फ / डिटर्जेंट", "price": 65, "cost_price": 54, "unit": "packet", "stock": 16, "category": "Personal Care", "expiry": "2028-03-01", "barcode": "890100000016"},
    {"id": 17, "name": "Shampoo", "hindi_name": "शैम्पू", "price": 120, "cost_price": 98, "unit": "bottle", "stock": 10, "category": "Personal Care", "expiry": "2027-12-15", "barcode": "890100000017"},
    {"id": 18, "name": "Mustard Oil", "hindi_name": "सरसों का तेल", "price": 165, "cost_price": 145, "unit": "litre", "stock": 14, "category": "Oils", "expiry": "2027-09-30", "barcode": "890100000018"},
    {"id": 19, "name": "Moong Dal", "hindi_name": "मूंग दाल", "price": 115, "cost_price": 96, "unit": "kg", "stock": 20, "category": "Staples", "expiry": "2027-04-12", "barcode": "890100000019"},
    {"id": 20, "name": "Besan", "hindi_name": "बेसन", "price": 85, "cost_price": 71, "unit": "kg", "stock": 18, "category": "Staples", "expiry": "2027-01-28", "barcode": "890100000020"},
]


def _get_client():
    try:
        return get_supabase()
    except Exception:
        return None


def _select_by_shop(supabase, table_name: str, shop_id: str | None):
    if shop_id:
        try:
            res = supabase.table(table_name).select("*").eq("shop_id", shop_id).execute()
            return res.data
        except Exception:
            pass
    res = supabase.table(table_name).select("*").execute()
    return res.data


def _insert_with_optional_shop(supabase, table_name: str, row: dict, shop_id: str | None):
    if shop_id:
        try:
            return supabase.table(table_name).insert({**row, "shop_id": shop_id}).execute()
        except Exception:
            pass
    return supabase.table(table_name).insert(row).execute()


@router.get("/products")
async def get_products(shop_id: str | None = None):
    supabase = _get_client()
    if supabase:
        try:
            data = _select_by_shop(supabase, "products", shop_id)
            if data:
                return data
        except Exception:
            pass
    return DEFAULT_PRODUCTS


@router.post("/products")
async def add_product(data: ProductCreate):
    payload = {
        "name": data.name.strip(),
        "hindi_name": (data.hindi_name or "").strip(),
        "price": float(data.price),
        "unit": data.unit,
        "stock": float(data.stock),
    }
    supabase = _get_client()
    if supabase:
        try:
            resp = _insert_with_optional_shop(supabase, "products", payload, data.shop_id)
            if resp.data:
                return resp.data
        except Exception:
            pass
    return [{
        **payload,
        "id": int(time.time() * 1000),
        "cost_price": data.cost_price if data.cost_price is not None else round(data.price * 0.85, 2),
        "category": data.category or "Staples",
        "expiry": data.expiry,
        "barcode": data.barcode,
    }]


@router.put("/products/{product_id}")
async def update_product(product_id: int, data: ProductUpdate):
    updates = {k: v for k, v in data.model_dump().items() if v is not None}
    supabase = _get_client()
    if supabase and updates:
        try:
            resp = supabase.table("products").update(updates).eq("id", product_id).execute()
            if resp.data:
                return resp.data
        except Exception:
            pass
    return [{"id": product_id, **updates}]


@router.get("/customers")
async def get_customers(shop_id: str | None = None):
    supabase = _get_client()
    if supabase:
        try:
            data = _select_by_shop(supabase, "customers", shop_id)
            if data:
                return data
        except Exception:
            pass
    return []


@router.put("/customers/{customer_id}")
async def update_customer(customer_id: int, data: CustomerUpdate):
    updates = {k: v for k, v in data.model_dump().items() if v is not None}
    supabase = _get_client()
    if supabase and updates:
        try:
            resp = supabase.table("customers").update(updates).eq("id", customer_id).execute()
            if resp.data:
                return resp.data
        except Exception:
            pass
    return [{"id": customer_id, **updates}]


@router.get("/ledger")
async def get_ledger(shop_id: str | None = None):
    supabase = _get_client()
    if supabase:
        try:
            data = _select_by_shop(supabase, "ledger", shop_id)
            if data:
                return data
        except Exception:
            pass
    return []


@router.post("/ledger")
async def add_ledger(data: LedgerCreate):
    customer_name = data.customer_name.strip()
    amount = float(data.amount)
    entry_type = data.type
    note = data.note or ("Udhaar added" if entry_type == "credit" else "Payment received")
    created_id = int(time.time() * 1000)

    supabase = _get_client()
    if supabase:
        try:
            ledger_row = {
                "customer_name": customer_name,
                "amount": amount,
                "type": entry_type,
                "note": note,
            }
            led_resp = _insert_with_optional_shop(supabase, "ledger", ledger_row, data.shop_id)
            if led_resp.data:
                created_id = led_resp.data[0].get("id", created_id)

            existing = supabase.table("customers").select("*").ilike("name", customer_name).execute()
            if existing.data:
                cust = existing.data[0]
                curr_bal = float(cust.get("balance") or 0)
                new_bal = curr_bal + amount if entry_type == "credit" else max(0.0, curr_bal - amount)
                supabase.table("customers").update({"balance": new_bal}).eq("id", cust["id"]).execute()
            elif entry_type == "credit":
                cust_row = {
                    "name": customer_name,
                    "phone": data.phone or "N/A",
                    "balance": amount,
                }
                _insert_with_optional_shop(supabase, "customers", cust_row, data.shop_id)
        except Exception:
            pass
    return {"status": "success", "id": created_id, "customer_name": customer_name, "amount": amount, "type": entry_type}


@router.delete("/ledger/{entry_id}")
async def delete_ledger_entry(entry_id: int):
    supabase = _get_client()
    if supabase:
        try:
            existing = supabase.table("ledger").select("*").eq("id", entry_id).execute()
            if existing.data:
                entry = existing.data[0]
                cname = entry.get("customer_name")
                amt = float(entry.get("amount") or 0)
                etype = entry.get("type")
                if cname:
                    cust_res = supabase.table("customers").select("*").ilike("name", cname).execute()
                    if cust_res.data:
                        cust = cust_res.data[0]
                        curr_bal = float(cust.get("balance") or 0)
                        reverted = max(0.0, curr_bal - amt) if etype == "credit" else curr_bal + amt
                        supabase.table("customers").update({"balance": reverted}).eq("id", cust["id"]).execute()
            supabase.table("ledger").delete().eq("id", entry_id).execute()
        except Exception:
            pass
    return {"status": "deleted", "id": entry_id}


@router.get("/bills")
async def get_bills(shop_id: str | None = None):
    supabase = _get_client()
    if supabase:
        try:
            data = _select_by_shop(supabase, "bills", shop_id)
            if data:
                return data
        except Exception:
            pass
    return []


@router.post("/bills")
async def create_bill(data: BillCreate):
    items_list = [it.model_dump() for it in data.items]
    bill_row = {
        "customer_name": data.customer_name or "Cash Customer",
        "items": json.dumps(items_list),
        "total": float(data.total),
    }
    created_id = int(time.time() * 1000)

    supabase = _get_client()
    if supabase:
        try:
            resp = _insert_with_optional_shop(supabase, "bills", bill_row, data.shop_id)
            for item in items_list:
                item_name = item.get("name")
                qty = float(item.get("qty") or 0)
                if not item_name or qty <= 0:
                    continue
                try:
                    prod_res = supabase.table("products").select("*").ilike("name", item_name).execute()
                    if prod_res.data:
                        prod = prod_res.data[0]
                        curr_stock = float(prod.get("stock") or 0)
                        new_stock = max(0.0, round(curr_stock - qty, 3))
                        supabase.table("products").update({"stock": new_stock}).eq("id", prod["id"]).execute()
                except Exception:
                    pass
            if resp.data:
                return resp.data
        except Exception:
            pass
    return [{
        "id": created_id,
        "customer_name": bill_row["customer_name"],
        "items": items_list,
        "subtotal": data.subtotal,
        "discount": data.discount,
        "gst_rate": data.gst_rate,
        "gst_amount": data.gst_amount,
        "total": bill_row["total"],
    }]


@router.delete("/bills/{bill_id}")
async def delete_bill(bill_id: int):
    supabase = _get_client()
    if supabase:
        try:
            existing = supabase.table("bills").select("*").eq("id", bill_id).execute()
            if existing.data:
                raw_items = existing.data[0].get("items")
                items = json.loads(raw_items) if isinstance(raw_items, str) else (raw_items or [])
                for item in items:
                    item_name = item.get("name")
                    qty = float(item.get("qty") or 0)
                    if not item_name or qty <= 0:
                        continue
                    prod_res = supabase.table("products").select("*").ilike("name", item_name).execute()
                    if prod_res.data:
                        prod = prod_res.data[0]
                        new_stock = round(float(prod.get("stock") or 0) + qty, 3)
                        supabase.table("products").update({"stock": new_stock}).eq("id", prod["id"]).execute()
            supabase.table("bills").delete().eq("id", bill_id).execute()
        except Exception:
            pass
    return {"status": "deleted", "id": bill_id}


@router.get("/orders")
async def get_orders(shop_id: str | None = None):
    supabase = _get_client()
    if supabase:
        try:
            data = _select_by_shop(supabase, "orders", shop_id)
            if data:
                return data
        except Exception:
            pass
    return []


@router.post("/orders")
async def create_order(data: OrderCreate):
    items_list = [it.model_dump() for it in data.items]
    order_row = {
        "customer_name": data.customer_name.strip(),
        "items": json.dumps(items_list),
        "total": float(data.total),
        "status": data.status or "Pending",
    }
    supabase = _get_client()
    if supabase:
        try:
            resp = _insert_with_optional_shop(supabase, "orders", order_row, data.shop_id)
            if resp.data:
                return resp.data
        except Exception:
            pass
    return [{
        "id": int(time.time() * 1000),
        "customer_name": order_row["customer_name"],
        "phone": data.phone,
        "items": items_list,
        "total": order_row["total"],
        "status": order_row["status"],
    }]


@router.put("/orders/{order_id}")
async def update_order(order_id: int, data: OrderUpdate):
    supabase = _get_client()
    if supabase:
        try:
            response = supabase.table("orders").update({"status": data.status}).eq("id", order_id).execute()
            if response.data:
                return response.data
        except Exception:
            pass
    return [{"id": order_id, "status": data.status}]
