export const DEFAULT_USER = {
  name: "Ramesh Kumar",
  shopName: "Ramesh Kirana Store",
  email: "ramesh@kirana.com",
  phone: "9876543210",
  password: "password123",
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
  Kurkure: { category: "Dairy & Snacks", emoji: "🥨" },
  Sugar: { category: "Staples", emoji: "🍚" },
  Atta: { category: "Staples", emoji: "🌾" },
  "Cooking Oil": { category: "Oils", emoji: "🫗" },
  "Toor Dal": { category: "Staples", emoji: "🫘" },
  "Basmati Rice": { category: "Staples", emoji: "🍚" },
  "Tea Leaves": { category: "Dairy & Snacks", emoji: "🍵" },
  Soaps: { category: "Personal Care", emoji: "🧼" },
  Toothpaste: { category: "Personal Care", emoji: "🪥" },
  Salt: { category: "Staples", emoji: "🧂" },
  Milk: { category: "Dairy & Snacks", emoji: "🥛" },
  Bread: { category: "Dairy & Snacks", emoji: "🍞" },
  Butter: { category: "Dairy & Snacks", emoji: "🧈" },
  "Parle-G": { category: "Dairy & Snacks", emoji: "🍪" },
  Maggi: { category: "Dairy & Snacks", emoji: "🍜" },
  Detergent: { category: "Personal Care", emoji: "🧺" },
  Shampoo: { category: "Personal Care", emoji: "🧴" },
  "Mustard Oil": { category: "Oils", emoji: "🫒" },
  "Moong Dal": { category: "Staples", emoji: "🫘" },
  Besan: { category: "Staples", emoji: "🌾" }
};

export function getItemMeta(name = "") {
  return ITEM_META_MAP[name] || { category: "Staples", emoji: "📦" };
}

export const getMockProducts = () => [
  { id: 1, name: "Kurkure", hindi_name: "कुरकुरे", price: 20, cost_price: 16, unit: "packet", stock: 11, category: "Dairy & Snacks", expiry: "2027-02-15", barcode: "8901491101813" },
  { id: 2, name: "Sugar", hindi_name: "चीनी / शक्कर", price: 50, cost_price: 43, unit: "kg", stock: 25, category: "Staples", expiry: "2027-08-01", barcode: "890100000002" },
  { id: 3, name: "Atta", hindi_name: "आटा", price: 48, cost_price: 41, unit: "kg", stock: 40, category: "Staples", expiry: "2027-03-10", barcode: "890100000003" },
  { id: 4, name: "Cooking Oil", hindi_name: "तेल", price: 140, cost_price: 124, unit: "litre", stock: 8, category: "Oils", expiry: "2027-01-20", barcode: "890100000004" },
  { id: 5, name: "Toor Dal", hindi_name: "तूर दाल", price: 120, cost_price: 102, unit: "kg", stock: 15, category: "Staples", expiry: "2026-12-18", barcode: "890100000005" },
  { id: 6, name: "Basmati Rice", hindi_name: "बासमती चावल", price: 70, cost_price: 58, unit: "kg", stock: 50, category: "Staples", expiry: "2027-11-15", barcode: "890100000006" },
  { id: 7, name: "Tea Leaves", hindi_name: "चाय पत्ती", price: 110, cost_price: 92, unit: "packet", stock: 12, category: "Dairy & Snacks", expiry: "2027-06-30", barcode: "890100000007" },
  { id: 8, name: "Soaps", hindi_name: "साबुन", price: 35, cost_price: 28, unit: "piece", stock: 20, category: "Personal Care", expiry: "2028-01-01", barcode: "890100000008" },
  { id: 9, name: "Toothpaste", hindi_name: "कोलगेट / मंजन", price: 55, cost_price: 45, unit: "piece", stock: 14, category: "Personal Care", expiry: "2027-10-12", barcode: "890100000009" },
  { id: 10, name: "Salt", hindi_name: "नमक", price: 25, cost_price: 19, unit: "packet", stock: 30, category: "Staples", expiry: "2028-05-01", barcode: "890100000010" },
  { id: 11, name: "Milk", hindi_name: "दूध", price: 32, cost_price: 28, unit: "packet", stock: 18, category: "Dairy & Snacks", expiry: "2026-12-03", barcode: "890100000011" },
  { id: 12, name: "Bread", hindi_name: "ब्रेड", price: 40, cost_price: 33, unit: "packet", stock: 9, category: "Dairy & Snacks", expiry: "2026-12-05", barcode: "890100000012" },
  { id: 13, name: "Butter", hindi_name: "मक्खन", price: 56, cost_price: 48, unit: "packet", stock: 12, category: "Dairy & Snacks", expiry: "2027-02-20", barcode: "890100000013" },
  { id: 14, name: "Parle-G", hindi_name: "पारले-जी बिस्कुट", price: 10, cost_price: 8, unit: "packet", stock: 45, category: "Dairy & Snacks", expiry: "2027-07-10", barcode: "8901719110016" },
  { id: 15, name: "Maggi", hindi_name: "मैगी", price: 14, cost_price: 11.5, unit: "packet", stock: 36, category: "Dairy & Snacks", expiry: "2027-05-25", barcode: "8901058851298" },
  { id: 16, name: "Detergent", hindi_name: "सर्फ / डिटर्जेंट", price: 65, cost_price: 54, unit: "packet", stock: 16, category: "Personal Care", expiry: "2028-03-01", barcode: "890100000016" },
  { id: 17, name: "Shampoo", hindi_name: "शैम्पू", price: 120, cost_price: 98, unit: "bottle", stock: 10, category: "Personal Care", expiry: "2027-12-15", barcode: "890100000017" },
  { id: 18, name: "Mustard Oil", hindi_name: "सरसों का तेल", price: 165, cost_price: 145, unit: "litre", stock: 14, category: "Oils", expiry: "2027-09-30", barcode: "890100000018" },
  { id: 19, name: "Moong Dal", hindi_name: "मूंग दाल", price: 115, cost_price: 96, unit: "kg", stock: 20, category: "Staples", expiry: "2027-04-12", barcode: "890100000019" },
  { id: 20, name: "Besan", hindi_name: "बेसन", price: 85, cost_price: 71, unit: "kg", stock: 18, category: "Staples", expiry: "2027-01-28", barcode: "890100000020" }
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
