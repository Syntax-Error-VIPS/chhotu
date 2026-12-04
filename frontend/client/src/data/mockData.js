export const DEFAULT_USER = {
  name: "Ramesh Kumar",
  shopName: "Ramesh Kirana Store",
  email: "ramesh@kirana.com",
  phone: "9876543210",
  passwordHash: "pbkdf2_sha256$c8a1f39b0d42e71590b4c2e8a7d6f102$07e3c0ed204e1728999bf84de25111783d8a04a5d1f4a5a57aebb87b16b25d70",
  gstin: "07AAAAA0000A1Z5",
  upiId: "rameshkirana@upi",
  address: "Main Market, Shop #01",
  shopId: "shop_01"
};

export function deriveShopId(user) {
  if (!user) return "shop_01";
  if (user.shopId) return user.shopId;
  const slug = (user.shopName || user.phone || "shop")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return `${slug || "shop"}_${(user.phone || "01").slice(-4)}`;
}

export const PRODUCT_CATEGORIES = ["All", "Staples", "Dairy & Snacks", "Oils", "Personal Care"];

const ITEM_META_MAP = {
  Kurkure: { category: "Dairy & Snacks", abbr: "KR", tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  Sugar: { category: "Staples", abbr: "SG", tone: "bg-slate-500/15 text-slate-700 dark:text-slate-300" },
  Atta: { category: "Staples", abbr: "AT", tone: "bg-amber-600/15 text-amber-800 dark:text-amber-300" },
  "Cooking Oil": { category: "Oils", abbr: "CO", tone: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-300" },
  "Toor Dal": { category: "Staples", abbr: "TD", tone: "bg-orange-500/15 text-orange-700 dark:text-orange-300" },
  "Basmati Rice": { category: "Staples", abbr: "BR", tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  "Tea Leaves": { category: "Dairy & Snacks", abbr: "TL", tone: "bg-emerald-700/15 text-emerald-800 dark:text-emerald-300" },
  Soaps: { category: "Personal Care", abbr: "SP", tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  Toothpaste: { category: "Personal Care", abbr: "TP", tone: "bg-cyan-500/15 text-cyan-700 dark:text-cyan-300" },
  Salt: { category: "Staples", abbr: "SL", tone: "bg-slate-500/15 text-slate-700 dark:text-slate-300" },
  Milk: { category: "Dairy & Snacks", abbr: "MK", tone: "bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  Bread: { category: "Dairy & Snacks", abbr: "BD", tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  Butter: { category: "Dairy & Snacks", abbr: "BT", tone: "bg-yellow-500/15 text-yellow-700 dark:text-yellow-300" },
  "Parle-G": { category: "Dairy & Snacks", abbr: "PG", tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  Maggi: { category: "Dairy & Snacks", abbr: "MG", tone: "bg-red-500/15 text-red-700 dark:text-red-300" },
  Detergent: { category: "Personal Care", abbr: "DT", tone: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300" },
  Shampoo: { category: "Personal Care", abbr: "SH", tone: "bg-teal-500/15 text-teal-700 dark:text-teal-300" },
  "Mustard Oil": { category: "Oils", abbr: "MO", tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  "Moong Dal": { category: "Staples", abbr: "MD", tone: "bg-lime-600/15 text-lime-800 dark:text-lime-300" },
  Besan: { category: "Staples", abbr: "BS", tone: "bg-yellow-600/15 text-yellow-800 dark:text-yellow-300" }
};

export function getItemMeta(name = "") {
  const clean = String(name || "").trim();
  const fallbackAbbr = clean ? clean.slice(0, 2).toUpperCase() : "SK";
  return ITEM_META_MAP[clean] || { category: "Staples", abbr: fallbackAbbr, tone: "bg-slate-500/15 text-slate-700 dark:text-slate-300" };
}

export const getMockProducts = () => [
  { id: 1, name: "Kurkure", hindi_name: "कुरकुरे", price: 20, cost_price: 16, unit: "packet", stock: 11, category: "Dairy & Snacks", expiry: "2027-02-15", barcode: "8901491101813", gst_rate: 5, hsn_code: "1905" },
  { id: 2, name: "Sugar", hindi_name: "चीनी / शक्कर", price: 50, cost_price: 43, unit: "kg", stock: 25, category: "Staples", expiry: "2027-08-01", barcode: "890100000002", gst_rate: 0, hsn_code: "1701" },
  { id: 3, name: "Atta", hindi_name: "आटा", price: 48, cost_price: 41, unit: "kg", stock: 40, category: "Staples", expiry: "2027-03-10", barcode: "890100000003", gst_rate: 0, hsn_code: "1101" },
  { id: 4, name: "Cooking Oil", hindi_name: "तेल", price: 140, cost_price: 124, unit: "litre", stock: 8, category: "Oils", expiry: "2027-01-20", barcode: "890100000004", gst_rate: 5, hsn_code: "1512" },
  { id: 5, name: "Toor Dal", hindi_name: "तूर दाल", price: 120, cost_price: 102, unit: "kg", stock: 15, category: "Staples", expiry: "2026-12-18", barcode: "890100000005", gst_rate: 0, hsn_code: "0713" },
  { id: 6, name: "Basmati Rice", hindi_name: "बासमती चावल", price: 70, cost_price: 58, unit: "kg", stock: 50, category: "Staples", expiry: "2027-11-15", barcode: "890100000006", gst_rate: 0, hsn_code: "1006" },
  { id: 7, name: "Tea Leaves", hindi_name: "चाय पत्ती", price: 110, cost_price: 92, unit: "packet", stock: 12, category: "Dairy & Snacks", expiry: "2027-06-30", barcode: "890100000007", gst_rate: 5, hsn_code: "0902" },
  { id: 8, name: "Soaps", hindi_name: "साबुन", price: 35, cost_price: 28, unit: "piece", stock: 20, category: "Personal Care", expiry: "2028-01-01", barcode: "890100000008", gst_rate: 18, hsn_code: "3401" },
  { id: 9, name: "Toothpaste", hindi_name: "कोलगेट / मंजन", price: 55, cost_price: 45, unit: "piece", stock: 14, category: "Personal Care", expiry: "2027-10-12", barcode: "890100000009", gst_rate: 18, hsn_code: "3306" },
  { id: 10, name: "Salt", hindi_name: "नमक", price: 25, cost_price: 19, unit: "packet", stock: 30, category: "Staples", expiry: "2028-05-01", barcode: "890100000010", gst_rate: 0, hsn_code: "2501" },
  { id: 11, name: "Milk", hindi_name: "दूध", price: 32, cost_price: 28, unit: "packet", stock: 18, category: "Dairy & Snacks", expiry: "2026-12-03", barcode: "890100000011", gst_rate: 0, hsn_code: "0401" },
  { id: 12, name: "Bread", hindi_name: "ब्रेड", price: 40, cost_price: 33, unit: "packet", stock: 9, category: "Dairy & Snacks", expiry: "2026-12-05", barcode: "890100000012", gst_rate: 0, hsn_code: "1905" },
  { id: 13, name: "Butter", hindi_name: "मक्खन", price: 56, cost_price: 48, unit: "packet", stock: 12, category: "Dairy & Snacks", expiry: "2027-02-20", barcode: "890100000013", gst_rate: 12, hsn_code: "0405" },
  { id: 14, name: "Parle-G", hindi_name: "पारले-जी बिस्कुट", price: 10, cost_price: 8, unit: "packet", stock: 45, category: "Dairy & Snacks", expiry: "2027-07-10", barcode: "8901719110016", gst_rate: 5, hsn_code: "1905" },
  { id: 15, name: "Maggi", hindi_name: "मैगी", price: 14, cost_price: 11.5, unit: "packet", stock: 36, category: "Dairy & Snacks", expiry: "2027-05-25", barcode: "8901058851298", gst_rate: 12, hsn_code: "1902" },
  { id: 16, name: "Detergent", hindi_name: "सर्फ / डिटर्जेंट", price: 65, cost_price: 54, unit: "packet", stock: 16, category: "Personal Care", expiry: "2028-03-01", barcode: "890100000016", gst_rate: 18, hsn_code: "3402" },
  { id: 17, name: "Shampoo", hindi_name: "शैम्पू", price: 120, cost_price: 98, unit: "bottle", stock: 10, category: "Personal Care", expiry: "2027-12-15", barcode: "890100000017", gst_rate: 18, hsn_code: "3305" },
  { id: 18, name: "Mustard Oil", hindi_name: "सरसों का तेल", price: 165, cost_price: 145, unit: "litre", stock: 14, category: "Oils", expiry: "2027-09-30", barcode: "890100000018", gst_rate: 5, hsn_code: "1514" },
  { id: 19, name: "Moong Dal", hindi_name: "मूंग दाल", price: 115, cost_price: 96, unit: "kg", stock: 20, category: "Staples", expiry: "2027-04-12", barcode: "890100000019", gst_rate: 0, hsn_code: "0713" },
  { id: 20, name: "Besan", hindi_name: "बेसन", price: 85, cost_price: 71, unit: "kg", stock: 18, category: "Staples", expiry: "2027-01-28", barcode: "890100000020", gst_rate: 0, hsn_code: "1106" }
];

export const getMockCustomers = () => [
  { id: 1, name: "Ramesh", phone: "9876543210", balance: 350 },
  { id: 2, name: "Sunita", phone: "9123456789", balance: 0 },
  { id: 3, name: "Mohan", phone: "9988776655", balance: 150 }
];

export const getMockLedger = () => {
  const daysAgo = (d) => new Date(Date.now() - d * 86400000).toISOString();
  return [
    { id: 1, customer_name: "Ramesh", amount: 350, type: "credit", note: "Opening Udhaar", created_at: daysAgo(18) },
    { id: 2, customer_name: "Mohan", amount: 150, type: "credit", note: "Opening Udhaar", created_at: daysAgo(5) }
  ];
};

export const getMockOrders = () => [
  {
    id: 1,
    customer_name: "Ramesh",
    items: [
      { name: "Atta", qty: 5, unit: "kg", price: 240 },
      { name: "Cooking Oil", qty: 1, unit: "litre", price: 140 }
    ],
    total: 380,
    status: "Pending",
    created_at: new Date().toISOString()
  }
];

export function localDateStr(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return localDateStr(new Date());
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function daysSince(isoDate) {
  if (!isoDate) return 0;
  const ms = Date.now() - new Date(isoDate).getTime();
  return Number.isNaN(ms) ? 0 : Math.max(0, Math.floor(ms / 86400000));
}

export function daysUntil(isoDate) {
  if (!isoDate) return 999;
  const ms = new Date(isoDate).getTime() - Date.now();
  return Number.isNaN(ms) ? 999 : Math.ceil(ms / 86400000);
}

export function loadStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function saveStorage(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota/storage errors
  }
}
