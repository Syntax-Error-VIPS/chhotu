import json
import re
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, UploadFile
from app.core.config import settings
from app.core.logging_config import logger
from app.core.security import get_current_user, get_optional_user, rate_limit
from app.db.supabase_client import get_supabase
from app.schemas.voice import ParseResponse, VoiceParseRequest
from app.services.gemini_service import call_gemini_async, transcribe_audio_with_gemini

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

# Only unambiguous multi-letter words participate in fuzzy matching so random words like "pasta" never match "paste"
FUZZY_SAFE_ALIASES = {
    "kurkure": "Kurkure", "sugar": "Sugar", "shakkar": "Sugar", "cheeni": "Sugar",
    "chawal": "Basmati Rice", "basmati": "Basmati Rice", "toothpaste": "Toothpaste",
    "colgate": "Toothpaste", "manjan": "Toothpaste", "detergent": "Detergent",
    "shampoo": "Shampoo", "biscuit": "Parle-G", "maggi": "Maggi", "butter": "Butter",
    "mustard": "Mustard Oil", "besan": "Besan", "namak": "Salt", "sarson": "Mustard Oil",
}

DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")

WORD_NUMBERS = {
    "half": "0.5", "aadha": "0.5", "adha": "0.5", "आधा": "0.5", "आधी": "0.5",
    "quarter": "0.25", "paav": "0.25", "pao": "0.25", "पाव": "0.25",
    "dedh": "1.5", "डेढ़": "1.5", "dhai": "2.5", "ढाई": "2.5",
    "one": "1", "ek": "1", "एक": "1", "two": "2", "do": "2", "दो": "2",
    "three": "3", "teen": "3", "तीन": "3", "four": "4", "char": "4", "चार": "4",
    "five": "5", "paanch": "5", "panch": "5", "पांच": "5", "पाँच": "5",
    "six": "6", "chhe": "6", "che": "6", "छह": "6", "छः": "6",
    "seven": "7", "saat": "7", "सात": "7", "eight": "8", "aath": "8", "आठ": "8",
    "nine": "9", "nau": "9", "नौ": "9", "ten": "10", "das": "10", "दस": "10",
    "eleven": "11", "gyarah": "11", "ग्यारह": "11", "twelve": "12", "barah": "12", "बारह": "12",
    "fifteen": "15", "pandrah": "15", "पंद्रह": "15",
    "twenty": "20", "bees": "20", "beees": "20", "बीस": "20",
    "twenty five": "25", "pachis": "25", "pachees": "25", "पच्चीस": "25",
    "thirty": "30", "tees": "30", "तीस": "30", "forty": "40", "chalis": "40", "chaalis": "40", "चालीस": "40",
    "fifty": "50", "pachas": "50", "pachaas": "50", "पचास": "50",
    "sixty": "60", "saath": "60", "साठ": "60", "seventy": "70", "sattar": "70", "सत्तर": "70",
    "eighty": "80", "assi": "80", "अस्सी": "80", "ninety": "90", "nabbe": "90", "नब्बे": "90",
    "hundred": "100", "sau": "100", "सौ": "100",
    "two hundred": "200", "do sau": "200", "दो सौ": "200",
    "five hundred": "500", "paanch sau": "500", "panch sau": "500", "पांच सौ": "500",
}

FILLER_TOKENS = {
    "i", "me", "my", "we", "you", "your", "please", "pls", "plz", "give", "want", "need",
    "get", "buy", "order", "add", "make", "bill", "for", "of", "the", "a", "an", "to",
    "some", "more", "also", "with", "in", "on", "ki", "ka", "ke", "ko", "se", "aur", "and",
    "rs", "rupees", "rupaye", "rupaiye", "inr", "kg", "kilo", "kilogram", "kilograms",
    "g", "gm", "gms", "gram", "grams", "ltr", "ltrs", "litre", "litres", "liter", "liters",
    "ml", "packet", "packets", "pkt", "pkts", "pack", "packs", "piece", "pieces", "pc", "pcs",
    "bottle", "bottles", "unit", "units", "de", "do", "dedo", "chahiye", "chahie", "lena", "hai",
    "hain", "dena", "banao", "batao", "milega", "kya", "mujhe", "hume", "humko",
    "की", "का", "के", "को", "से", "और", "मुझे", "हमें", "चाहिए", "दे", "दो", "दीजिए", "देना",
    "बनाओ", "है", "हैं", "क्या", "मिलेगा", "किलो", "किलोग्राम", "ग्राम", "लीटर", "मिली", "पैकेट", "पीस", "बोतल",
    "रुपये", "रुपए", "रुपया",
}

