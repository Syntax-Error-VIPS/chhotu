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
    gst_rate: Optional[float] = Field(default=0.0, ge=0, le=28)
    hsn_code: Optional[str] = None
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
    gst_rate: Optional[float] = Field(default=None, ge=0, le=28)
    hsn_code: Optional[str] = None


class BulkImportRequest(BaseModel):
    items: List[ProductCreate] = Field(..., min_length=1, max_length=500)


class BillItem(BaseModel):
    name: str
    qty: float = Field(..., gt=0)
    unit: Optional[str] = "unit"
    price: float = Field(..., ge=0)
    cost_price: Optional[float] = 0.0
    gst_rate: Optional[float] = Field(default=0.0, ge=0, le=28)
    hsn_code: Optional[str] = None


class BillCreate(BaseModel):
    customer_name: Optional[str] = "Cash Customer"
    customer_id: Optional[int] = None
    items: List[BillItem] = Field(default_factory=list)
    subtotal: Optional[float] = None
    discount: Optional[float] = Field(default=0.0, ge=0)
    gst_rate: Optional[float] = Field(default=0.0, ge=0)
    gst_amount: Optional[float] = Field(default=0.0, ge=0)
    total: float = Field(..., ge=0)
    payment_mode: Optional[str] = Field(default="cash", pattern="^(cash|upi|udhaar|split)$")
    paid_amount: Optional[float] = Field(default=None, ge=0)
    udhaar_amount: Optional[float] = Field(default=0.0, ge=0)
    is_return: Optional[bool] = False
    shop_id: Optional[str] = None


class PurchaseItem(BaseModel):
    name: str = Field(..., min_length=1)
    qty: float = Field(..., gt=0)
    cost_price: float = Field(..., ge=0)
    unit: Optional[str] = "unit"


class PurchaseCreate(BaseModel):
    supplier_name: str = Field(..., min_length=1, max_length=120)
    invoice_no: Optional[str] = ""
    items: List[PurchaseItem] = Field(..., min_length=1)
    total_amount: float = Field(..., ge=0)
    paid_amount: float = Field(default=0.0, ge=0)
    note: Optional[str] = None


class LedgerCreate(BaseModel):
    customer_name: str = Field(..., min_length=1)
    customer_id: Optional[int] = None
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


class OtpRequest(BaseModel):
    identifier: str = Field(..., min_length=3)


class PasswordReset(BaseModel):
    identifier: str = Field(..., min_length=3)
    otp: str = Field(..., min_length=4, max_length=10)
    new_password: str = Field(..., min_length=4)


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    shopName: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    gstin: Optional[str] = None
    upiId: Optional[str] = None
    address: Optional[str] = None
