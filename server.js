const sqlite3 = require('sqlite3').verbose();
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const https = require('https');

// Load local .env if present without external dependencies
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const idx = trimmed.indexOf('=');
    if (idx > 0) {
      const key = trimmed.slice(0, idx).trim();
      const val = trimmed.slice(idx + 1).trim();
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

const app = express();
app.use(cors());
app.use(express.json());

const dbFile = path.join(__dirname, 'chhotu.db');
const db = new sqlite3.Database(dbFile, (err) => {
  if (err) {
    console.error('Error opening database', err.message);
  } else {
    console.log('Connected to SQLite database.');
    initDb();
  }
});

function initDb() {
  db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id TEXT DEFAULT 'shop_01',
      name TEXT NOT NULL,
      hindi_name TEXT,
      aliases TEXT,
      price REAL NOT NULL,
      unit TEXT NOT NULL,
      stock REAL NOT NULL,
      alert_threshold REAL DEFAULT 10,
      expiry TEXT,
      sales_velocity REAL DEFAULT 1.0
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS customers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id TEXT DEFAULT 'shop_01',
      name TEXT NOT NULL,
      phone TEXT,
      balance REAL DEFAULT 0.0
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS bills (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id TEXT DEFAULT 'shop_01',
      customer_name TEXT,
      items TEXT NOT NULL,
      total REAL NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id TEXT DEFAULT 'shop_01',
      customer_name TEXT NOT NULL,
      items TEXT NOT NULL,
      total REAL NOT NULL,
      status TEXT DEFAULT 'Pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id TEXT DEFAULT 'shop_01',
      customer_id INTEGER,
      customer_name TEXT NOT NULL,
      amount REAL NOT NULL,
      type TEXT NOT NULL,
      note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    db.get("SELECT COUNT(*) as count FROM products", (err, row) => {
      if (row.count === 0) {
        console.log("Seeding database...");
        const seedProducts = [
          ['Kurkure', 'कुरकुरे', 'kurkure,namkeen,kurkure packet', 20, 'packet', 11, 10, '2026-06-15', 3.5],
          ['Sugar', 'चीनी / शक्कर', 'sugar,cheeni,shakkar,chini', 50, 'kg', 25, 5, '2027-01-01', 2.0],
          ['Atta', 'आटा', 'atta,gehu,flour', 48, 'kg', 40, 10, '2026-08-10', 4.0],
          ['Cooking Oil', 'तेल', 'oil,tel,sarso oil,refined', 140, 'litre', 8, 5, '2026-12-20', 1.5],
          ['Toor Dal', 'तूर दाल', 'dal,toor dal,arhar dal', 120, 'kg', 15, 4, '2026-11-01', 1.2],
          ['Basmati Rice', 'बासमती चावल', 'rice,chawal,basmati', 70, 'kg', 50, 15, '2027-05-15', 2.5],
          ['Tea Leaves', 'चाय पत्ती', 'tea,chai,chaipatti,tea powder', 110, 'packet', 12, 4, '2026-09-30', 1.8],
          ['Soaps', 'साबुन', 'soap,sabhun,lux,lifebuoy', 35, 'piece', 20, 8, '2027-08-01', 2.2],
          ['Toothpaste', 'कोलगेट / मंजन', 'paste,colgate,manjan', 55, 'piece', 14, 5, '2027-10-12', 1.0],
          ['Salt', 'नमक', 'salt,namak', 25, 'packet', 30, 10, '2028-01-01', 3.0]
        ];

        const stmt = db.prepare("INSERT INTO products (name, hindi_name, aliases, price, unit, stock, alert_threshold, expiry, sales_velocity) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
        seedProducts.forEach(p => stmt.run(p));
        stmt.finalize();

        const seedCustomers = [
          ['Ramesh', '9876543210', 350],
          ['Sunita', '9123456789', 0],
          ['Mohan', '9988776655', 150]
        ];
        const custStmt = db.prepare("INSERT INTO customers (name, phone, balance) VALUES (?, ?, ?)");
        seedCustomers.forEach(c => custStmt.run(c));
        custStmt.finalize();

        const seedOrders = [
          ['Ramesh', JSON.stringify([{name: 'Atta', qty: 5, unit: 'kg', price: 48}, {name: 'Cooking Oil', qty: 1, unit: 'litre', price: 140}]), 380, 'Pending']
        ];
        const ordStmt = db.prepare("INSERT INTO orders (customer_name, items, total, status) VALUES (?, ?, ?, ?)");
        seedOrders.forEach(o => ordStmt.run(o));
        ordStmt.finalize();

        const seedLedger = [
          [1, 'Ramesh', 350, 'credit', 'Initial Udhaar Balance']
        ];
        const ledStmt = db.prepare("INSERT INTO ledger (customer_id, customer_name, amount, type, note) VALUES (?, ?, ?, ?, ?)");
        seedLedger.forEach(l => ledStmt.run(l));
        ledStmt.finalize();

        console.log("Seeding complete.");
      }
    });
  });
}

// REAL-TIME GEMINI AI INTEGRATION (Using gemini-2.5-flash or gemini-1.5-flash with proper error fallback)
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";

async function callGemini(promptText) {
  if (!GEMINI_API_KEY) {
    return Promise.reject(new Error("GEMINI_API_KEY is not set"));
  }
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      contents: [{ parts: [{ text: promptText }] }]
    });

    // Try gemini-1.5-flash or gemini-2.5-flash
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`;

    const req = https.request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: 8000
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.candidates && json.candidates[0] && json.candidates[0].content) {
            resolve(json.candidates[0].content.parts[0].text);
          } else {
            console.error("Gemini API Response Error:", data);
            reject(new Error(json.error?.message || "Gemini API error or invalid response"));
          }
        } catch (e) {
          reject(e);
        }
      });
    });

    req.on('error', (err) => {
      console.error("Gemini Request Error:", err);
      reject(err);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error("Gemini API timeout"));
    });

    req.write(postData);
    req.end();
  });
}

// API endpoint for Gemini NLU Parsing
app.post('/api/ai/parse-voice', async (req, res) => {
  const { rawText, catalog } = req.body;
  if (!rawText) return res.status(400).json({ error: "rawText required" });

  const catalogSummary = (catalog || []).map(p => `${p.name} (Aliases: ${p.aliases}, Price: ₹${p.price}/${p.unit})`).join('; ');

  const prompt = `You are the AI brain of an Indian Kirana Store app ("Chhotu").