NON_PRODUCT_WORDS = {
    "what", "who", "when", "where", "why", "how", "name", "chhotu", "hello", "hii", "hey",
    "namaste", "thanks", "thank", "good", "morning", "evening", "night", "bye", "okay", "ok",
    "price", "rate", "cost", "stock", "available", "inventory", "udhaar", "khata", "pasta",
    "paneer", "pizza", "burger", "coffee", "coke", "pepsi", "chocolate", "soup", "noodle",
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


def _levenshtein(a: str, b: str) -> int:
    if a == b:
        return 0
    if len(a) < len(b):
        a, b = b, a
    if not b:
        return len(a)
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, start=1):
        curr = [i]
        for j, cb in enumerate(b, start=1):
            cost = 0 if ca == cb else 1
            curr.append(min(curr[-1] + 1, prev[j] + 1, prev[j - 1] + cost))
        prev = curr
    return prev[-1]


def _match_product_in_phrase(phrase: str, catalog: list, sorted_aliases: list):
    # 1. Exact alias matching
    for key, prod_name in sorted_aliases:
        matched = (
            re.search(rf"\b{re.escape(key)}\b", phrase) is not None
            if key.isascii()
            else key in phrase
        )
        if matched:
            for p in catalog:
                if (p.get("name") or "").lower() == prod_name.lower():
                    return p

    # 2. Dynamic catalog match (supports newly added products like Desi Ghee)
    for p in catalog:
        pname = (p.get("name") or "").strip().lower()
        hname = (p.get("hindi_name") or "").strip().lower()
        if pname and (re.search(rf"\b{re.escape(pname)}\b", phrase) if pname.isascii() else pname in phrase):
            return p
        if hname:
            for part in re.split(r"[/,]+", hname):
                part = part.strip()
                if part and part in phrase:
                    return p

    # 3. Strict fuzzy matching only for >= 5 char safe words, avoiding random/filler words
    phrase_tokens = [
        t for t in re.findall(r"[a-z]+", phrase)
        if len(t) >= 5 and t not in NON_PRODUCT_WORDS and t not in FILLER_TOKENS
    ]
    candidates = list(FUZZY_SAFE_ALIASES.items())
    for p in catalog:
        pname = (p.get("name") or "").strip().lower()
        if pname.isascii() and len(pname) >= 5:
            candidates.append((pname, p.get("name")))

    best_prod = None
    best_dist = 3
    for tok in phrase_tokens:
        for cand_key, prod_name in candidates:
            if abs(len(tok) - len(cand_key)) > 2:
                continue
            d = _levenshtein(tok, cand_key)
            max_allowed = 1 if len(cand_key) <= 6 else 2
            if d <= max_allowed and d < best_dist:
                for p in catalog:
                    if (p.get("name") or "").lower() == prod_name.lower():
                        best_dist = d
                        best_prod = p
                        break
    return best_prod


def _extract_unavailable_name(phrase: str) -> str | None:
    cleaned = re.sub(r"[₹\d.,?!]+", " ", phrase)
    words = []
    for raw_w in re.split(r"\s+", cleaned.strip()):
        w = raw_w.strip("-:;!?.,")
        if not w or w in FILLER_TOKENS:
            continue
        words.append(w)
    if not words:
        return None
    # Reject obvious conversational question phrases
    if len(words) > 3 and any(w in {"what", "who", "how", "why", "where", "when", "kya", "kaun", "kaise"} for w in words):
        return None
    return " ".join(words[:3]).title()


