from fastapi import APIRouter
from app.db.supabase_client import get_supabase
import json

router = APIRouter()

DEFAULT_PRODUCTS = [
    {"id": 1, "name": "Kurkure", "hindi_name": "कुरकुरे", "price": 20, "unit": "packet", "stock": 11},
    {"id": 2, "name": "Sugar", "hindi_name": "चीनी / शक्कर", "price": 50, "unit": "kg", "stock": 25},
    {"id": 3, "name": "Atta", "hindi_name": "आटा", "price": 48, "unit": "kg", "stock": 40},
    {"id": 4, "name": "Cooking Oil", "hindi_name": "तेल", "price": 140, "unit": "litre", "stock": 8},
    {"id": 5, "name": "Toor Dal", "hindi_name": "तूर दाल", "price": 120, "unit": "kg", "stock": 15},
    {"id": 6, "name": "Basmati Rice", "hindi_name": "बासमती चावल", "price": 70, "unit": "kg", "stock": 50},
    {"id": 7, "name": "Tea Leaves", "hindi_name": "चाय पत्ती", "price": 110, "unit": "packet", "stock": 12},
    {"id": 8, "name": "Soaps", "hindi_name": "साबुन", "price": 35, "unit": "piece", "stock": 20},
    {"id": 9, "name": "Toothpaste", "hindi_name": "कोलगेट / मंजन", "price": 55, "unit": "piece", "stock": 14},
    {"id": 10, "name": "Salt", "hindi_name": "नमक", "price": 25, "unit": "packet", "stock": 30},
    {"id": 11, "name": "Milk", "hindi_name": "दूध", "price": 32, "unit": "packet", "stock": 18},
    {"id": 12, "name": "Bread", "hindi_name": "ब्रेड", "price": 40, "unit": "packet", "stock": 9},
    {"id": 13, "name": "Butter", "hindi_name": "मक्खन", "price": 56, "unit": "packet", "stock": 12},
    {"id": 14, "name": "Parle-G", "hindi_name": "पारले-जी बिस्कुट", "price": 10, "unit": "packet", "stock": 45},
    {"id": 15, "name": "Maggi", "hindi_name": "मैगी", "price": 14, "unit": "packet", "stock": 36},
    {"id": 16, "name": "Detergent", "hindi_name": "सर्फ / डिटर्जेंट", "price": 65, "unit": "packet", "stock": 16},
    {"id": 17, "name": "Shampoo", "hindi_name": "शैम्पू", "price": 120, "unit": "bottle", "stock": 10},
    {"id": 18, "name": "Mustard Oil", "hindi_name": "सरसों का तेल", "price": 165, "unit": "litre", "stock": 14},
    {"id": 19, "name": "Moong Dal", "hindi_name": "मूंग दाल", "price": 115, "unit": "kg", "stock": 20},
    {"id": 20, "name": "Besan", "hindi_name": "बेसन", "price": 85, "unit": "kg", "stock": 18},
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
async def add_product(data: dict):
    payload = {
        "name": data.get("name"),
        "hindi_name": data.get("hindi_name", ""),
        "price": float(data.get("price") or 0),
        "unit": data.get("unit") or "unit",
        "stock": float(data.get("stock") or 0),
    }
    supabase = _get_client()
    if supabase:
        try:
            if data.get("shop_id"):
                try:
                    resp = supabase.table("products").insert({**payload, "shop_id": data["shop_id"]}).execute()
                    if resp.data:
                        return resp.data
                except Exception:
                    pass
            resp = supabase.table("products").insert(payload).execute()
            if resp.data:
                return resp.data
        except Exception:
            pass
    return [{**payload, "id": data.get("id") or 999}]


@router.put("/products/{product_id}")
async def update_product(product_id: int, data: dict):
    updates = {}
    if "stock" in data and data["stock"] is not None:
        updates["stock"] = float(data["stock"])
    if "price" in data and data["price"] is not None:
        updates["price"] = float(data["price"])
    if "name" in data and data["name"]:
        updates["name"] = data["name"]
    if "hindi_name" in data:
        updates["hindi_name"] = data["hindi_name"]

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
async def add_ledger(data: dict):
    customer_name = (data.get("customer_name") or "Walk-in Customer").strip()
    amount = float(data.get("amount") or 0)
    entry_type = data.get("type") or "credit"
    note = data.get("note") or ("Udhaar added" if entry_type == "credit" else "Payment received")
    shop_id = data.get("shop_id")

    supabase = _get_client()
    if supabase:
        try:
            ledger_row = {
                "customer_name": customer_name,
                "amount": amount,
                "type": entry_type,
                "note": note,
            }
            if shop_id:
                try:
                    supabase.table("ledger").insert({**ledger_row, "shop_id": shop_id}).execute()
                except Exception:
                    supabase.table("ledger").insert(ledger_row).execute()
            else:
                supabase.table("ledger").insert(ledger_row).execute()

            query = supabase.table("customers").select("*").ilike("name", customer_name)
            existing = query.execute()
            if existing.data:
                cust = existing.data[0]
                curr_bal = float(cust.get("balance") or 0)
                new_bal = curr_bal + amount if entry_type == "credit" else max(0.0, curr_bal - amount)
                supabase.table("customers").update({"balance": new_bal}).eq("id", cust["id"]).execute()
            elif entry_type == "credit":
                cust_row = {
                    "name": customer_name,
                    "phone": data.get("phone") or "N/A",
                    "balance": amount,
                }
                if shop_id:
                    try:
                        supabase.table("customers").insert({**cust_row, "shop_id": shop_id}).execute()
                    except Exception:
                        supabase.table("customers").insert(cust_row).execute()
                else:
                    supabase.table("customers").insert(cust_row).execute()
        except Exception:
            pass
    return {"status": "success", "customer_name": customer_name, "amount": amount, "type": entry_type}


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
async def create_bill(data: dict):
    items = data.get("items") or []
    bill_row = {
        "customer_name": data.get("customer_name") or "Cash Customer",
        "items": json.dumps(items),
        "total": float(data.get("total") or 0),
    }
    shop_id = data.get("shop_id")
    supabase = _get_client()
    if supabase:
        try:
            inserted = None
            if shop_id:
                try:
                    resp = supabase.table("bills").insert({**bill_row, "shop_id": shop_id}).execute()
                    inserted = resp.data
                except Exception:
                    pass
            if not inserted:
                resp = supabase.table("bills").insert(bill_row).execute()
                inserted = resp.data

            # Deduct ordered quantities from products stock in Supabase
            for item in items:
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

            if inserted:
                return inserted
        except Exception:
            pass
    return [{"customer_name": bill_row["customer_name"], "items": items, "total": bill_row["total"]}]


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


@router.put("/orders/{order_id}")
async def update_order(order_id: int, data: dict):
    supabase = _get_client()
    if supabase:
        try:
            response = supabase.table("orders").update({"status": data.get("status")}).eq("id", order_id).execute()
            if response.data:
                return response.data
        except Exception:
            pass
    return [{"id": order_id, "status": data.get("status")}]