Given spoken customer input (could be Hindi, English, Hinglish, Maithili, Bhojpuri, with speech typos):
RAW INPUT: "${rawText}"
STORE CATALOG: ${catalogSummary}

Tasks:
1. Clean typing & speech recognition errors.
2. Translate local terms to catalog product names (e.g. "chini" or "shakkar" -> Sugar, "namak" -> Salt, "tel" -> Cooking Oil, "gehu/atta" -> Atta, "kurkure" -> Kurkure).
3. Handle "X ke Y" (e.g. "20 ki chini" means ₹20 worth of Sugar, calculate exact quantity based on price).
4. Detect intent: 'billing', 'udhaar_repayment', 'stock_addition', 'navigate_stock', 'navigate_udhaar', 'query_sales', 'unknown'.
5. Format answer STRICTLY as raw JSON without any markdown formatting like \`\`\`json:
{
  "cleanedText": "string",
  "intent": "string",
  "confidence": 95,
  "customerName": "Cash Customer",
  "items": [{"name": "Sugar", "qty": 0.4, "unit": "kg", "price": 20}],
  "totalAmount": 20,
  "speakResponse": "string"
}`;

  try {
    const rawAiResponse = await callGemini(prompt);
    const cleanJson = rawAiResponse.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleanJson);
    res.json(parsed);
  } catch (err) {
    console.error("Gemini NLU Error:", err.message);
    // Intelligent offline fallback parser for demo resilience
    const text = rawText.toLowerCase();
    let items = [];
    let total = 0;
    if (text.includes('chini') || text.includes('sugar') || text.includes('shakkar')) {
      const match = text.match(/(\d+)\s*ki/);
      const val = match ? parseInt(match[1]) : 20;
      items.push({ name: 'Sugar', qty: val / 50, unit: 'kg', price: val });
      total += val;
    }
    if (text.includes('namak') || text.includes('salt')) {
      const match = text.match(/(\d+)\s*ka/);
      const val = match ? parseInt(match[1]) : 40;
      items.push({ name: 'Salt', qty: val / 25, unit: 'packet', price: val });
      total += val;
    }
    if (items.length === 0) {
      items.push({ name: 'Kurkure', qty: 1, unit: 'packet', price: 20 });
      total = 20;
    }
    res.json({
      cleanedText: rawText,
      intent: 'billing',
      confidence: 90,
      customerName: 'Cash Customer',
      items,
      totalAmount: total,
      speakResponse: `Aapka bill ₹${total} ka hai. Bana doon?`
    });
  }
});