def _build_protected_words(catalog: list) -> set[str]:
    protected = (
        FILLER_TOKENS
        | NON_PRODUCT_WORDS
        | UDHAAR_ADD_KEYWORDS
        | UDHAAR_PAY_KEYWORDS
        | {w.lower() for k in WORD_NUMBERS for w in k.split()}
        | {w.lower() for k in ALIASES for w in k.split()}
        | {"order", "items", "item", "rupaye", "rupees", "cash", "upi", "mr", "mrs", "ms", "shri"}
    )
    for p in catalog:
        for field in ("name", "hindi_name"):
            for part in re.split(r"[\s/,]+", str(p.get(field) or "").lower()):
                clean = part.strip()
                if clean:
                    protected.add(clean)
    return protected


def _extract_billing_customer(raw_text: str, catalog: list, known_customers: list) -> tuple[str, str, str]:
    """Extract customer name & 10-digit phone from voice commands, returning cleaned item text."""
    working = raw_text.translate(DEVANAGARI_DIGITS).strip()
    customer_phone = ""

    phone_match = re.search(
        r"(?:(?:phone|mobile|mob|number|no\.?|फोन|नंबर)\s*[:\-]?\s*)?(?<!\d)([6-9]\d{9})(?!\d)",
        working,
        re.IGNORECASE,
    )
    if phone_match:
        customer_phone = phone_match.group(1)
        working = (working[:phone_match.start()] + " " + working[phone_match.end():]).strip()

    protected = _build_protected_words(catalog)

    def _is_valid_name(cand: str) -> list[str]:
        parts = [re.sub(r"^[-:;!?.,]+|[-:;!?.,]+$", "", tok) for tok in cand.strip().split()]
        parts = [p for p in parts if p]
        if not parts:
            return []
        for p in parts:
            if any(ch.isdigit() for ch in p):
                return []
            if p.lower() in protected:
                return []
        return parts[:2]

    customer_name = ""

    # Pattern 1: "Ramesh ke liye ...", "Priya ko ...", "Sohan ka bill ..."
    m_hi = re.search(
        r"(?:^|\s)(?:(?:mr|mrs|ms|shri)\.?\s+)?([a-zA-Z\u0900-\u097F]+(?:\s+[a-zA-Z\u0900-\u097F]+)?)\s+(?:ke\s+liye|ke\s+naam|keliye|ka\s+bill|ki\s+bill|ke\s+bill|ko|के\s+लिए|के\s+नाम|का\s+बिल|की\s+बिल|को)\b",
        working,
        re.IGNORECASE,
    )
    if m_hi:
        valid = _is_valid_name(m_hi.group(1))
        if valid:
            customer_name = " ".join(w.title() if w.isascii() else w for w in valid)
            working = (working[:m_hi.start()] + " " + working[m_hi.end():]).strip()

    # Pattern 2: "bill for Priya 2 kg sugar", "for Ankit 2 maggi", "customer Aman 2 kg atta"
    if not customer_name:
        m_en = re.search(
            r"(?:^|\s)(?:(?:make|create|prepare)\s+)?(?:a\s+)?(?:(?:bill|invoice)\s+)?(?:for|to|customer(?:\s+name)?|naam|name)\s*[:\-]?\s*([a-zA-Z\u0900-\u097F]+(?:\s+[a-zA-Z\u0900-\u097F]+)?)(?=\s+(?:\d|half|one|ek|two|do|three|teen|four|char|five|paanch|aur|and|$))",
            working,
            re.IGNORECASE,
        )
        if m_en:
            valid = _is_valid_name(m_en.group(1))
            if valid:
                customer_name = " ".join(w.title() if w.isascii() else w for w in valid)
                working = (working[:m_en.start()] + " " + working[m_en.end():]).strip()

    # Pattern 3: Trailing "... for Priya" / "... Priya ke liye"
    if not customer_name:
        m_trail = re.search(
            r"(?:\s+(?:bill\s+)?(?:for|ke\s+liye|keliye|के\s+लिए)\s+)([a-zA-Z\u0900-\u097F]+(?:\s+[a-zA-Z\u0900-\u097F]+)?)\s*$",
            working,
            re.IGNORECASE,
        )
        if m_trail:
            valid = _is_valid_name(m_trail.group(1))
            if valid:
                customer_name = " ".join(w.title() if w.isascii() else w for w in valid)
                working = working[:m_trail.start()].strip()

    # Pattern 4: Known customer name mentioned directly (e.g. "Sunita 2 kg sugar")
    if not customer_name:
        lower_work = working.lower()
        for cust in sorted(known_customers, key=lambda c: len(str(c.get("name") or "")), reverse=True):
            cname = str(cust.get("name") or "").strip()
            if not cname or cname.lower() == "cash customer":
                continue
            hit = re.search(rf"(?:\b(?:for|to|customer)\s+)?\b{re.escape(cname.lower())}\b(?:\s+(?:ke\s+liye|keliye|ko|ka|ke|के\s+लिए|को))?", lower_work)
            if hit:
                customer_name = cname
                if not customer_phone and cust.get("phone") and cust.get("phone") != "N/A":
                    customer_phone = str(cust.get("phone"))
                working = (working[:hit.start()] + " " + working[hit.end():]).strip()
                break

    if customer_name and not customer_phone:
        matched_c = next((c for c in known_customers if str(c.get("name") or "").strip().lower() == customer_name.lower()), None)
        if matched_c and matched_c.get("phone") and matched_c.get("phone") != "N/A":
            customer_phone = str(matched_c.get("phone"))

    # Remove standalone "bill banao" / "make bill" wrappers left around items
    working = re.sub(r"\b(?:make|create)?\s*bill\s*(?:banao|banana|hai)?\b", " ", working, flags=re.IGNORECASE).strip()
    return (customer_name or "Cash Customer"), customer_phone, working


