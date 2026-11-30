from fastapi import APIRouter

router = APIRouter()

@router.get("/products")
async def get_products():
    return []

@router.get("/customers")
async def get_customers():
    return []

@router.get("/ledger")
async def get_ledger():
    return []

@router.post("/ledger")
async def add_ledger():
    return {"status": "ok"}

@router.get("/bills")
async def get_bills():
    return []

@router.post("/bills")
async def create_bill():
    return {"id": "B123"}

@router.get("/orders")
async def get_orders():
    return []
