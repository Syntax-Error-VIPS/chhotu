import json
import re
from fastapi import APIRouter
from app.schemas.voice import VoiceParseRequest, ParseResponse
from app.services.gemini_service import call_gemini_async
from app.core.config import settings
from app.db.supabase_client import get_supabase

router = APIRouter()

DEFAULT_CATALOG = [
    {"name": "Kurkure", "hindi_name": "कुरकुरे", "stock": 11, "unit": "packet", "price": 20},
    {"name": "Sugar", "hindi_name": "चीनी / शक्कर", "stock": 25, "unit": "kg", "price": 50},
    {"name": "Atta", "hindi_name": "आटा", "stock": 40, "unit": "kg", "price": 48},
    {"name": "Cooking Oil", "hindi_name": "तेल", "stock": 8, "unit": "litre", "price": 140},
    {"name": "Toor Dal", "hindi_name": "तूर दाल", "stock": 15, "unit": "kg", "price": 120},
    {"name": "Basmati Rice", "hindi_name": "बासमती चावल", "stock": 50, "unit": "kg", "price": 70},
    {"name": "Tea Leaves", "hindi_name": "चाय पत्ती", "stock": 12, "unit": "packet", "price": 110},
    {"name": "Soaps", "hindi_name": "साबुन", "stock": 20, "unit": "piece", "price": 35},
    {"name": "Toothpaste", "hindi_name": "कोलगेट / मंजन", "stock": 14, "unit": "piece", "price": 55},
    {"name": "Salt", "hindi_name": "नमक", "stock": 30, "unit": "packet", "price": 25},
    {"name": "Milk", "hindi_name": "दूध", "stock": 18, "unit": "packet", "price": 32},
    {"name": "Bread", "hindi_name": "ब्रेड", "stock": 9, "unit": "packet", "price": 40},
    {"name": "Butter", "hindi_name": "मक्खन", "stock": 12, "unit": "packet", "price": 56},
    {"name": "Parle-G", "hindi_name": "पारले-जी बिस्कुट", "stock": 45, "unit": "packet", "price": 10},
    {"name": "Maggi", "hindi_name": "मैगी", "stock": 36, "unit": "packet", "price": 14},
    {"name": "Detergent", "hindi_name": "सर्फ / डिटर्जेंट", "stock": 16, "unit": "packet", "price": 65},
    {"name": "Shampoo", "hindi_name": "शैम्पू", "stock": 10, "unit": "bottle", "price": 120},
    {"name": "Mustard Oil", "hindi_name": "सरसों का तेल", "stock": 14, "unit": "litre", "price": 165},
    {"name": "Moong Dal", "hindi_name": "मूंग दाल", "stock": 20, "unit": "kg", "price": 115},
    {"name": "Besan", "hindi_name": "बेसन", "stock": 18, "unit": "kg", "price": 85},
]

