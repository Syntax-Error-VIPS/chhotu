const DEV_MAP = { "०": "0", "१": "1", "२": "2", "३": "3", "४": "4", "५": "5", "६": "6", "७": "7", "८": "8", "९": "9" };

const WORD_NUMBERS = {
  half: "0.5", aadha: "0.5", adha: "0.5", आधा: "0.5", आधी: "0.5",
  quarter: "0.25", paav: "0.25", pao: "0.25", पाव: "0.25",
  dedh: "1.5", डेढ़: "1.5", dhai: "2.5", ढाई: "2.5",
  one: "1", ek: "1", एक: "1", two: "2", do: "2", दो: "2",
  three: "3", teen: "3", तीन: "3", four: "4", char: "4", चार: "4",
  five: "5", paanch: "5", panch: "5", पांच: "5", पाँच: "5",
  six: "6", chhe: "6", che: "6", छह: "6", seven: "7", saat: "7", सात: "7",
  eight: "8", aath: "8", आठ: "8", nine: "9", nau: "9", नौ: "9",
  ten: "10", das: "10", दस: "10", eleven: "11", gyarah: "11", ग्यारह: "11",
  twelve: "12", barah: "12", बारह: "12", fifteen: "15", pandrah: "15", पंद्रह: "15",
  twenty: "20", bees: "20", beees: "20", बीस: "20",
  "twenty five": "25", pachis: "25", pachees: "25", पच्चीस: "25",
  thirty: "30", tees: "30", तीस: "30",
  forty: "40", chalis: "40", chaalis: "40", चालीस: "40",
  fifty: "50", pachas: "50", pachaas: "50", पचास: "50",
  sixty: "60", saath: "60", साठ: "60",
  seventy: "70", sattar: "70", सत्तर: "70",
  eighty: "80", assi: "80", अस्सी: "80",
  ninety: "90", nabbe: "90", नब्बे: "90",
  hundred: "100", sau: "100", सौ: "100",
  "two hundred": "200", "do sau": "200", "दो सौ": "200",
  "five hundred": "500", "paanch sau": "500", "panch sau": "500", "पांच सौ": "500"
};

const ALIAS_LIST = [
  ["mustard oil", "Mustard Oil"], ["sarson", "Mustard Oil"], ["sarso", "Mustard Oil"], ["सरसों का तेल", "Mustard Oil"], ["सरसों", "Mustard Oil"],
  ["cooking oil", "Cooking Oil"], ["refined", "Cooking Oil"], ["tel", "Cooking Oil"], ["oil", "Cooking Oil"], ["तेल", "Cooking Oil"],
  ["toor dal", "Toor Dal"], ["arhar", "Toor Dal"], ["तूर दाल", "Toor Dal"],
  ["moong dal", "Moong Dal"], ["moong", "Moong Dal"], ["मूंग दाल", "Moong Dal"], ["मूंग", "Moong Dal"],
  ["dal", "Toor Dal"], ["दाल", "Toor Dal"],
  ["basmati", "Basmati Rice"], ["chawal", "Basmati Rice"], ["rice", "Basmati Rice"], ["चावल", "Basmati Rice"],
  ["tea leaves", "Tea Leaves"], ["chaipatti", "Tea Leaves"], ["chai", "Tea Leaves"], ["tea", "Tea Leaves"], ["चाय पत्ती", "Tea Leaves"], ["चाय", "Tea Leaves"],
  ["toothpaste", "Toothpaste"], ["colgate", "Toothpaste"], ["manjan", "Toothpaste"], ["paste", "Toothpaste"], ["कोलगेट", "Toothpaste"],
  ["parle-g", "Parle-G"], ["parle", "Parle-G"], ["biscuit", "Parle-G"], ["बिस्कुट", "Parle-G"],
  ["kurkure", "Kurkure"], ["कुरकुरे", "Kurkure"],
  ["sugar", "Sugar"], ["shakkar", "Sugar"], ["cheeni", "Sugar"], ["chini", "Sugar"], ["चीनी", "Sugar"], ["शक्कर", "Sugar"], ["शुगर", "Sugar"],
  ["atta", "Atta"], ["aata", "Atta"], ["gehu", "Atta"], ["flour", "Atta"], ["आटा", "Atta"],
  ["salt", "Salt"], ["namak", "Salt"], ["noon", "Salt"], ["नमक", "Salt"],
  ["soaps", "Soaps"], ["soap", "Soaps"], ["sabun", "Soaps"], ["साबुन", "Soaps"],
  ["milk", "Milk"], ["doodh", "Milk"], ["दूध", "Milk"],
  ["bread", "Bread"], ["ब्रेड", "Bread"],
  ["butter", "Butter"], ["makkhan", "Butter"], ["मक्खन", "Butter"],
  ["maggi", "Maggi"], ["noodles", "Maggi"], ["मैगी", "Maggi"],
  ["detergent", "Detergent"], ["surf", "Detergent"], ["सर्फ", "Detergent"],
  ["shampoo", "Shampoo"], ["शैम्पू", "Shampoo"],
  ["besan", "Besan"], ["बेसन", "Besan"]
];

