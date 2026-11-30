from pydantic import BaseModel, Field
from typing import List, Optional


class ProductCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    hindi_name: Optional[str] = ""
    price: float = Field(..., ge=0)
    cost_price: Optional[float] = Field(default=None, ge=0)
    unit: str = Field(default="unit", min_length=1)
    stock: float = Field(..., ge=0)
    category: Optional[str] = "Staples"
    expiry: Optional[str] = None
    barcode: Optional[str] = None
    shop_id: Optional[str] = None


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    hindi_name: Optional[str] = None
    price: Optional[float] = Field(default=None, ge=0)
    cost_price: Optional[float] = Field(default=None, ge=0)
    stock: Optional[float] = Field(default=None, ge=0)
    category: Optional[str] = None
    expiry: Optional[str] = None
    barcode: Optional[str] = None


class BillItem(BaseModel):
    name: str
    qty: float = Field(..., gt=0)
    unit: Optional[str] = "unit"
    price: float = Field(..., ge=0)
    cost_price: Optional[float] = 0.0


class BillCreate(BaseModel):
    customer_name: Optional[str] = "Cash Customer"
    items: List[BillItem] = Field(default_factory=list)
    subtotal: Optional[float] = None
    discount: Optional[float] = Field(default=0.0, ge=0)
    gst_rate: Optional[float] = Field(default=0.0, ge=0)
    gst_amount: Optional[float] = Field(default=0.0, ge=0)
    total: float = Field(..., ge=0)
    shop_id: Optional[str] = None


class LedgerCreate(BaseModel):
    customer_name: str = Field(..., min_length=1)
    amount: float = Field(..., gt=0)
    type: str = Field(..., pattern="^(credit|payment)$")
    note: Optional[str] = None
    phone: Optional[str] = None
    shop_id: Optional[str] = None


class CustomerUpdate(BaseModel):
    phone: Optional[str] = None
    name: Optional[str] = None


class OrderCreate(BaseModel):
    customer_name: str = Field(..., min_length=1)
    phone: Optional[str] = None
    items: List[BillItem] = Field(..., min_length=1)
    total: float = Field(..., ge=0)
    status: Optional[str] = "Pending"
    shop_id: Optional[str] = None


class OrderUpdate(BaseModel):
    status: str = Field(..., pattern="^(Pending|Completed|Cancelled)$")


class AuthRegister(BaseModel):
    name: str = Field(..., min_length=1)
    shopName: str = Field(..., min_length=1)
    email: str = Field(..., min_length=3)
    phone: str = Field(..., min_length=6)
    password: str = Field(..., min_length=4)
    gstin: Optional[str] = ""
    upiId: Optional[str] = ""
    address: Optional[str] = ""


class AuthLogin(BaseModel):
    identifier: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    shopName: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    gstin: Optional[str] = None
    upiId: Optional[str] = None
    address: Optional[str] = None
