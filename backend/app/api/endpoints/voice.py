import json
import os
import re
from fastapi import APIRouter, HTTPException, Depends
from app.schemas.voice import VoiceParseRequest, ParseResponse
from app.services.gemini_service import call_gemini_async
from app.core.config import settings
from app.db.supabase_client import get_supabase

router = APIRouter()
supabase = get_supabase()

@router.post("/parse-voice", response_model=ParseResponse)
async def ai_parse_voice(req: VoiceParseRequest):
    text = req.raw_text.lower()

    # 1. First, try to call Gemini as the main parser
    if settings.GEMINI_API_KEY:
        try:
            # Load catalog
            response = supabase.table("products").select("*").execute()
            catalog = response.data or []
            catalog_summary = "; ".join([f"{p.get('name', 'Item')} (Price: ₹{p.get('price', 0)}/{p.get('unit', 'unit')})" for p in catalog])

            prompt = f"""You are a POS AI. Extract billing items from: "{req.raw_text}" given catalog: {catalog_summary}.
            Return JSON only:
            {{
              "cleanedText": "Normalized text",
              "intent": "billing",
              "confidence": 98.0,
              "customerName": "Cash Customer",
              "items": [{{"name": "Sugar", "qty": 0.4, "unit": "kg", "price": 20}}],
              "totalAmount": 20.0,
              "speakResponse": "आपका बिल ₹20 का है। बना दूँ?"
            }}"""
            ai_raw = await call_gemini_async(prompt)
            clean_json = ai_raw.replace("```json", "").replace("```", "").strip()
            return json.loads(clean_json)
        except Exception:
            pass

    # 2. If Gemini fails, use local regex logic
    # Fetch catalog for local fallback
    try:
        response = supabase.table("products").select("*").execute()
        catalog = response.data or []
    except Exception:
        catalog = []

    extracted_items = []
    total_calc = 0.0

    for p in catalog:
        name = p.get("name", "").lower()
        h_name = p.get("hindi_name", "").lower()
        if name in text or (h_name and h_name in text):
            unit_price = float(p.get("price", 50))

            # Match Price: "20 ki chini" -> Price=20, Qty=20/50=0.4
            price_match = re.search(rf'(\d+)\s*(?:ki|ka|ke|rs|rupees)\s*(?:{name}|{h_name})', text)
            # Match Qty: "2kg chini" -> Qty=2, Price=2*50=100
            qty_match = re.search(rf'(\d+)\s*(?:kg|g|ltr|packet|pc)?\s*(?:{name}|{h_name})', text)

            if price_match:
                price = float(price_match.group(1))
                qty = round(price / unit_price, 2)
            elif qty_match:
                qty = float(qty_match.group(1))
                price = qty * unit_price
            else:
                price = unit_price
                qty = 1.0

            extracted_items.append({"name": p.get("name"), "qty": qty, "unit": p.get("unit", "kg"), "price": price})
            total_calc += price

    # If specific items weren't caught and no items match, return minimal structure
    if not extracted_items:
        return {
            "cleanedText": req.raw_text,
            "intent": "billing",
            "confidence": 0.0,
            "customerName": "Cash Customer",
            "items": [],
            "totalAmount": 0.0,
            "speakResponse": "मुझे समझ नहीं आया, फिर से बोलें"
        }

    return {
        "cleanedText": req.raw_text,
        "intent": "billing",
        "confidence": 99.0,
        "customerName": "Cash Customer",
        "items": extracted_items,
        "totalAmount": total_calc,
        "speakResponse": f"आपका बिल ₹{total_calc} का है। बना दूँ?"
    }