const FUZZY_SAFE_ALIASES = [
  ["kurkure", "Kurkure"], ["sugar", "Sugar"], ["shakkar", "Sugar"], ["cheeni", "Sugar"],
  ["chawal", "Basmati Rice"], ["basmati", "Basmati Rice"], ["toothpaste", "Toothpaste"],
  ["colgate", "Toothpaste"], ["manjan", "Toothpaste"], ["detergent", "Detergent"],
  ["shampoo", "Shampoo"], ["biscuit", "Parle-G"], ["maggi", "Maggi"], ["butter", "Butter"],
  ["mustard", "Mustard Oil"], ["besan", "Besan"], ["namak", "Salt"], ["sarson", "Mustard Oil"]
];

const FILLER_TOKENS = new Set([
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
  "रुपये", "रुपए", "रुपया"
]);

const NON_PRODUCT_WORDS = new Set([
  "what", "who", "when", "where", "why", "how", "name", "chhotu", "hello", "hii", "hey",
  "namaste", "thanks", "thank", "good", "morning", "evening", "night", "bye", "okay", "ok",
  "price", "rate", "cost", "stock", "available", "inventory", "udhaar", "khata", "pasta",
  "paneer", "pizza", "burger", "coffee", "coke", "pepsi", "chocolate", "soup", "noodle"
]);

const UDHAAR_ADD_WORDS = new Set(["udhaar", "udhar", "bakaya", "baki", "baaki", "credit", "khata", "likho", "likh", "उधार", "बकाया", "बाकी", "खाता", "खाते", "लिखो", "लिख"]);
const UDHAAR_PAY_WORDS = new Set(["paid", "pay", "repay", "repayment", "payment", "settle", "settled", "clear", "cleared", "jama", "wapas", "vapas", "chuka", "chukaya", "chukta", "diye", "diya", "received", "दिए", "दिया", "जमा", "वापस", "चुकाया", "चुकता", "आए", "मिले", "मिला"]);

export function normalizeVoiceText(rawText) {
  let txt = String(rawText || "").toLowerCase().replace(/[०-९]/g, ch => DEV_MAP[ch] || ch);
  Object.entries(WORD_NUMBERS)
    .sort((a, b) => b[0].length - a[0].length)
    .forEach(([word, digit]) => {
      const isAscii = /^[\x00-\x7F]+$/.test(word);
      const rx = isAscii
        ? new RegExp(`\\b${word}\\b`, "g")
        : new RegExp(`(^|\\s)${word}(?=\\s|$)`, "g");
      txt = txt.replace(rx, (m, p1 = "") => (isAscii ? digit : `${p1}${digit}`));
    });
  return txt;
}

