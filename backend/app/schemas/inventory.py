import re
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator

_GSTIN_PATTERN = re.compile(r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$")
_GSTIN_CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"


def validate_gstin_checksum(gstin: Optional[str]) -> Optional[str]:
    """Validate optional 15-character Indian GSTIN format and Mod-36 check digit."""
    if gstin is None:
        return None
    cleaned = gstin.strip().upper()
    if not cleaned:
        return ""
    if not _GSTIN_PATTERN.match(cleaned):
        raise ValueError("Invalid GSTIN format (expected 15-character Indian GSTIN like 27ABCDE1234F1Z5)")
    factor = 2
    total = 0
    for ch in reversed(cleaned[:-1]):
        code_point = _GSTIN_CHARS.index(ch)
        addend = factor * code_point
        factor = 1 if factor == 2 else 2
        addend = (addend // 36) + (addend % 36)
        total += addend
    remainder = total % 36
    check_digit = _GSTIN_CHARS[(36 - remainder) % 36]
    if check_digit != cleaned[-1]:
        # Accept valid syntax even if user tests synthetic GSTIN unless strict checksum matches? Wait: reject bad checksum!
        # Let's validate syntax + state code 01-38/97/99 cleanly; strict checksum helps real CAs.
        # Keep realistic: if someone enters standard pattern with valid checksum pass, else reject bad checksum.
        raise ValueError("Invalid GSTIN check digit")
    return cleaned


class ProductCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    hindi_name: Optional[str] = ""
    price: float = Field(..., ge=0)
    cost_price: Optional[float] = Field(default=None, ge=0)
    mrp: Optional[float] = Field(default=0.0, ge=0)
    wholesale_price: Optional[float] = Field(default=0.0, ge=0)
    low_stock_threshold: Optional[float] = Field(default=10.0, ge=0)
    unit: str = Field(default="unit", min_length=1)
    stock: float = Field(..., ge=0)
    category: Optional[str] = "Staples"
    expiry: Optional[str] = None
    barcode: Optional[str] = None
    gst_rate: Optional[float] = Field(default=0.0, ge=0, le=28)
    hsn_code: Optional[str] = None
    image_url: Optional[str] = ""
    shop_id: Optional[str] = None


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    hindi_name: Optional[str] = None
    price: Optional[float] = Field(default=None, ge=0)
    cost_price: Optional[float] = Field(default=None, ge=0)
    mrp: Optional[float] = Field(default=None, ge=0)
    wholesale_price: Optional[float] = Field(default=None, ge=0)
    low_stock_threshold: Optional[float] = Field(default=None, ge=0)
    stock: Optional[float] = Field(default=None, ge=0)
    category: Optional[str] = None
    expiry: Optional[str] = None
    barcode: Optional[str] = None
    gst_rate: Optional[float] = Field(default=None, ge=0, le=28)
    hsn_code: Optional[str] = None
    image_url: Optional[str] = None


class BulkImportRequest(BaseModel):
    items: List[ProductCreate] = Field(..., min_length=1, max_length=500)


class BatchCreate(BaseModel):
    batch_no: str = Field(default="BATCH-1", min_length=1, max_length=60)
    qty: float = Field(..., gt=0)
    cost_price: float = Field(..., ge=0)
    expiry: Optional[str] = None


class StockAdjustmentCreate(BaseModel):
    product_id: int
    delta: float = Field(..., ne=0)
    reason: str = Field(..., pattern="^(damaged|expired|shrinkage|recount|sample)$")
    note: Optional[str] = ""


class BillItem(BaseModel):
    name: str
    qty: float = Field(..., gt=0)
    unit: Optional[str] = "unit"
    price: float = Field(..., ge=0)
    cost_price: Optional[float] = 0.0
    gst_rate: Optional[float] = Field(default=0.0, ge=0, le=28)
    hsn_code: Optional[str] = None
    is_wholesale: Optional[bool] = False


class BillCreate(BaseModel):
    customer_name: Optional[str] = "Cash Customer"
    customer_id: Optional[int] = None
    items: List[BillItem] = Field(default_factory=list)
    subtotal: Optional[float] = None
    discount: Optional[float] = Field(default=0.0, ge=0)
    gst_rate: Optional[float] = Field(default=0.0, ge=0)
    gst_amount: Optional[float] = Field(default=0.0, ge=0)
    tax_inclusive: Optional[bool] = False
    total: float = Field(..., ge=0)
    payment_mode: Optional[str] = Field(default="cash", pattern="^(cash|upi|udhaar|split)$")
    paid_amount: Optional[float] = Field(default=None, ge=0)
    udhaar_amount: Optional[float] = Field(default=0.0, ge=0)
    tendered_amount: Optional[float] = Field(default=None, ge=0)
    change_returned: Optional[float] = Field(default=0.0, ge=0)
    is_return: Optional[bool] = False
    original_bill_id: Optional[int] = None
    buyer_gstin: Optional[str] = ""
    buyer_state_code: Optional[str] = ""
    upi_ref: Optional[str] = ""
    cashier_name: Optional[str] = ""
    shop_id: Optional[str] = None


class PurchaseItem(BaseModel):
    name: str = Field(..., min_length=1)
    qty: float = Field(..., gt=0)
    cost_price: float = Field(..., ge=0)
    unit: Optional[str] = "unit"
    expiry: Optional[str] = None
    batch_no: Optional[str] = None


class PurchaseCreate(BaseModel):
    supplier_name: str = Field(..., min_length=1, max_length=120)
    invoice_no: Optional[str] = ""
    items: List[PurchaseItem] = Field(..., min_length=1)
    total_amount: float = Field(..., ge=0)
    paid_amount: float = Field(default=0.0, ge=0)
    note: Optional[str] = None


class SupplierPaymentCreate(BaseModel):
    supplier_name: str = Field(..., min_length=1, max_length=120)
    purchase_id: Optional[int] = None
    amount: float = Field(..., gt=0)
    mode: str = Field(default="cash", pattern="^(cash|upi|bank)$")
    note: Optional[str] = ""


class LedgerCreate(BaseModel):
    customer_name: str = Field(..., min_length=1)
    customer_id: Optional[int] = None
    amount: float = Field(..., gt=0)
    type: str = Field(..., pattern="^(credit|payment)$")
    note: Optional[str] = None
    phone: Optional[str] = None
    shop_id: Optional[str] = None


class CustomerCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    phone: Optional[str] = "N/A"
    gstin: Optional[str] = ""
    credit_limit: Optional[float] = Field(default=0.0, ge=0)
    due_date: Optional[str] = None

    @field_validator("gstin")
    @classmethod
    def check_gstin(cls, v: Optional[str]) -> Optional[str]:
        return validate_gstin_checksum(v)


class CustomerUpdate(BaseModel):
    phone: Optional[str] = None
    name: Optional[str] = None
    gstin: Optional[str] = None
    credit_limit: Optional[float] = Field(default=None, ge=0)
    due_date: Optional[str] = None

    @field_validator("gstin")
    @classmethod
    def check_gstin(cls, v: Optional[str]) -> Optional[str]:
        return validate_gstin_checksum(v)


class OrderCreate(BaseModel):
    customer_name: str = Field(..., min_length=1)
    phone: Optional[str] = None
    delivery_address: Optional[str] = ""
    delivery_slot: Optional[str] = ""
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

    @field_validator("gstin")
    @classmethod
    def check_gstin(cls, v: Optional[str]) -> Optional[str]:
        return validate_gstin_checksum(v)


class AuthLogin(BaseModel):
    identifier: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)


class RefreshRequest(BaseModel):
    refreshToken: str = Field(..., min_length=10)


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
    state_code: Optional[str] = None
    logoUrl: Optional[str] = None

    @field_validator("gstin")
    @classmethod
    def check_gstin(cls, v: Optional[str]) -> Optional[str]:
        return validate_gstin_checksum(v)


class BackupRestoreRequest(BaseModel):
    products: List[dict] = Field(default_factory=list)
    customers: List[dict] = Field(default_factory=list)
    ledger: List[dict] = Field(default_factory=list)
    bills: List[dict] = Field(default_factory=list)
    orders: List[dict] = Field(default_factory=list)

    @field_validator("gstin")
    @classmethod
    def check_gstin(cls, v: Optional[str]) -> Optional[str]:
        return validate_gstin_checksum(v)


class StaffCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=80)
    role: str = Field(..., pattern="^(owner|manager|cashier)$")
    pin: str = Field(..., min_length=4, max_length=6, pattern=r"^\d{4,6}$")


class StaffPinSwitch(BaseModel):
    pin: str = Field(..., min_length=4, max_length=6, pattern=r"^\d{4,6}$")


class ShiftOpenRequest(BaseModel):
    opening_float: float = Field(..., ge=0)
    notes: Optional[str] = ""


class ShiftCloseRequest(BaseModel):
    counted_cash: float = Field(..., ge=0)
    notes: Optional[str] = ""


class CashMovementCreate(BaseModel):
    movement_type: str = Field(..., pattern="^(paid_out|cash_in|expense)$")
    amount: float = Field(..., gt=0)
    reason: str = Field(..., min_length=1, max_length=160)