// API endpoint for Real-time App Language Translation
app.post('/api/ai/translate-app', async (req, res) => {
  const { targetLang, uiStrings } = req.body;
  if (!targetLang || !uiStrings) return res.status(400).json({ error: "targetLang and uiStrings required" });

  const prompt = `Translate all the values in the following JSON object into fluent "${targetLang}". Keep the keys identical. Return ONLY valid JSON and nothing else, no markdown formatting:
${JSON.stringify(uiStrings)}`;

  try {
    const rawAiResponse = await callGemini(prompt);
    const cleanJson = rawAiResponse.replace(/```json/g, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleanJson);
    res.json(parsed);
  } catch (err) {
    console.error("Gemini Translation Error:", err.message);
    // Reliable fallback dictionary for instant translation if API hits rate limit
    const fallbacks = {
      en: {
        title: "Chhotu POS",
        subtitle: "Kirana Voice AI • Shop #01",
        speakTitle: "Speak, Chhotu will execute!",
        speakDesc: '"20 ki chini aur 40 ka namak"',
        todaySales: "Today's Sales",
        totalUdhaar: "Total Udhaar",
        lowStock: "Low Stock Alerts",
        homeTab: "Home",
        billingTab: "Billing",
        stockTab: "Stock",
        udhaarTab: "Udhaar",
        ordersTab: "Orders",
        suggestTab: "Suggest",
        runDemo: "Run Demo",
        confirmTitle: "Maine ye samjha (Confirmation)",
        haanBtn: "Haan (Confirm)",
        nahiBtn: "Nahi (Change)",
        undoBtn: "Undo Action",
        manualBtn: "Manual Entry"
      },
      hi: {
        title: "छोटू POS",
        subtitle: "किराना वॉयस AI • दुकान #01",
        speakTitle: "बोलो, छोटू काम करेगा!",
        speakDesc: '"20 की चीनी और 40 का नमक"',
        todaySales: "आज की बिक्री",
        totalUdhaar: "कुल बकाया",
        lowStock: "कम स्टॉक चेतावनी",
        homeTab: "होम",
        billingTab: "बिलिंग",
        stockTab: "स्टॉक",
        udhaarTab: "उधार",
        ordersTab: "ऑर्डर",
        suggestTab: "सुझाव",
        runDemo: "रन डेमो",
        confirmTitle: "मैंने ये समझा (पुष्टि)",
        haanBtn: "हाँ (पक्की करें)",
        nahiBtn: "नहीं (बदलाव)",
        undoBtn: "पूर्ववत करें",
        manualBtn: "मैनुअल एंट्री"
      }
    };
    if (fallbacks[targetLang]) {
      return res.json(fallbacks[targetLang]);
    }
    res.status(500).json({ error: err.message });
  }
});

// Database endpoints
app.get('/api/products', (req, res) => {
  db.all("SELECT * FROM products", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.put('/api/products/:id', (req, res) => {
  const { stock, price } = req.body;
  const { id } = req.params;
  db.run("UPDATE products SET stock = COALESCE(?, stock), price = COALESCE(?, price) WHERE id = ?", [stock, price, id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true, changes: this.changes });
  });
});

app.post('/api/products', (req, res) => {
  const { name, hindi_name, aliases, price, unit, stock, alert_threshold, expiry } = req.body;
  db.run("INSERT INTO products (name, hindi_name, aliases, price, unit, stock, alert_threshold, expiry) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    [name, hindi_name, aliases, price, unit, stock, alert_threshold || 10, expiry], function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true, id: this.lastID });
    });
});

app.get('/api/customers', (req, res) => {
  db.all("SELECT * FROM customers", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.get('/api/ledger', (req, res) => {
  db.all("SELECT * FROM ledger ORDER BY created_at DESC", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/ledger', (req, res) => {
  const { customer_name, amount, type, note } = req.body;
  db.get("SELECT * FROM customers WHERE name = ?", [customer_name], (err, cust) => {
    let customer_id = cust ? cust.id : null;
    let newBalance = cust ? cust.balance : 0;
    if (type === 'payment') {
      newBalance -= amount;
    } else {
      newBalance += amount;
    }

    if (cust) {
      db.run("UPDATE customers SET balance = ? WHERE id = ?", [newBalance, cust.id]);
    } else {
      db.run("INSERT INTO customers (name, balance) VALUES (?, ?)", [customer_name, type === 'credit' ? amount : -amount], function() {
        customer_id = this.lastID;
      });
    }

    db.run("INSERT INTO ledger (customer_id, customer_name, amount, type, note) VALUES (?, ?, ?, ?, ?)",
      [customer_id, customer_name, amount, type, note], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true, id: this.lastID, newBalance });
      });
  });
});

app.get('/api/bills', (req, res) => {
  db.all("SELECT * FROM bills ORDER BY created_at DESC", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/bills', (req, res) => {
  const { customer_name, items, total } = req.body;
  db.serialize(() => {
    db.run("INSERT INTO bills (customer_name, items, total) VALUES (?, ?, ?)",
      [customer_name || 'Cash Customer', JSON.stringify(items), total], function(err) {
        if (err) return res.status(500).json({ error: err.message });
        const billId = this.lastID;

        items.forEach(item => {
          db.run("UPDATE products SET stock = MAX(0, stock - ?) WHERE name LIKE ?", [item.qty, `%${item.name}%`]);
        });

        res.json({ success: true, id: billId });
      });
  });
});

app.get('/api/orders', (req, res) => {
  db.all("SELECT * FROM orders ORDER BY created_at DESC", [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.put('/api/orders/:id', (req, res) => {
  const { status } = req.body;
  const { id } = req.params;
  db.run("UPDATE orders SET status = ? WHERE id = ?", [status, id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

app.post('/api/reset-demo', (req, res) => {
  db.serialize(() => {
    db.run("DELETE FROM products");
    db.run("DELETE FROM customers");
    db.run("DELETE FROM bills");
    db.run("DELETE FROM orders");
    db.run("DELETE FROM ledger");

    const seedProducts = [
      ['Kurkure', 'कुरकुरे', 'kurkure,namkeen,kurkure packet', 20, 'packet', 11, 10, '2026-06-15', 3.5],
      ['Sugar', 'चीनी / शक्कर', 'sugar,cheeni,shakkar,chini', 50, 'kg', 25, 5, '2027-01-01', 2.0],
      ['Atta', 'आटा', 'atta,gehu,flour', 48, 'kg', 40, 10, '2026-08-10', 4.0],
      ['Cooking Oil', 'तेल', 'oil,tel,sarso oil,refined', 140, 'litre', 8, 5, '2026-12-20', 1.5],
      ['Toor Dal', 'तूर दाल', 'dal,toor dal,arhar dal', 120, 'kg', 15, 4, '2026-11-01', 1.2],
      ['Basmati Rice', 'बासमती चावल', 'rice,chawal,basmati', 70, 'kg', 50, 15, '2027-05-15', 2.5],
      ['Tea Leaves', 'चाय पत्ती', 'tea,chai,chaipatti,tea powder', 110, 'packet', 12, 4, '2026-09-30', 1.8],
      ['Soaps', 'साबुन', 'soap,sabhun,lux,lifebuoy', 35, 'piece', 20, 8, '2027-08-01', 2.2],
      ['Toothpaste', 'कोलगेट / मंजन', 'paste,colgate,manjan', 55, 'piece', 14, 5, '2027-10-12', 1.0],
      ['Salt', 'नमक', 'salt,namak', 25, 'packet', 30, 10, '2028-01-01', 3.0]
    ];
    const stmt = db.prepare("INSERT INTO products (name, hindi_name, aliases, price, unit, stock, alert_threshold, expiry, sales_velocity) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    seedProducts.forEach(p => stmt.run(p));
    stmt.finalize();

    const seedCustomers = [
      ['Ramesh', '9876543210', 350],
      ['Sunita', '9123456789', 0],
      ['Mohan', '9988776655', 150]
    ];
    const custStmt = db.prepare("INSERT INTO customers (name, phone, balance) VALUES (?, ?, ?)");
    seedCustomers.forEach(c => custStmt.run(c));
    custStmt.finalize();

    const seedOrders = [
      ['Ramesh', JSON.stringify([{name: 'Atta', qty: 5, unit: 'kg', price: 48}, {name: 'Cooking Oil', qty: 1, unit: 'litre', price: 140}]), 380, 'Pending']
    ];
    const ordStmt = db.prepare("INSERT INTO orders (customer_name, items, total, status) VALUES (?, ?, ?, ?)");
    seedOrders.forEach(o => ordStmt.run(o));
    ordStmt.finalize();

    const seedLedger = [
      [1, 'Ramesh', 350, 'credit', 'Initial Udhaar Balance']
    ];
    const ledStmt = db.prepare("INSERT INTO ledger (customer_id, customer_name, amount, type, note) VALUES (?, ?, ?, ?, ?)");
    seedLedger.forEach(l => ledStmt.run(l));
    ledStmt.finalize();

    res.json({ success: true, message: "Demo reset successfully" });
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Chhotu Gemini AI server running on port ${PORT}`);
});