def _parse_locally_with_missing(raw_text: str, catalog: list, check_stock: bool = True):
    text = _normalize_text(raw_text)
    phrases = re.split(r"\s+(?:aur|and|और|तथा|एवं)\s+|[,+&]+", text)
    extracted_items = []
    unavailable_items = []
    sorted_aliases = sorted(ALIASES.items(), key=lambda x: len(x[0]), reverse=True)

    for phrase in phrases:
        phrase = phrase.strip()
        if not phrase:
            continue

        matched_product = _match_product_in_phrase(phrase, catalog, sorted_aliases)
        if not matched_product:
            missing = _extract_unavailable_name(phrase)
            if missing and missing not in unavailable_items:
                unavailable_items.append(missing)
            continue

        avail_stock = float(matched_product.get("stock") or 0)
        if check_stock and avail_stock <= 0:
            pname = matched_product.get("name")
            if pname and pname not in unavailable_items:
                unavailable_items.append(f"{pname} (Out of stock)")
            continue

        unit_price = float(matched_product.get("price", 50))
        prod_unit = (matched_product.get("unit") or "unit").lower()

        qty_match = re.search(
            r"(\d+(?:\.\d+)?)\s*(kg|kilo|kilogram|kilograms|gms?|grams?|g|ltrs?|litres?|liters?|l|ml|packets?|pkts?|packs?|pieces?|pcs?|pc|bottles?|units?|किलोग्राम|किलो|ग्राम|लीटर|मिली|पैकेट|पीस|बोतल)(?=\s|$)",
            phrase,
        )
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
                if prod_unit in ("packet", "piece", "bottle", "unit") and val <= 20:
                    qty = val
                    price = round(qty * unit_price, 2)
                elif val >= 10:
                    price = round(val, 2)
                    qty = round(price / unit_price, 2) if unit_price > 0 else 1.0
                else:
                    qty = val
                    price = round(qty * unit_price, 2)

        if check_stock and qty > avail_stock:
            pname = matched_product.get("name")
            if pname:
                unavailable_items.append(f"{pname} (Only {avail_stock:g} {prod_unit} left)")
            continue

        extracted_items.append({
            "name": matched_product.get("name"),
            "qty": qty,
            "unit": matched_product.get("unit", "kg"),
            "price": price,
        })

    return extracted_items, unavailable_items


