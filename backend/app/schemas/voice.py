from pydantic import BaseModel, Field
from typing import List, Optional

class VoiceParseRequest(BaseModel):
    raw_text: str = Field(..., alias="rawText")
    language: Optional[str] = "hi-IN"

class ItemModel(BaseModel):
    name: str
    qty: float
    unit: str
    price: float

class ParseResponse(BaseModel):
    cleaned_text: str = Field(..., alias="cleanedText")
    intent: str
    confidence: float
    customer_name: str = Field(..., alias="customerName")
    items: List[ItemModel]
    total_amount: float = Field(..., alias="totalAmount")
    speak_response: str = Field(..., alias="speakResponse")
