from pydantic import BaseModel, ConfigDict, Field
from typing import Any, List, Optional


class VoiceParseRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    raw_text: str = Field(..., alias="rawText")
    language: Optional[str] = "hi-IN"
    catalog: Optional[List[dict[str, Any]]] = None
    shop_id: Optional[str] = Field(default=None, alias="shopId")


class ItemModel(BaseModel):
    name: str
    qty: float
    unit: str
    price: float


class ParseResponse(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    cleaned_text: str = Field(..., alias="cleanedText")
    intent: str
    confidence: float
    customer_name: str = Field(..., alias="customerName")
    customer_phone: Optional[str] = Field(default="", alias="customerPhone")
    items: List[ItemModel] = Field(default_factory=list)
    unavailable_items: List[str] = Field(default_factory=list, alias="unavailableItems")
    total_amount: float = Field(..., alias="totalAmount")
    speak_response: str = Field(..., alias="speakResponse")