function extractCustomerName(normalizedText, rawText, customers = []) {
  for (const c of customers) {
    if (c.name && new RegExp(`\\b${c.name.toLowerCase()}\\b`).test(rawText.toLowerCase())) {
      return c.name;
    }
  }
  const stopWords = new Set([
    ...UDHAAR_ADD_WORDS, ...UDHAAR_PAY_WORDS,
    "ka", "ke", "ki", "ko", "ne", "se", "me", "mein", "par", "pe", "naam", "account",
    "rs", "rupees", "rupaye", "rupaiye", "inr", "for", "from", "to", "by", "of", "the",
    "new", "previous", "old", "amount", "balance", "bill", "do", "karo", "de", "kar",
    "kitna", "kitni", "batao", "hai", "kya",
    "का", "के", "की", "को", "ने", "से", "में", "पर", "नाम", "रुपये", "रुपए", "रुपया",
    "करो", "दो", "दे", "दी", "ले", "गया", "गए", "हुआ", "है", "नया", "पुराना", "पिछला",
    "कितना", "कितनी", "बताओ"
  ]);
  const tokens = normalizedText
    .replace(/[₹\d.,]+/g, " ")
    .split(/\s+/)
    .map(t => t.replace(/[-:;!?]/g, ""))
    .filter(t => t && !stopWords.has(t));
  if (tokens.length > 0) {
    return tokens.slice(0, 2).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
  }
  return "Walk-in Customer";
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (a.length < b.length) [a, b] = [b, a];
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr.push(Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost));
    }
    prev = curr;
  }
  return prev[b.length];
}

function matchProductInPhrase(phrase, products = []) {
  for (const [alias, name] of ALIAS_LIST) {
    const isAscii = /^[\x00-\x7F]+$/.test(alias);
    const hit = isAscii ? new RegExp(`\\b${alias.replace("-", "\\-")}\\b`).test(phrase) : phrase.includes(alias);
    if (hit) {
      const found = products.find(p => p.name.toLowerCase() === name.toLowerCase());
      if (found) return found;
    }
  }

  for (const p of products) {
    const pname = (p.name || "").trim().toLowerCase();
    const hname = (p.hindi_name || "").trim().toLowerCase();
    if (pname) {
      const hit = /^[\x00-\x7F]+$/.test(pname) ? new RegExp(`\\b${pname.replace("-", "\\-")}\\b`).test(phrase) : phrase.includes(pname);
      if (hit) return p;
    }
    if (hname) {
      for (const part of hname.split(/[/,]+/)) {
        const clean = part.trim();
        if (clean && phrase.includes(clean)) return p;
      }
    }
  }

  const phraseTokens = (phrase.match(/[a-z]+/g) || []).filter(
    t => t.length >= 5 && !NON_PRODUCT_WORDS.has(t) && !FILLER_TOKENS.has(t)
  );
  const candidates = [...FUZZY_SAFE_ALIASES];
  for (const p of products) {
    const pname = (p.name || "").trim().toLowerCase();
    if (/^[\x00-\x7F]+$/.test(pname) && pname.length >= 5) {
      candidates.push([pname, p.name]);
    }
  }

  let bestProd = null;
  let bestDist = 3;
  for (const tok of phraseTokens) {
    for (const [candKey, prodName] of candidates) {
      if (Math.abs(tok.length - candKey.length) > 2) continue;
      const d = levenshtein(tok, candKey);
      const maxAllowed = candKey.length <= 6 ? 1 : 2;
      if (d <= maxAllowed && d < bestDist) {
        const found = products.find(p => p.name.toLowerCase() === prodName.toLowerCase());
        if (found) {
          bestDist = d;
          bestProd = found;
        }
      }
    }
  }
  return bestProd;
}