def _parse_locally(raw_text: str, catalog: list) -> list:
    items, _ = _parse_locally_with_missing(raw_text, catalog)
    return items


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

    intent = "udhaar_repayment" if has_pay else "udhaar_add"
    customer_name = _extract_customer_name(text, raw_text, known_customers)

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
            "unavailableItems": [],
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
            "unavailableItems": [],
            "totalAmount": amount,
            "speakResponse": f"{customer_name} के ₹{amount} जमा दर्ज कर दूँ?",
        }

    return {
        "cleanedText": raw_text,
        "intent": "udhaar_add",
        "confidence": 96.0,
        "customerName": customer_name,
        "items": [{"name": f"Udhaar Entry ({customer_name})", "qty": 1.0, "unit": "entry", "price": amount}],
        "unavailableItems": [],
        "totalAmount": amount,
        "speakResponse": f"{customer_name} के खाते में ₹{amount} उधार लिख दूँ?",
    }


def _parse_navigation_or_query(raw_text: str, catalog: list, known_customers: list):
    text = _normalize_text(raw_text)
    words = set(re.findall(r"[a-z]+|[\u0900-\u097F]+", text))

    # Conversational / small-talk / miscellaneous questions
    if any(p in text for p in ("what is your name", "your name", "who are you", "tumhara naam", "naam kya", "aapka naam", "तुम्हारा नाम", "आपका नाम", "नाम क्या", "कौन हो")):
        return {
            "cleanedText": raw_text, "intent": "assistant_reply", "confidence": 99.0,
            "customerName": "Chhotu", "items": [], "unavailableItems": [], "totalAmount": 0.0,
            "speakResponse": "मेरा नाम छोटू है! मैं बिल बनाने, स्टॉक देखने और उधार लिखने में आपकी मदद करता हूँ।"
        }
    if words & {"hello", "hi", "hey", "namaste", "नमस्ते", "हेलो"} and len(words) <= 4:
        return {
            "cleanedText": raw_text, "intent": "assistant_reply", "confidence": 99.0,
            "customerName": "Chhotu", "items": [], "unavailableItems": [], "totalAmount": 0.0,
            "speakResponse": "नमस्ते! मैं छोटू हूँ। बताइए क्या बिल या उधार लिखना है?"
        }
    if any(p in text for p in ("how are you", "kaise ho", "kya haal", "कैसे हो", "क्या हाल")):
        return {
            "cleanedText": raw_text, "intent": "assistant_reply", "confidence": 99.0,
            "customerName": "Chhotu", "items": [], "unavailableItems": [], "totalAmount": 0.0,
            "speakResponse": "मैं बिल्कुल ठीक हूँ! बताइए दुकान का क्या काम करना है?"
        }
    if any(p in text for p in ("what can you do", "kya kar sakte", "help", "madad", "मदद")):
        return {
            "cleanedText": raw_text, "intent": "assistant_reply", "confidence": 99.0,
            "customerName": "Chhotu", "items": [], "unavailableItems": [], "totalAmount": 0.0,
            "speakResponse": "आप बोल सकते हैं: '2 kg sugar', '20 ki chini', 'Ramesh ke 200 udhaar', 'Ramesh ne 150 diye', या 'stock dikhao'।"
        }
    if words & {"thanks", "thank", "dhanyavaad", "shukriya", "धन्यवाद", "शुक्रिया"} and len(words) <= 4:
        return {
            "cleanedText": raw_text, "intent": "assistant_reply", "confidence": 99.0,
            "customerName": "Chhotu", "items": [], "unavailableItems": [], "totalAmount": 0.0,
            "speakResponse": "आपका स्वागत है! कोई और काम हो तो बोलिए।"
        }
    if any(w in words for w in ("what", "who", "why", "where", "when", "kaise", "kaun", "क्यों", "कहाँ", "कौन")) and not (words & {"sale", "sales", "bikri", "udhaar", "udhar", "stock", "inventory"}):
        return {
            "cleanedText": raw_text, "intent": "assistant_reply", "confidence": 90.0,
            "customerName": "Chhotu", "items": [], "unavailableItems": [], "totalAmount": 0.0,
            "speakResponse": "मैं छोटू किराना असिस्टेंट हूँ। आइटम ऑर्डर करने के लिए जैसे '2 kg sugar' बोलें।"
        }

    # Navigation intents
    nav_verbs = {"dikhao", "kholo", "open", "show", "go", "switch", "जाओ", "दिखाओ", "खोलो"}
    if words & nav_verbs or any(p in text for p in ("show stock", "open stock", "stock dikhao", "show inventory")):
        if words & {"stock", "inventory", "स्टॉक"}:
            return {
                "cleanedText": raw_text, "intent": "navigate_stock", "confidence": 96.0,
                "customerName": "Cash Customer", "items": [], "unavailableItems": [], "totalAmount": 0.0,
                "speakResponse": "स्टॉक सूची दिखाई जा रही है।"
            }
        if words & {"udhaar", "udhar", "khata", "ledger", "उधार", "खाता"}:
            return {
                "cleanedText": raw_text, "intent": "navigate_udhaar", "confidence": 96.0,
                "customerName": "Cash Customer", "items": [], "unavailableItems": [], "totalAmount": 0.0,
                "speakResponse": "उधार खाता दिखाया जा रहा है।"
            }
        if words & {"orders", "order", "bills", "invoices", "ऑर्डर", "बिल"}:
            return {
                "cleanedText": raw_text, "intent": "navigate_orders", "confidence": 96.0,
                "customerName": "Cash Customer", "items": [], "unavailableItems": [], "totalAmount": 0.0,
                "speakResponse": "ऑर्डर और बिल दिखाए जा रहे हैं।"
            }
        if words & {"billing", "cart", "बिलिंग"}:
            return {
                "cleanedText": raw_text, "intent": "navigate_billing", "confidence": 96.0,
                "customerName": "Cash Customer", "items": [], "unavailableItems": [], "totalAmount": 0.0,
                "speakResponse": "बिलिंग स्क्रीन खोली जा रही है।"
            }

    # Query intents
    query_words = {"kitna", "kitni", "total", "balance", "status", "batao", "how", "what", "कितना", "कितनी", "बताओ", "कुल"}
    if words & query_words:
        if words & {"sale", "sales", "bikri", "kamai", "बिक्री", "कमाई"}:
            return {
                "cleanedText": raw_text, "intent": "query_sales", "confidence": 96.0,
                "customerName": "Cash Customer", "items": [], "unavailableItems": [], "totalAmount": 0.0,
                "speakResponse": "आज की बिक्री की जानकारी दिखा रहा हूँ।"
            }
        if words & {"udhaar", "udhar", "bakaya", "baaki", "baki", "khata", "उधार", "बकाया", "बाकी"}:
            customer_name = _extract_customer_name(text, raw_text, known_customers)
            if customer_name == "Walk-in Customer":
                customer_name = "ALL"
            return {
                "cleanedText": raw_text, "intent": "query_udhaar", "confidence": 96.0,
                "customerName": customer_name, "items": [], "unavailableItems": [], "totalAmount": 0.0,
                "speakResponse": f"{customer_name} के उधार की जानकारी दिखा रहा हूँ।"
            }

    # Stock addition / restock intent
    stock_add_words = {"restock", "stock", "स्टॉक"}
    add_verbs = {"add", "daalo", "dalo", "badhao", "jodo", "डालो", "जोड़ो", "बढ़ाओ", "आया", "आए"}
    if (words & stock_add_words and words & add_verbs) or "restock" in words:
        items, missing = _parse_locally_with_missing(raw_text, catalog, check_stock=False)
        if items:
            total_calc = round(sum(it["price"] for it in items), 2)
            return {
                "cleanedText": raw_text,
                "intent": "stock_addition",
                "confidence": 96.0,
                "customerName": "Stock Restock",
                "items": items,
                "unavailableItems": missing,
                "totalAmount": total_calc,
                "speakResponse": f"स्टॉक में {len(items)} आइटम जोड़ दूँ?",
            }

    return None


