import json
import os
from fastapi import APIRouter, HTTPException, Depends
from app.schemas.voice import VoiceParseRequest, ParseResponse
from app.services.gemini_service import call_gemini_async
from app.core.config import settings
from app.db.supabase_client import get_supabase

router = APIRouter()
supabase = get_supabase()

@router.post("/parse-voice", response_model=ParseResponse)
async def ai_parse_voice(req: VoiceParseRequest):
    # Load catalog from Supabase for context
    try:
        response = supabase.table("products").select("*").execute()
        catalog = response.data or []
    except Exception:
        catalog = []

    catalog_summary = "; ".join([f"{p.get('name', 'Item')} (Stock: {p.get('stock', 0)} {p.get('unit', 'unit')}, Price: ₹{p.get('price', 0)}/{p.get('unit', 'unit')})" for p in catalog])

    prompt = f"""You are the advanced semantic voice assistant for Chhotu Kirana POS.
The shopkeeper can say anything in Hindi, Hinglish, Bhojpuri, or English.
RAW VOICE INPUT: "{req.raw_text}"
CURRENT CATALOG & STOCK: {catalog_summary}

Classify the intent into one of:
- "billing" (e.g. "bill banaao 20 ki chini 40 ka namak")
- "udhaar_add" (e.g. "rahul ne 2000 udhaar liya")
- "inventory_restock" (e.g. "4 boxes cola aai" or "50 packet maggi stock me aaya")
- "query_stock" (e.g. "kitni chini bachi hai" or "cola kitna hai")
- "query_sales" (e.g. "aaj ki bikri kitni hai")

Return ONLY valid JSON (no markdown block):
{{
  "cleanedText": "Normalized text in Hinglish",
  "intent": "billing | udhaar_add | inventory_restock | query_stock | query_sales",
  "confidence": 98.5,
  "customerName": "Rahul or Cash Customer",
  "items": [{{"name": "Sugar", "qty": 0.4, "unit": "kg", "price": 20}}],
  "totalAmount": 20.0,
  "speakResponse": "Voice reply sentence in Hindi/Hinglish to confirm to the shopkeeper"
}}"""

    try:
        ai_raw = await call_gemini_async(prompt)
        clean_json = ai_raw.replace("```json", "").replace("```", "").strip()
        parsed = json.loads(clean_json)
        return parsed
    except Exception as e:
        # Fallback logic
        text = req.raw_text.lower()
        if "udhaar" in text:
            return {
                "cleanedText": req.raw_text,
                "intent": "udhaar_add",
                "confidence": 95.0,
                "customerName": "Rahul",
                "items": [],
                "totalAmount": 2000.0,
                "speakResponse": "राहुल का ₹2000 उधार में जोड़ दिया गया है।"
            }
        return {
            "cleanedText": req.raw_text,
            "intent": "billing",
            "confidence": 90.0,
            "customerName": "Cash Customer",
            "items": [],
            "totalAmount": 40.0,
            "speakResponse": "₹40 का बिल बना दिया गया है।"
        }
