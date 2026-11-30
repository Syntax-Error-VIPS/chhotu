from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.db.session import get_db, engine, Base
from app.models.product import Product
from app.models.customer import Customer
from app.models.ledger import Ledger
from app.models.bill import Bill
from app.models.order import Order

# Create database tables
Base.metadata.create_all(bind=engine)

router = APIRouter()

@router.on_event("startup")
def seed_database():
    """Initial check: If database is empty, add one default product to get started."""
    db = next(get_db())
    try:
        if db.query(Product).count() == 0:
            # Adding one default item to ensure the UI has something to show
            p = Product(
                name="Kurkure",
                hindi_name="कुरकुरे",
                aliases="kurkure,namkeen",
                price=20.0,
                unit="packet",
                stock=50.0,
                alert_threshold=10.0
            )
            db.add(p)
            db.commit()
    except Exception as e:
        print("Database startup error:", e)
    finally:
        db.close()

@router.get("/products")
def get_products(db: Session = Depends(get_db)):
    return db.query(Product).all()

@router.post("/products")
def add_product(name: str, hindi_name: str, price: float, unit: str, stock: float, db: Session = Depends(get_db)):
    new_product = Product(name=name, hindi_name=hindi_name, price=price, unit=unit, stock=stock)
    db.add(new_product)
    db.commit()
    return {"status": "success", "id": new_product.id}

@router.get("/customers")
def get_customers(db: Session = Depends(get_db)):
    return db.query(Customer).all()

@router.get("/ledger")
def get_ledger(db: Session = Depends(get_db)):
    return db.query(Ledger).all()

@router.post("/ledger")
def add_ledger(data: dict, db: Session = Depends(get_db)):
    customer_name = data.get("customer_name")
    amount = float(data.get("amount", 0))
    l_type = data.get("type", "credit")
    note = data.get("note", "")

    ledger_entry = Ledger(customer_name=customer_name, amount=amount, type=l_type, note=note)
    db.add(ledger_entry)

    cust = db.query(Customer).filter(Customer.name == customer_name).first()
    if cust:
        if l_type == 'credit':
            cust.balance += amount
        else:
            cust.balance -= amount
    else:
        new_c = Customer(name=customer_name, phone="9000000000", balance=amount if l_type == 'credit' else -amount)
        db.add(new_c)

    db.commit()
    return {"status": "success", "id": ledger_entry.id}

@router.get("/bills")
def get_bills(db: Session = Depends(get_db)):
    bills = db.query(Bill).all()
    res = []
    for b in bills:
        import json
        res.append({
            "id": b.id,
            "customer_name": b.customer_name,
            "items": json.loads(b.items) if b.items else [],
            "total": b.total,
            "date": str(b.date)
        })
    return res

@router.post("/bills")
def create_bill(data: dict, db: Session = Depends(get_db)):
    import json
    customer_name = data.get("customer_name", "Cash Customer")
    items = data.get("items", [])
    total = float(data.get("total", 0))

    for it in items:
        prod = db.query(Product).filter(Product.name.ilike(f"%{it['name']}%")).first()
        if prod:
            prod.stock = max(0.0, prod.stock - float(it.get("qty", 1)))

    bill = Bill(customer_name=customer_name, items=json.dumps(items), total=total)
    db.add(bill)
    db.commit()
    return {"status": "success", "id": bill.id}

@router.get("/orders")
def get_orders(db: Session = Depends(get_db)):
    return db.query(Order).all()

@router.put("/orders/{order_id}")
def update_order(order_id: int, data: dict, db: Session = Depends(get_db)):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    order.status = data.get("status", order.status)
    db.commit()
    return {"status": "success"}

@router.post("/reset-demo")
def reset_demo(db: Session = Depends(get_db)):
    db.query(Product).delete()
    db.query(Customer).delete()
    db.query(Bill).delete()
    db.query(Ledger).delete()
    db.query(Order).delete()
    db.commit()
    # Re-add just one sample product for the UI to be happy
    seed_database()
    return {"status": "reset_success"}