ALIASES = {
    "mustard oil": "Mustard Oil", "sarson ka tel": "Mustard Oil", "sarson": "Mustard Oil", "sarso": "Mustard Oil", "सरसों का तेल": "Mustard Oil", "सरसों": "Mustard Oil",
    "cooking oil": "Cooking Oil", "refined": "Cooking Oil", "tel": "Cooking Oil", "oil": "Cooking Oil", "तेल": "Cooking Oil",
    "toor dal": "Toor Dal", "arhar dal": "Toor Dal", "arhar": "Toor Dal", "तूर दाल": "Toor Dal", "अरहर": "Toor Dal",
    "moong dal": "Moong Dal", "moong": "Moong Dal", "मूंग दाल": "Moong Dal", "मूंग": "Moong Dal",
    "dal": "Toor Dal", "दाल": "Toor Dal",
    "basmati rice": "Basmati Rice", "basmati": "Basmati Rice", "chawal": "Basmati Rice", "rice": "Basmati Rice", "बासमती चावल": "Basmati Rice", "चावल": "Basmati Rice",
    "tea leaves": "Tea Leaves", "tea powder": "Tea Leaves", "chaipatti": "Tea Leaves", "chai patti": "Tea Leaves", "chai": "Tea Leaves", "tea": "Tea Leaves", "चाय पत्ती": "Tea Leaves", "चाय": "Tea Leaves",
    "toothpaste": "Toothpaste", "colgate": "Toothpaste", "manjan": "Toothpaste", "paste": "Toothpaste", "कोलगेट": "Toothpaste", "मंजन": "Toothpaste", "टूथपेस्ट": "Toothpaste",
    "parle-g": "Parle-G", "parle g": "Parle-G", "parle": "Parle-G", "biscuit": "Parle-G", "बिस्कुट": "Parle-G", "पारले": "Parle-G",
    "kurkure": "Kurkure", "namkeen": "Kurkure", "कुरकुरे": "Kurkure",
    "sugar": "Sugar", "shakkar": "Sugar", "cheeni": "Sugar", "chini": "Sugar", "चीनी": "Sugar", "शक्कर": "Sugar", "शुगर": "Sugar",
    "atta": "Atta", "aata": "Atta", "gehu": "Atta", "flour": "Atta", "आटा": "Atta", "गेहूं": "Atta", "गेहूँ": "Atta",
    "salt": "Salt", "namak": "Salt", "noon": "Salt", "नमक": "Salt", "नून": "Salt",
    "soaps": "Soaps", "soap": "Soaps", "sabun": "Soaps", "sabhun": "Soaps", "lux": "Soaps", "lifebuoy": "Soaps", "साबुन": "Soaps",
    "milk": "Milk", "doodh": "Milk", "dudh": "Milk", "दूध": "Milk",
    "bread": "Bread", "ब्रेड": "Bread",
    "butter": "Butter", "makkhan": "Butter", "मक्खन": "Butter", "बटर": "Butter",
    "maggi": "Maggi", "maggie": "Maggi", "noodles": "Maggi", "मैगी": "Maggi",
    "detergent": "Detergent", "surf": "Detergent", "tide": "Detergent", "ariel": "Detergent", "सर्फ": "Detergent", "डिटर्जेंट": "Detergent",
    "shampoo": "Shampoo", "शैम्पू": "Shampoo", "शैंपू": "Shampoo",
    "besan": "Besan", "बेसन": "Besan",
}

DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")

WORD_NUMBERS = {
    "half": "0.5", "aadha": "0.5", "adha": "0.5", "आधा": "0.5", "आधी": "0.5",
    "quarter": "0.25", "paav": "0.25", "pao": "0.25", "पाव": "0.25",
    "dedh": "1.5", "डेढ़": "1.5", "dhai": "2.5", "ढाई": "2.5",
    "one": "1", "ek": "1", "एक": "1",
    "two": "2", "do": "2", "दो": "2",
    "three": "3", "teen": "3", "तीन": "3",
    "four": "4", "char": "4", "चार": "4",
    "five": "5", "paanch": "5", "panch": "5", "पांच": "5", "पाँच": "5",
    "six": "6", "chhe": "6", "che": "6", "छह": "6", "छः": "6",
    "seven": "7", "saat": "7", "सात": "7",
    "eight": "8", "aath": "8", "आठ": "8",
    "nine": "9", "nau": "9", "नौ": "9",
    "ten": "10", "das": "10", "दस": "10",
    "eleven": "11", "gyarah": "11", "ग्यारह": "11",
    "twelve": "12", "barah": "12", "बारह": "12",
    "fifteen": "15", "pandrah": "15", "पंद्रह": "15",
    "twenty": "20", "bees": "20", "beees": "20", "बीस": "20",
    "twenty five": "25", "pachis": "25", "pachees": "25", "पच्चीस": "25",
    "thirty": "30", "tees": "30", "तीस": "30",
    "forty": "40", "chalis": "40", "chaalis": "40", "चालीस": "40",
    "fifty": "50", "pachas": "50", "pachaas": "50", "पचास": "50",
    "sixty": "60", "saath": "60", "साठ": "60",
    "seventy": "70", "sattar": "70", "सत्तर": "70",
    "eighty": "80", "assi": "80", "अस्सी": "80",
    "ninety": "90", "nabbe": "90", "नब्बे": "90",
    "hundred": "100", "sau": "100", "सौ": "100",
    "two hundred": "200", "do sau": "200", "दो सौ": "200",
    "five hundred": "500", "paanch sau": "500", "panch sau": "500", "पांच सौ": "500",
}