function extractUnavailableName(phrase) {
  const words = phrase
    .replace(/[₹\d.,?!]+/g, " ")
    .trim()
    .split(/\s+/)
    .map(w => w.replace(/^[-:;!?.,]+|[-:;!?.,]+$/g, ""))
    .filter(w => w && !FILLER_TOKENS.has(w));
  if (words.length === 0) return null;
  if (words.length > 3 && words.some(w => ["what", "who", "how", "why", "where", "when", "kya", "kaun", "kaise"].includes(w))) {
    return null;
  }
  return words.slice(0, 3).map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

function buildProtectedWords(products = []) {
  const protectedSet = new Set([
    ...FILLER_TOKENS,
    ...NON_PRODUCT_WORDS,
    ...UDHAAR_ADD_WORDS,
    ...UDHAAR_PAY_WORDS,
    "order", "items", "item", "rupaye", "rupees", "cash", "upi", "mr", "mrs", "ms", "shri"
  ]);
  for (const k of Object.keys(WORD_NUMBERS)) {
    k.split(/\s+/).forEach(w => protectedSet.add(w.toLowerCase()));
  }
  for (const [alias] of ALIAS_LIST) {
    alias.split(/\s+/).forEach(w => protectedSet.add(w.toLowerCase()));
  }
  for (const p of products) {
    for (const field of [p.name, p.hindi_name]) {
      String(field || "").toLowerCase().split(/[\s/,]+/).forEach(w => {
        if (w.trim()) protectedSet.add(w.trim());
      });
    }
  }
  return protectedSet;
}

function extractBillingCustomer(rawText, products = [], customers = []) {
  let working = String(rawText || "").replace(/[०-९]/g, ch => DEV_MAP[ch] || ch).trim();
  let customerPhone = "";

  const phoneMatch = working.match(/(?:(?:phone|mobile|mob|number|no\.?|फोन|नंबर)\s*[:\-]?\s*)?(?:^|[^\d])([6-9]\d{9})(?!\d)/i);
  if (phoneMatch) {
    customerPhone = phoneMatch[1];
    working = working.replace(phoneMatch[0], " ").trim();
  }

  const protectedSet = buildProtectedWords(products);
  const isValidName = (cand) => {
    const parts = cand.trim().split(/\s+/).map(t => t.replace(/^[-:;!?.,]+|[-:;!?.,]+$/g, "")).filter(Boolean);
    if (parts.length === 0) return [];
    for (const p of parts) {
      if (/\d/.test(p)) return [];
      if (protectedSet.has(p.toLowerCase())) return [];
    }
    return parts.slice(0, 2);
  };
  const fmtName = (parts) => parts.map(w => (/^[\x00-\x7F]+$/.test(w) ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w)).join(" ");

  let customerName = "";

  const mHi = working.match(/(?:^|\s)(?:(?:mr|mrs|ms|shri)\.?\s+)?([a-zA-Z\u0900-\u097F]+(?:\s+[a-zA-Z\u0900-\u097F]+)?)\s+(?:ke\s+liye|ke\s+naam|keliye|ka\s+bill|ki\s+bill|ke\s+bill|ko|के\s+लिए|के\s+नाम|का\s+बिल|की\s+बिल|को)(?=\s|$)/i);
  if (mHi) {
    const valid = isValidName(mHi[1]);
    if (valid.length) {
      customerName = fmtName(valid);
      working = (working.slice(0, mHi.index) + " " + working.slice(mHi.index + mHi[0].length)).trim();
    }
  }

  if (!customerName) {
    const mEn = working.match(/(?:^|\s)(?:(?:make|create|prepare)\s+)?(?:a\s+)?(?:(?:bill|invoice)\s+)?(?:for|to|customer(?:\s+name)?|naam|name)\s*[:\-]?\s*([a-zA-Z\u0900-\u097F]+(?:\s+[a-zA-Z\u0900-\u097F]+)?)(?=\s+(?:\d|half|one|ek|two|do|three|teen|four|char|five|paanch|aur|and|$))/i);
    if (mEn) {
      const valid = isValidName(mEn[1]);
      if (valid.length) {
        customerName = fmtName(valid);
        working = (working.slice(0, mEn.index) + " " + working.slice(mEn.index + mEn[0].length)).trim();
      }
    }
  }

  if (!customerName) {
    const mTrail = working.match(/(?:\s+(?:bill\s+)?(?:for|ke\s+liye|keliye|के\s+लिए)\s+)([a-zA-Z\u0900-\u097F]+(?:\s+[a-zA-Z\u0900-\u097F]+)?)\s*$/i);
    if (mTrail) {
      const valid = isValidName(mTrail[1]);
      if (valid.length) {
        customerName = fmtName(valid);
        working = working.slice(0, mTrail.index).trim();
      }
    }
  }

  if (!customerName && Array.isArray(customers)) {
    const lowerWork = working.toLowerCase();
    const sortedCusts = [...customers].sort((a, b) => String(b.name || "").length - String(a.name || "").length);
    for (const c of sortedCusts) {
      const cname = String(c.name || "").trim();
      if (!cname || cname.toLowerCase() === "cash customer") continue;
      const escaped = cname.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(`(?:\\b(?:for|to|customer)\\s+)?\\b${escaped}\\b(?:\\s+(?:ke\\s+liye|keliye|ko|ka|ke|के\\s+लिए|को))?`);
      const hit = lowerWork.match(rx);
      if (hit) {
        customerName = cname;
        if (!customerPhone && c.phone && c.phone !== "N/A") customerPhone = String(c.phone);
        working = (working.slice(0, hit.index) + " " + working.slice(hit.index + hit[0].length)).trim();
        break;
      }
    }
  }

  if (customerName && !customerPhone && Array.isArray(customers)) {
    const matched = customers.find(c => String(c.name || "").trim().toLowerCase() === customerName.toLowerCase());
    if (matched?.phone && matched.phone !== "N/A") customerPhone = String(matched.phone);
  }

  working = working.replace(/\b(?:make|create)?\s*bill\s*(?:banao|banana|hai)?\b/gi, " ").trim();
  return {
    customerName: customerName || "Cash Customer",
    customerPhone,
    cleanedForItems: working
  };
}

function parseCatalogItemsWithMissing(normalizedText, products = [], checkStock = true) {
  const phrases = normalizedText.split(/\s+(?:aur|and|और|तथा)\s+|[,+&]+/).map(s => s.trim()).filter(Boolean);
  const items = [];
  const unavailableItems = [];

  for (const phrase of phrases) {
    const prod = matchProductInPhrase(phrase, products);
    if (!prod) {
      const missing = extractUnavailableName(phrase);
      if (missing && !unavailableItems.includes(missing)) {
        unavailableItems.push(missing);
      }
      continue;
    }

    const availStock = Number(prod.stock ?? 0);
    if (checkStock && availStock <= 0) {
      const label = `${prod.name} (Out of stock)`;
      if (!unavailableItems.includes(label)) unavailableItems.push(label);
      continue;
    }

    const unitPrice = Number(prod.price || 50);
    const prodUnit = (prod.unit || "unit").toLowerCase();
    const qtyMatch = phrase.match(/(\d+(?:\.\d+)?)\s*(kg|kilo|kilogram|gms?|grams?|g|ltrs?|litres?|liters?|l|ml|packets?|pkts?|packs?|pieces?|pcs?|pc|bottles?|किलोग्राम|किलो|ग्राम|लीटर|मिली|पैकेट|पीस|बोतल)(?=\s|$)/);
    const priceSuffix = phrase.match(/(\d+(?:\.\d+)?)\s*(?:ki|ka|ke|rs\.?|rupees?|rupaye|की|का|के|रुपये|रुपए)(?=\s|$)/);
    const pricePrefix = phrase.match(/(?:₹|rs\.?)\s*(\d+(?:\.\d+)?)/);

    let qty = 1;
    let price = unitPrice;
    if (qtyMatch) {
      const rawQty = parseFloat(qtyMatch[1]);
      const u = qtyMatch[2];
      if (["g", "gm", "gms", "gram", "grams", "ग्राम"].includes(u) && prodUnit === "kg") {
        qty = Number((rawQty / 1000).toFixed(3));
      } else if (["ml", "मिली"].includes(u) && prodUnit.startsWith("lit")) {
        qty = Number((rawQty / 1000).toFixed(3));
      } else {
        qty = rawQty;
      }
      price = Number((qty * unitPrice).toFixed(2));
    } else if (priceSuffix || pricePrefix) {
      const amt = parseFloat((priceSuffix || pricePrefix)[1]);
      price = Number(amt.toFixed(2));
      qty = unitPrice > 0 ? Number((price / unitPrice).toFixed(2)) : 1;
    } else {
      const nums = phrase.match(/\d+(?:\.\d+)?/g);
      if (nums) {
        const val = parseFloat(nums[0]);
        if (["packet", "piece", "bottle", "unit"].includes(prodUnit) && val <= 20) {
          qty = val;
          price = Number((qty * unitPrice).toFixed(2));
        } else if (val >= 10) {
          price = Number(val.toFixed(2));
          qty = unitPrice > 0 ? Number((price / unitPrice).toFixed(2)) : 1;
        } else {
          qty = val;
          price = Number((qty * unitPrice).toFixed(2));
        }
      }
    }
    if (checkStock && prod.stock != null && qty > availStock) {
      const label = `${prod.name} (Only ${availStock} ${prod.unit || "unit"} left)`;
      if (!unavailableItems.includes(label)) unavailableItems.push(label);
      continue;
    }
    items.push({ name: prod.name, qty, unit: prod.unit, price });
  }
  return { items, unavailableItems };
}

export function parseVoiceLocally(rawText, products = [], customers = []) {
  const txt = normalizeVoiceText(rawText);
  const tokens = txt.match(/[a-z]+|[\u0900-\u097F]+/g) || [];
  const wordSet = new Set(tokens);

  // 1. Miscellaneous / conversational inputs
  if (["what is your name", "your name", "who are you", "tumhara naam", "naam kya", "aapka naam", "तुम्हारा नाम", "आपका नाम", "नाम क्या", "कौन हो"].some(p => txt.includes(p))) {
    return {
      cleanedText: rawText, intent: "assistant_reply", confidence: 99, customerName: "Chhotu",
      items: [], unavailableItems: [], totalAmount: 0,
      speakResponse: "मेरा नाम छोटू है! मैं बिल बनाने, स्टॉक देखने और उधार लिखने में आपकी मदद करता हूँ।"
    };
  }
  if (["hello", "hi", "hey", "namaste", "नमस्ते", "हेलो"].some(w => wordSet.has(w)) && tokens.length <= 4) {
    return {
      cleanedText: rawText, intent: "assistant_reply", confidence: 99, customerName: "Chhotu",
      items: [], unavailableItems: [], totalAmount: 0,
      speakResponse: "नमस्ते! मैं छोटू हूँ। बताइए क्या बिल या उधार लिखना है?"
    };
  }
  if (["how are you", "kaise ho", "kya haal", "कैसे हो", "क्या हाल"].some(p => txt.includes(p))) {
    return {
      cleanedText: rawText, intent: "assistant_reply", confidence: 99, customerName: "Chhotu",
      items: [], unavailableItems: [], totalAmount: 0,
      speakResponse: "मैं बिल्कुल ठीक हूँ! बताइए दुकान का क्या काम करना है?"
    };
  }
  if (["what can you do", "kya kar sakte", "help", "madad", "मदद"].some(p => txt.includes(p))) {
    return {
      cleanedText: rawText, intent: "assistant_reply", confidence: 99, customerName: "Chhotu",
      items: [], unavailableItems: [], totalAmount: 0,
      speakResponse: "आप बोल सकते हैं: '2 kg sugar', '20 ki chini', 'Ramesh ke 200 udhaar', 'Ramesh ne 150 diye', या 'stock dikhao'।"
    };
  }
  if (["thanks", "thank", "dhanyavaad", "shukriya", "धन्यवाद", "शुक्रिया"].some(w => wordSet.has(w)) && tokens.length <= 4) {
    return {
      cleanedText: rawText, intent: "assistant_reply", confidence: 99, customerName: "Chhotu",
      items: [], unavailableItems: [], totalAmount: 0,
      speakResponse: "आपका स्वागत है! कोई और काम हो तो बोलिए।"
    };
  }
  const hasQuestionWord = ["what", "who", "why", "where", "when", "kaise", "kaun", "क्यों", "कहाँ", "कौन"].some(w => wordSet.has(w));
  const hasBusinessWord = ["sale", "sales", "bikri", "udhaar", "udhar", "stock", "inventory"].some(w => wordSet.has(w));
  if (hasQuestionWord && !hasBusinessWord) {
    return {
      cleanedText: rawText, intent: "assistant_reply", confidence: 90, customerName: "Chhotu",
      items: [], unavailableItems: [], totalAmount: 0,
      speakResponse: "मैं छोटू किराना असिस्टेंट हूँ। आइटम ऑर्डर करने के लिए जैसे '2 kg sugar' बोलें।"
    };
  }

  // 2. Navigation intents
  const hasNavVerb = ["dikhao", "kholo", "open", "show", "go", "switch", "जाओ", "दिखाओ", "खोलो"].some(w => wordSet.has(w));
  if (hasNavVerb) {
    if (["stock", "inventory", "स्टॉक"].some(w => wordSet.has(w))) {
      return { cleanedText: rawText, intent: "navigate_stock", confidence: 96, customerName: "Cash Customer", items: [], unavailableItems: [], totalAmount: 0, speakResponse: "स्टॉक सूची दिखाई जा रही है।" };
    }
    if (["udhaar", "udhar", "khata", "ledger", "उधार", "खाता"].some(w => wordSet.has(w))) {
      return { cleanedText: rawText, intent: "navigate_udhaar", confidence: 96, customerName: "Cash Customer", items: [], unavailableItems: [], totalAmount: 0, speakResponse: "उधार खाता दिखाया जा रहा है।" };
    }
    if (["orders", "order", "bills", "invoices", "ऑर्डर", "बिल"].some(w => wordSet.has(w))) {
      return { cleanedText: rawText, intent: "navigate_orders", confidence: 96, customerName: "Cash Customer", items: [], unavailableItems: [], totalAmount: 0, speakResponse: "ऑर्डर और बिल दिखाए जा रहे हैं।" };
    }
    if (["billing", "cart", "बिलिंग"].some(w => wordSet.has(w))) {
      return { cleanedText: rawText, intent: "navigate_billing", confidence: 96, customerName: "Cash Customer", items: [], unavailableItems: [], totalAmount: 0, speakResponse: "बिलिंग स्क्रीन खोली जा रही है।" };
    }
  }

  // 3. Query intents
  const hasQuery = ["kitna", "kitni", "total", "balance", "status", "batao", "how", "what", "कितना", "कितनी", "बताओ", "कुल"].some(w => wordSet.has(w));
  if (hasQuery) {
    if (["sale", "sales", "bikri", "kamai", "बिक्री", "कमाई"].some(w => wordSet.has(w))) {
      return { cleanedText: rawText, intent: "query_sales", confidence: 96, customerName: "Cash Customer", items: [], unavailableItems: [], totalAmount: 0, speakResponse: "आज की बिक्री की जानकारी दिखा रहा हूँ।" };
    }
    if (["udhaar", "udhar", "bakaya", "baaki", "baki", "khata", "उधार", "बकाया", "बाकी"].some(w => wordSet.has(w))) {
      let customerName = extractCustomerName(txt, rawText, customers);
      if (customerName === "Walk-in Customer") customerName = "ALL";
      return { cleanedText: rawText, intent: "query_udhaar", confidence: 96, customerName, items: [], unavailableItems: [], totalAmount: 0, speakResponse: `${customerName} के उधार की जानकारी दिखा रहा हूँ।` };
    }
  }

  // 4. Stock addition intent
  const hasStockWord = wordSet.has("restock") || wordSet.has("stock") || wordSet.has("स्टॉक");
  const hasAddVerb = ["add", "daalo", "dalo", "badhao", "jodo", "डालो", "जोड़ो", "बढ़ाओ", "आया", "आए"].some(w => wordSet.has(w));
  if ((hasStockWord && hasAddVerb) || wordSet.has("restock")) {
    const { items, unavailableItems } = parseCatalogItemsWithMissing(txt, products, false);
    if (items.length > 0) {
      const totalAmount = Number(items.reduce((s, it) => s + it.price, 0).toFixed(2));
      return { cleanedText: rawText, intent: "stock_addition", confidence: 96, customerName: "Stock Restock", items, unavailableItems, totalAmount, speakResponse: `स्टॉक में ${items.length} आइटम जोड़ दूँ?` };
    }
  }

  // 5. Udhaar add / repayment intents
  const hasPay = tokens.some(t => UDHAAR_PAY_WORDS.has(t));
  const hasAdd = tokens.some(t => UDHAAR_ADD_WORDS.has(t));

  if (hasPay || hasAdd) {
    const intent = hasPay ? "udhaar_repayment" : "udhaar_add";
    const customerName = extractCustomerName(txt, rawText, customers);
    const { items, unavailableItems } = intent === "udhaar_add" ? parseCatalogItemsWithMissing(txt, products) : { items: [], unavailableItems: [] };
    const totalAmount = Number(items.reduce((s, it) => s + it.price, 0).toFixed(2));

    if (intent === "udhaar_add" && items.length > 0) {
      return {
        cleanedText: rawText,
        intent: "udhaar_add",
        confidence: 96,
        customerName,
        items,
        unavailableItems,
        totalAmount,
        speakResponse: `${customerName} के खाते में ₹${totalAmount} उधार लिख दूँ?`
      };
    }

    const numMatches = txt.match(/\d+(?:\.\d+)?/g);
    let amt = numMatches ? Number(parseFloat(numMatches[0]).toFixed(2)) : 0;
    if (intent === "udhaar_repayment" && amt === 0) {
      const matchedCust = customers.find(c => c.name.toLowerCase() === customerName.toLowerCase());
      amt = matchedCust ? Number(matchedCust.balance || 0) : 0;
    }
    return {
      cleanedText: rawText,
      intent,
      confidence: 96,
      customerName,
      items: [{ name: `${intent === "udhaar_repayment" ? "Udhaar Payment" : "Udhaar Entry"} (${customerName})`, qty: 1, unit: intent === "udhaar_repayment" ? "payment" : "entry", price: amt }],
      unavailableItems: [],
      totalAmount: amt,
      speakResponse: intent === "udhaar_repayment"
        ? `${customerName} के ₹${amt} जमा दर्ज कर दूँ?`
        : `${customerName} के खाते में ₹${amt} उधार लिख दूँ?`
    };
  }

  // 6. Billing intent: hear customer name/phone, parse available items, list unavailable separately
  const { customerName, customerPhone, cleanedForItems } = extractBillingCustomer(rawText, products, customers);
  const billingNorm = normalizeVoiceText(cleanedForItems || rawText);
  const { items, unavailableItems } = parseCatalogItemsWithMissing(billingNorm, products);
  const totalAmount = Number(items.reduce((s, it) => s + it.price, 0).toFixed(2));

  if (items.length > 0) {
    let speakResponse = customerName !== "Cash Customer"
      ? `${customerName} का बिल ₹${totalAmount} का है। बना दूँ?`
      : `आपका बिल ₹${totalAmount} का है। बना दूँ?`;
    if (unavailableItems.length > 0) {
      speakResponse = `उपलब्ध सामान का बिल ₹${totalAmount} का है। ${unavailableItems.join(", ")} स्टॉक में नहीं है।`;
    }
    return {
      cleanedText: rawText,
      intent: "billing",
      confidence: 96,
      customerName,
      customerPhone,
      items,
      unavailableItems,
      totalAmount,
      speakResponse
    };
  }

  if (unavailableItems.length > 0) {
    return {
      cleanedText: rawText,
      intent: "unavailable",
      confidence: 92,
      customerName,
      customerPhone,
      items: [],
      unavailableItems,
      totalAmount: 0,
      speakResponse: `माफ़ कीजिए, ${unavailableItems.join(", ")} अभी हमारी इन्वेंट्री में उपलब्ध नहीं है।`
    };
  }

  return {
    cleanedText: rawText,
    intent: "unknown",
    confidence: 50,
    customerName,
    customerPhone,
    items: [],
    unavailableItems: [],
    totalAmount: 0,
    speakResponse: "समझ नहीं आया। कृपया आइटम और मात्रा बोलें, जैसे '2 kg sugar' या '20 ki chini'।"
  };
}