def _load_shop_voice_context(shop_id: str, client_catalog: Optional[list] = None):
    from app.api.endpoints.inventory import get_shop_store

    catalog = list(client_catalog) if client_catalog else []
    known_customers = []
    supabase = _get_client()
    if supabase:
        if not catalog:
            try:
                response = supabase.table("products").select("*").eq("shop_id", shop_id).execute()
                catalog = response.data or []
            except Exception:
                catalog = []
        try:
            cust_res = supabase.table("customers").select("*").eq("shop_id", shop_id).execute()
            known_customers = cust_res.data or []
        except Exception:
            known_customers = []
    else:
        store = get_shop_store(shop_id)
        if not catalog:
            catalog = store["products"]
        known_customers = store["customers"]

    if not catalog:
        catalog = DEFAULT_CATALOG
    return catalog, known_customers


async def _run_voice_pipeline(raw_text: str, catalog: list, known_customers: list, allow_gemini: bool = True):
    nav_or_query = _parse_navigation_or_query(raw_text, catalog, known_customers)
    if nav_or_query:
        return nav_or_query

    udhaar_result = _parse_udhaar(raw_text, catalog, known_customers)
    if udhaar_result and (udhaar_result["totalAmount"] > 0 or udhaar_result["intent"] == "udhaar_repayment"):
        matched_c = next((c for c in known_customers if str(c.get("name") or "").lower() == str(udhaar_result.get("customerName") or "").lower()), None)
        udhaar_result["customerPhone"] = str(matched_c.get("phone") or "") if matched_c and matched_c.get("phone") != "N/A" else ""
        return udhaar_result

    cust_name, cust_phone, item_text = _extract_billing_customer(raw_text, catalog, known_customers)
    local_items, missing_items = _parse_locally_with_missing(item_text or raw_text, catalog, check_stock=True)
    if local_items:
        total_calc = round(sum(it["price"] for it in local_items), 2)
        if cust_name != "Cash Customer":
            speak_msg = f"{cust_name} का बिल ₹{total_calc} का है। बना दूँ?"
        else:
            speak_msg = f"आपका बिल ₹{total_calc} का है। बना दूँ?"
        if missing_items:
            speak_msg = f"उपलब्ध सामान का बिल ₹{total_calc} का है। {', '.join(missing_items)} स्टॉक में नहीं है।"
        return {
            "cleanedText": raw_text,
            "intent": "billing",
            "confidence": 96.0,
            "customerName": cust_name,
            "customerPhone": cust_phone,
            "items": local_items,
            "unavailableItems": missing_items,
            "totalAmount": total_calc,
            "speakResponse": speak_msg,
        }

    if missing_items:
        return {
            "cleanedText": raw_text,
            "intent": "unavailable",
            "confidence": 92.0,
            "customerName": cust_name,
            "customerPhone": cust_phone,
            "items": [],
            "unavailableItems": missing_items,
            "totalAmount": 0.0,
            "speakResponse": f"माफ़ कीजिए, {', '.join(missing_items)} अभी हमारी इन्वेंट्री में उपलब्ध नहीं है।",
        }

    if allow_gemini and settings.GEMINI_API_KEY:
        try:
            catalog_summary = "; ".join(
                [f"{p.get('name', 'Item')} (Price: ₹{p.get('price', 0)}/{p.get('unit', 'unit')})" for p in catalog]
            )
            prompt = f"""You are Chhotu, a Kirana Store assistant. Input: "{raw_text}". Catalog: {catalog_summary}.
            Rules:
            - Extract the spoken customer name into "customerName" if mentioned (e.g. "Priya ke liye...", "bill for Rahul"), otherwise "Cash Customer".
            - Extract any spoken 10-digit customer phone number into "customerPhone", otherwise "".
            - Only add items that exist in the catalog into "items". Put requested items NOT in the catalog into "unavailableItems".
            - If the input is a general question or random chat, set intent="assistant_reply", items=[], totalAmount=0, and give a helpful Hindi reply in speakResponse.
            - NEVER invent dummy items or fake amounts like 40.
            Return ONLY valid JSON:
            {{
              "cleanedText": "{raw_text}",
              "intent": "billing",
              "confidence": 95.0,
              "customerName": "Cash Customer",
              "customerPhone": "",
              "items": [],
              "unavailableItems": [],
              "totalAmount": 0.0,
              "speakResponse": "string"
            }}"""
            ai_raw = await call_gemini_async(prompt)
            clean_json = ai_raw.replace("```json", "").replace("```", "").strip()
            parsed = json.loads(clean_json)
            parsed.setdefault("unavailableItems", [])
            parsed.setdefault("customerPhone", cust_phone or "")
            if (not parsed.get("customerName") or parsed.get("customerName") == "Cash Customer") and cust_name != "Cash Customer":
                parsed["customerName"] = cust_name
            return parsed
        except Exception as e:
            logger.warning("Gemini fallback skipped: %s", e)

    return {
        "cleanedText": raw_text,
        "intent": "unknown",
        "confidence": 50.0,
        "customerName": cust_name,
        "customerPhone": cust_phone,
        "items": [],
        "unavailableItems": [],
        "totalAmount": 0.0,
        "speakResponse": "समझ नहीं आया। कृपया आइटम और मात्रा बोलें, जैसे '2 kg sugar' या '20 ki chini'।",
    }