def _get_client():
    try:
        return get_supabase()
    except Exception:
        return None


def _normalize_text(raw: str) -> str:
    txt = raw.lower().translate(DEVANAGARI_DIGITS)
    for word, digit in sorted(WORD_NUMBERS.items(), key=lambda x: len(x[0]), reverse=True):
        if word.isascii():
            txt = re.sub(rf"\b{re.escape(word)}\b", digit, txt)
        else:
            txt = re.sub(rf"(?<!\S){re.escape(word)}(?!\S)", digit, txt)
    return txt


def _parse_locally(raw_text: str, catalog: list) -> list:
    text = _normalize_text(raw_text)
    phrases = re.split(r"\s+(?:aur|and|और|तथा|एवं)\s+|[,+&]+", text)
    extracted_items = []
    sorted_aliases = sorted(ALIASES.items(), key=lambda x: len(x[0]), reverse=True)

    for phrase in phrases:
        phrase = phrase.strip()
        if not phrase:
            continue

        matched_product = None
        for key, prod_name in sorted_aliases:
            matched = (
                re.search(rf"\b{re.escape(key)}\b", phrase) is not None
                if key.isascii()
                else key in phrase
            )
            if matched:
                for p in catalog:
                    if p.get("name", "").lower() == prod_name.lower():
                        matched_product = p
                        break
                if matched_product:
                    break

        if not matched_product:
            continue

        unit_price = float(matched_product.get("price", 50))
        prod_unit = (matched_product.get("unit") or "unit").lower()

        # 1. Explicit quantity with unit (kg, g, gram, litre, ml, packet, piece, bottle)
        qty_match = re.search(
            r"(\d+(?:\.\d+)?)\s*(kg|kilo|kilogram|kilograms|gms?|grams?|g|ltrs?|litres?|liters?|l|ml|packets?|pkts?|packs?|pieces?|pcs?|pc|bottles?|units?|किलोग्राम|किलो|ग्राम|लीटर|मिली|पैकेट|पीस|बोतल)(?=\s|$)",
            phrase,
        )
        # 2. Explicit price marker ("20 ki", "20 की", "20 rs", "₹20", "20 rupees")
        price_suffix = re.search(
            r"(\d+(?:\.\d+)?)\s*(?:ki|ka|ke|rs\.?|rupees?|rupaye|rupaiye|inr|की|का|के|रुपये|रुपए|रुपया)(?=\s|$)",
            phrase,
        )
        price_prefix = re.search(r"(?:₹|rs\.?)\s*(\d+(?:\.\d+)?)", phrase)

        price = unit_price
        qty = 1.0

        if qty_match:
            raw_qty = float(qty_match.group(1))
            u = qty_match.group(2)
            if u in ("g", "gm", "gms", "gram", "grams", "ग्राम") and prod_unit == "kg":
                qty = round(raw_qty / 1000.0, 3)
            elif u in ("ml", "मिली") and prod_unit in ("litre", "liter", "ltr"):
                qty = round(raw_qty / 1000.0, 3)
            else:
                qty = raw_qty
            price = round(qty * unit_price, 2)
        elif price_suffix or price_prefix:
            amt = float((price_suffix or price_prefix).group(1))
            price = round(amt, 2)
            qty = round(price / unit_price, 2) if unit_price > 0 else 1.0
        else:
            nums = re.findall(r"\d+(?:\.\d+)?", phrase)
            if nums:
                val = float(nums[0])
                if val >= 10:
                    price = round(val, 2)
                    qty = round(price / unit_price, 2) if unit_price > 0 else 1.0
                else:
                    qty = val
                    price = round(qty * unit_price, 2)

        extracted_items.append({
            "name": matched_product.get("name"),
            "qty": qty,
            "unit": matched_product.get("unit", "kg"),
            "price": price,
        })

    return extracted_items


