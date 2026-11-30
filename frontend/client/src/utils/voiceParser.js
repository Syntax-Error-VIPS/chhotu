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

function parseCatalogItems(normalizedText, products = []) {
  const phrases = normalizedText.split(/\s+(?:aur|and|और|तथा)\s+|[,+&]+/).map(s => s.trim()).filter(Boolean);
  const items = [];

  for (const phrase of phrases) {
    let prod = null;
    for (const [alias, name] of ALIAS_LIST) {
      const isAscii = /^[\x00-\x7F]+$/.test(alias);
      const hit = isAscii ? new RegExp(`\\b${alias.replace("-", "\\-")}\\b`).test(phrase) : phrase.includes(alias);
      if (hit) {
        prod = products.find(p => p.name.toLowerCase() === name.toLowerCase());
        if (prod) break;
      }
    }
    if (!prod) {
      prod = products.find(p => phrase.includes(p.name.toLowerCase()));
    }
    if (!prod) continue;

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
        if (val >= 10) {
          price = Number(val.toFixed(2));
          qty = unitPrice > 0 ? Number((price / unitPrice).toFixed(2)) : 1;
        } else {
          qty = val;
          price = Number((qty * unitPrice).toFixed(2));
        }
      }
    }
    items.push({ name: prod.name, qty, unit: prod.unit, price });
  }
  return items;
}

export function parseVoiceLocally(rawText, products = [], customers = []) {
  const txt = normalizeVoiceText(rawText);
  const tokens = txt.match(/[a-z]+|[\u0900-\u097F]+/g) || [];
  const wordSet = new Set(tokens);

  // 1. Navigation intents
  const hasNavVerb = ["dikhao", "kholo", "open", "show", "go", "switch", "जाओ", "दिखाओ", "खोलो"].some(w => wordSet.has(w));
  if (hasNavVerb) {
    if (["stock", "inventory", "स्टॉक"].some(w => wordSet.has(w))) {
      return { cleanedText: rawText, intent: "navigate_stock", confidence: 96, customerName: "Cash Customer", items: [], totalAmount: 0, speakResponse: "स्टॉक सूची दिखाई जा रही है।" };
    }
    if (["udhaar", "udhar", "khata", "ledger", "उधार", "खाता"].some(w => wordSet.has(w))) {
      return { cleanedText: rawText, intent: "navigate_udhaar", confidence: 96, customerName: "Cash Customer", items: [], totalAmount: 0, speakResponse: "उधार खाता दिखाया जा रहा है।" };
    }
    if (["orders", "order", "bills", "invoices", "ऑर्डर", "बिल"].some(w => wordSet.has(w))) {
      return { cleanedText: rawText, intent: "navigate_orders", confidence: 96, customerName: "Cash Customer", items: [], totalAmount: 0, speakResponse: "ऑर्डर और बिल दिखाए जा रहे हैं।" };
    }
    if (["billing", "cart", "बिलिंग"].some(w => wordSet.has(w))) {
      return { cleanedText: rawText, intent: "navigate_billing", confidence: 96, customerName: "Cash Customer", items: [], totalAmount: 0, speakResponse: "बिलिंग स्क्रीन खोली जा रही है।" };
    }
  }

  // 2. Query intents (sales or udhaar balance)
  const hasQuery = ["kitna", "kitni", "total", "balance", "status", "batao", "how", "what", "कितना", "कितनी", "बताओ", "कुल"].some(w => wordSet.has(w));
  if (hasQuery) {
    if (["sale", "sales", "bikri", "kamai", "बिक्री", "कमाई"].some(w => wordSet.has(w))) {
      return { cleanedText: rawText, intent: "query_sales", confidence: 96, customerName: "Cash Customer", items: [], totalAmount: 0, speakResponse: "आज की बिक्री की जानकारी दिखा रहा हूँ।" };
    }
    if (["udhaar", "udhar", "bakaya", "baaki", "baki", "khata", "उधार", "बकाया", "बाकी"].some(w => wordSet.has(w))) {
      let customerName = extractCustomerName(txt, rawText, customers);
      if (customerName === "Walk-in Customer") customerName = "ALL";
      return { cleanedText: rawText, intent: "query_udhaar", confidence: 96, customerName, items: [], totalAmount: 0, speakResponse: `${customerName} के उधार की जानकारी दिखा रहा हूँ।` };
    }
  }

  // 3. Stock addition intent
  const hasStockWord = wordSet.has("restock") || wordSet.has("stock") || wordSet.has("स्टॉक");
  const hasAddVerb = ["add", "daalo", "dalo", "badhao", "jodo", "डालो", "जोड़ो", "बढ़ाओ", "आया", "आए"].some(w => wordSet.has(w));
  if ((hasStockWord && hasAddVerb) || wordSet.has("restock")) {
    const items = parseCatalogItems(txt, products);
    if (items.length > 0) {
      const totalAmount = Number(items.reduce((s, it) => s + it.price, 0).toFixed(2));
      return { cleanedText: rawText, intent: "stock_addition", confidence: 96, customerName: "Stock Restock", items, totalAmount, speakResponse: `स्टॉक में ${items.length} आइटम जोड़ दूँ?` };
    }
  }

  // 4. Udhaar add / repayment intents
  const items = parseCatalogItems(txt, products);
  const totalAmount = Number(items.reduce((s, it) => s + it.price, 0).toFixed(2));
  const hasPay = tokens.some(t => UDHAAR_PAY_WORDS.has(t));
  const hasAdd = tokens.some(t => UDHAAR_ADD_WORDS.has(t));

  if (hasPay || hasAdd) {
    const intent = hasPay ? "udhaar_repayment" : "udhaar_add";
    const customerName = extractCustomerName(txt, rawText, customers);

    if (intent === "udhaar_add" && items.length > 0) {
      return {
        cleanedText: rawText,
        intent: "udhaar_add",
        confidence: 96,
        customerName,
        items,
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
      totalAmount: amt,
      speakResponse: intent === "udhaar_repayment"
        ? `${customerName} के ₹${amt} जमा दर्ज कर दूँ?`
        : `${customerName} के खाते में ₹${amt} उधार लिख दूँ?`
    };
  }

  // 5. Default billing intent
  return {
    cleanedText: rawText,
    intent: "billing",
    confidence: 95,
    customerName: "Cash Customer",
    items,
    totalAmount,
    speakResponse: `आपका बिल ₹${totalAmount} का है। बना दूँ?`
  };
}
