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

@router.get("/products")
async def get_products():
    supabase = _get_client()
    if supabase:
        try:
            response = supabase.table("products").select("*").execute()
            if response.data:
                return response.data
        except Exception:
            pass
    return DEFAULT_PRODUCTS

@router.post("/products")
async def add_product(name: str, hindi_name: str, price: float, unit: str, stock: float):
    supabase = _get_client()
    if not supabase:
        return {"status": "offline_mock"}
    response = supabase.table("products").insert({
        "name": name,
        "hindi_name": hindi_name,
        "price": price,
        "unit": unit,
        "stock": stock
    }).execute()
    return response.data

@router.get("/customers")
async def get_customers():
    supabase = _get_client()
    if supabase:
        try:
            response = supabase.table("customers").select("*").execute()
            if response.data:
                return response.data
        except Exception:
            pass
    return []

@router.get("/ledger")
async def get_ledger():
    supabase = _get_client()
    if supabase:
        try:
            response = supabase.table("ledger").select("*").execute()
            if response.data:
                return response.data
        except Exception:
            pass
    return []

@router.post("/ledger")
async def add_ledger(data: dict):
    supabase = _get_client()
    if supabase:
        try:
            supabase.table("ledger").insert({
                "customer_name": data.get("customer_name"),
                "amount": data.get("amount"),
                "type": data.get("type"),
                "note": data.get("note")
            }).execute()
        except Exception:
            pass
    return {"status": "success"}

@router.get("/bills")
async def get_bills():
    supabase = _get_client()
    if supabase:
        try:
            response = supabase.table("bills").select("*").execute()
            if response.data:
                return response.data
        except Exception:
            pass
    return []

@router.post("/bills")
async def create_bill(data: dict):
    supabase = _get_client()
    if supabase:
        try:
            response = supabase.table("bills").insert({
                "customer_name": data.get("customer_name"),
                "items": json.dumps(data.get("items")),
                "total": data.get("total")
            }).execute()
            if response.data:
                return response.data
        except Exception:
            pass
    return [{"customer_name": data.get("customer_name"), "items": data.get("items"), "total": data.get("total")}]

@router.get("/orders")
async def get_orders():
    supabase = _get_client()
    if supabase:
        try:
            response = supabase.table("orders").select("*").execute()
            if response.data:
                return response.data
        except Exception:
            pass
    return []

@router.put("/orders/{order_id}")
async def update_order(order_id: int, data: dict):
    supabase = _get_client()
    if supabase:
        try:
            response = supabase.table("orders").update({"status": data.get("status")}).eq("id", order_id).execute()
            return response.data
        except Exception:
            pass
    return {"id": order_id, "status": data.get("status")}