UDHAAR_ADD_KEYWORDS = {
    "udhaar", "udhar", "bakaya", "baki", "baaki", "credit", "khata", "likho", "likh",
    "उधार", "बकाया", "बाकी", "खाता", "खाते", "लिखो", "लिख"
}
UDHAAR_PAY_KEYWORDS = {
    "paid", "pay", "repay", "repayment", "payment", "settle", "settled", "clear", "cleared",
    "jama", "wapas", "vapas", "chuka", "chukaya", "chukta", "diye", "diya", "received",
    "दिए", "दिया", "जमा", "वापस", "चुकाया", "चुकता", "आए", "मिले", "मिला"
}
STOPWORDS_FOR_NAME = (
    UDHAAR_ADD_KEYWORDS
    | UDHAAR_PAY_KEYWORDS
    | {
        "ka", "ke", "ki", "ko", "ne", "se", "me", "mein", "par", "pe", "naam", "account",
        "rs", "rupees", "rupaye", "rupaiye", "inr", "for", "from", "to", "by", "of", "the",
        "new", "previous", "old", "amount", "balance", "bill", "do", "karo", "de", "kar",
        "का", "के", "की", "को", "ने", "से", "में", "पर", "नाम", "रुपये", "रुपए", "रुपया",
        "करो", "दो", "दे", "दी", "ले", "गया", "गए", "हुआ", "है", "नया", "पुराना", "पिछला"
    }
)


def _extract_customer_name(normalized_text: str, raw_text: str, known_customers: list) -> str:
    lower_raw = raw_text.lower()
    for cust in known_customers:
        cname = (cust.get("name") or "").strip()
        if cname and re.search(rf"\b{re.escape(cname.lower())}\b", lower_raw):
            return cname

    cleaned = re.sub(r"[₹\d.,]+", " ", normalized_text)
    tokens = []
    for tok in re.split(r"\s+", cleaned.strip()):
        tok_clean = tok.strip("-:;!?")
        if not tok_clean or tok_clean in STOPWORDS_FOR_NAME:
            continue
        tokens.append(tok_clean)

    if tokens:
        return " ".join(tokens[:2]).title()
    return "Walk-in Customer"


def _parse_udhaar(raw_text: str, catalog: list, known_customers: list):
    text = _normalize_text(raw_text)
    words = set(re.findall(r"[a-z]+|[\u0900-\u097F]+", text))

    has_pay = bool(words & UDHAAR_PAY_KEYWORDS)
    has_add = bool(words & UDHAAR_ADD_KEYWORDS)

    if not has_pay and not has_add:
        return None

    # Repayment takes precedence if user says "udhaar chukaya / udhaar paid / udhaar jama"
    intent = "udhaar_repayment" if has_pay else "udhaar_add"
    customer_name = _extract_customer_name(text, raw_text, known_customers)

    # Check if specific items were mentioned with udhaar (e.g. "Ramesh ke 2 kg sugar udhaar likho")
    catalog_items = _parse_locally(raw_text, catalog) if intent == "udhaar_add" else []
    nums = re.findall(r"\d+(?:\.\d+)?", text)
    amount = round(float(nums[0]), 2) if nums else 0.0

    if catalog_items:
        total_calc = round(sum(it["price"] for it in catalog_items), 2)
        return {
            "cleanedText": raw_text,
            "intent": "udhaar_add",
            "confidence": 96.0,
            "customerName": customer_name,
            "items": catalog_items,
            "totalAmount": total_calc,
            "speakResponse": f"{customer_name} के खाते में ₹{total_calc} उधार लिख दूँ?",
        }

    if intent == "udhaar_repayment":
        if amount == 0.0:
            for c in known_customers:
                if (c.get("name") or "").lower() == customer_name.lower():
                    amount = round(float(c.get("balance") or 0), 2)
                    break
        return {
            "cleanedText": raw_text,
            "intent": "udhaar_repayment",
            "confidence": 96.0,
            "customerName": customer_name,
            "items": [{"name": f"Udhaar Payment ({customer_name})", "qty": 1.0, "unit": "payment", "price": amount}],
            "totalAmount": amount,
            "speakResponse": f"{customer_name} के ₹{amount} जमा दर्ज कर दूँ?",
        }

    return {
        "cleanedText": raw_text,
        "intent": "udhaar_add",
        "confidence": 96.0,
        "customerName": customer_name,
        "items": [{"name": f"Udhaar Entry ({customer_name})", "qty": 1.0, "unit": "entry", "price": amount}],
        "totalAmount": amount,
        "speakResponse": f"{customer_name} के खाते में ₹{amount} उधार लिख दूँ?",
    }


