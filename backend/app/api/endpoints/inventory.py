from fastapi import APIRouter, Depends, HTTPException
from app.db.supabase_client import get_supabase
import json

router = APIRouter()
supabase = get_supabase()

@router.get("/products")
async def get_products():
    response = supabase.table("products").select("*").execute()
    return response.data

@router.post("/products")
async def add_product(name: str, hindi_name: str, price: float, unit: str, stock: float):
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
    response = supabase.table("customers").select("*").execute()
    return response.data

@router.get("/ledger")
async def get_ledger():
    response = supabase.table("ledger").select("*").execute()
    return response.data

@router.post("/ledger")
async def add_ledger(data: dict):
    # Insert ledger entry
    ledger_response = supabase.table("ledger").insert({
        "customer_name": data.get("customer_name"),
        "amount": data.get("amount"),
        "type": data.get("type"),
        "note": data.get("note")
    }).execute()

    # Simple balance update logic (could also be a DB trigger in Supabase)
    return {"status": "success"}

@router.get("/bills")
async def get_bills():
    response = supabase.table("bills").select("*").execute()
    return response.data

@router.post("/bills")
async def create_bill(data: dict):
    response = supabase.table("bills").insert({
        "customer_name": data.get("customer_name"),
        "items": json.dumps(data.get("items")),
        "total": data.get("total")
    }).execute()
    return response.data

@router.get("/orders")
async def get_orders():
    response = supabase.table("orders").select("*").execute()
    return response.data

@router.put("/orders/{order_id}")
async def update_order(order_id: int, data: dict):
    response = supabase.table("orders").update({"status": data.get("status")}).eq("id", order_id).execute()
    return response.data