@router.post("/parse-voice", response_model=ParseResponse, dependencies=[Depends(rate_limit("voice_parse", 40, 60))])
async def ai_parse_voice(
    req: VoiceParseRequest,
    current_user: Optional[dict] = Depends(get_optional_user),
):
    shop_id = (current_user or {}).get("shopId") or req.shop_id or "shop_01"
    catalog, known_customers = _load_shop_voice_context(shop_id, req.catalog)
    return await _run_voice_pipeline(req.raw_text, catalog, known_customers, allow_gemini=bool(current_user))


@router.post("/parse-audio", response_model=ParseResponse, dependencies=[Depends(rate_limit("voice_audio", 20, 60))])
async def ai_parse_audio(
    file: UploadFile = File(...),
    language: str = Form("hi-IN"),
    shop_id: Optional[str] = Form(None),
    current_user: dict = Depends(get_current_user),
):
    """Cross-browser audio upload fallback (for iOS Safari / Firefox lacking Web SpeechRecognition)."""
    if not settings.GEMINI_API_KEY:
        return {
            "cleanedText": "",
            "intent": "unknown",
            "confidence": 0.0,
            "customerName": "Cash Customer",
            "items": [],
            "unavailableItems": [],
            "totalAmount": 0.0,
            "speakResponse": "GEMINI_API_KEY not set for recorded audio transcription. Please use text entry or Chrome voice.",
        }

    audio_bytes = await file.read()
    transcript = await transcribe_audio_with_gemini(audio_bytes, file.content_type or "audio/webm", language)
    if not transcript:
        return {
            "cleanedText": "",
            "intent": "unknown",
            "confidence": 0.0,
            "customerName": "Cash Customer",
            "items": [],
            "unavailableItems": [],
            "totalAmount": 0.0,
            "speakResponse": "ऑडियो साफ सुनाई नहीं दिया। कृपया दोबारा बोलें या टाइप करें।",
        }

    resolved_shop = (current_user or {}).get("shopId") or shop_id or "shop_01"
    catalog, known_customers = _load_shop_voice_context(resolved_shop)
    return await _run_voice_pipeline(transcript, catalog, known_customers)