def _parse_navigation_or_query(raw_text: str, catalog: list, known_customers: list):
    text = _normalize_text(raw_text)
    words = set(re.findall(r"[a-z]+|[\u0900-\u097F]+", text))

    # Navigation intents
    nav_verbs = {"dikhao", "kholo", "open", "show", "go", "switch", "जाओ", "दिखाओ", "खोलो"}
    if words & nav_verbs or any(p in text for p in ("show stock", "open stock", "stock dikhao", "show inventory")):
        if words & {"stock", "inventory", "स्टॉक"}:
            return {
                "cleanedText": raw_text, "intent": "navigate_stock", "confidence": 96.0,
                "customerName": "Cash Customer", "items": [], "totalAmount": 0.0,
                "speakResponse": "स्टॉक सूची दिखाई जा रही है।"
            }
        if words & {"udhaar", "udhar", "khata", "ledger", "उधार", "खाता"}:
            return {
                "cleanedText": raw_text, "intent": "navigate_udhaar", "confidence": 96.0,
                "customerName": "Cash Customer", "items": [], "totalAmount": 0.0,
                "speakResponse": "उधार खाता दिखाया जा रहा है।"
            }
        if words & {"orders", "order", "bills", "invoices", "ऑर्डर", "बिल"}:
            return {
                "cleanedText": raw_text, "intent": "navigate_orders", "confidence": 96.0,
                "customerName": "Cash Customer", "items": [], "totalAmount": 0.0,
                "speakResponse": "ऑर्डर और बिल दिखाए जा रहे हैं।"
            }
        if words & {"billing", "cart", "बिलिंग"}:
            return {
                "cleanedText": raw_text, "intent": "navigate_billing", "confidence": 96.0,
                "customerName": "Cash Customer", "items": [], "totalAmount": 0.0,
                "speakResponse": "बिलिंग स्क्रीन खोली जा रही है।"
            }

    # Query intents (sales or customer udhaar balance)
    query_words = {"kitna", "kitni", "total", "balance", "status", "batao", "how", "what", "कितना", "कितनी", "बताओ", "कुल"}
    if words & query_words:
        if words & {"sale", "sales", "bikri", "kamai", "बिक्री", "कमाई"}:
            return {
                "cleanedText": raw_text, "intent": "query_sales", "confidence": 96.0,
                "customerName": "Cash Customer", "items": [], "totalAmount": 0.0,
                "speakResponse": "आज की बिक्री की जानकारी दिखा रहा हूँ।"
            }
        if words & {"udhaar", "udhar", "bakaya", "baaki", "baki", "khata", "उधार", "बकाया", "बाकी"}:
            customer_name = _extract_customer_name(text, raw_text, known_customers)
            if customer_name == "Walk-in Customer":
                customer_name = "ALL"
            return {
                "cleanedText": raw_text, "intent": "query_udhaar", "confidence": 96.0,
                "customerName": customer_name, "items": [], "totalAmount": 0.0,
                "speakResponse": f"{customer_name} के उधार की जानकारी दिखा रहा हूँ।"
            }

    # Stock addition / restock intent
    stock_add_words = {"restock", "stock", "स्टॉक"}
    add_verbs = {"add", "daalo", "dalo", "badhao", "jodo", "डालो", "जोड़ो", "बढ़ाओ", "आया", "आए"}
    if (words & stock_add_words and words & add_verbs) or "restock" in words:
        items = _parse_locally(raw_text, catalog)
        if items:
            total_calc = round(sum(it["price"] for it in items), 2)
            return {
                "cleanedText": raw_text,
                "intent": "stock_addition",
                "confidence": 96.0,
                "customerName": "Stock Restock",
                "items": items,
                "totalAmount": total_calc,
                "speakResponse": f"स्टॉक में {len(items)} आइटम जोड़ दूँ?",
            }

    return None


@router.post("/parse-voice", response_model=ParseResponse)
async def ai_parse_voice(req: VoiceParseRequest):
    # Load catalog and customers from Supabase with fallback
    catalog = []
    known_customers = []
    supabase = _get_client()
    if supabase:
        try:
            response = supabase.table("products").select("*").execute()
            catalog = response.data or []
        except Exception:
            catalog = []
        try:
            cust_res = supabase.table("customers").select("*").execute()
            known_customers = cust_res.data or []
        except Exception:
            known_customers = []

    if not catalog:
        catalog = DEFAULT_CATALOG

    # 1. Check navigation, query, and stock addition voice intents
    nav_or_query = _parse_navigation_or_query(req.raw_text, catalog, known_customers)
    if nav_or_query:
        return nav_or_query

    # 2. Check Udhaar add/repayment voice intents
    udhaar_result = _parse_udhaar(req.raw_text, catalog, known_customers)
    if udhaar_result and (udhaar_result["totalAmount"] > 0 or udhaar_result["intent"] == "udhaar_repayment"):
        return udhaar_result

    # 2. Deterministic billing parser for reliable qty & price calculation
    local_items = _parse_locally(req.raw_text, catalog)
    if local_items:
        total_calc = round(sum(it["price"] for it in local_items), 2)
        return {
            "cleanedText": req.raw_text,
            "intent": "billing",
            "confidence": 96.0,
            "customerName": "Cash Customer",
            "items": local_items,
            "totalAmount": total_calc,
            "speakResponse": f"आपका बिल ₹{total_calc} का है। बना दूँ?",
        }

    # 2. Fallback to Gemini AI for complex/unrecognized phrases
    if settings.GEMINI_API_KEY:
        try:
            catalog_summary = "; ".join(
                [f"{p.get('name', 'Item')} (Price: ₹{p.get('price', 0)}/{p.get('unit', 'unit')})" for p in catalog]
            )
            prompt = f"""You are a Kirana Store POS AI. Parse this spoken order or udhaar ledger command: "{req.raw_text}" using this catalog: {catalog_summary}.
            Rules:
            - Intent can be "billing", "udhaar_add" (customer taking credit/udhaar), or "udhaar_repayment" (customer paying back previous udhaar).
            - If the customer gives a rupee amount (e.g. "20 ki chini"), set price = 20 and qty = round(20 / unit_price, 2).
            - If the customer gives a quantity (e.g. "2 kg sugar"), set qty = 2 and price = 2 * unit_price.
            - For udhaar_add or udhaar_repayment, extract customerName and amount accurately.
            Return ONLY valid JSON:
            {{
              "cleanedText": "{req.raw_text}",
              "intent": "billing",
              "confidence": 98.0,
              "customerName": "Cash Customer",
              "items": [{{"name": "Sugar", "qty": 0.4, "unit": "kg", "price": 20}}],
              "totalAmount": 20.0,
              "speakResponse": "आपका बिल ₹20 का है। बना दूँ?"
            }}"""
            ai_raw = await call_gemini_async(prompt)
            clean_json = ai_raw.replace("```json", "").replace("```", "").strip()
            parsed = json.loads(clean_json)
            if parsed.get("items") and len(parsed["items"]) > 0:
                return parsed
        except Exception as e:
            print("Gemini failed, using fallback:", e)

    # 3. Last resort fallback if neither matched a known catalog item
    normalized = _normalize_text(req.raw_text)
    nums = re.findall(r"\d+(?:\.\d+)?", normalized)
    total_calc = round(sum(float(n) for n in nums), 2) if nums else 40.0
    return {
        "cleanedText": req.raw_text,
        "intent": "billing",
        "confidence": 80.0,
        "customerName": "Cash Customer",
        "items": [{"name": "Kirana Items", "qty": 1.0, "unit": "unit", "price": total_calc}],
        "totalAmount": total_calc,
        "speakResponse": f"आपका बिल ₹{total_calc} का है। बना दूँ?",
    }
