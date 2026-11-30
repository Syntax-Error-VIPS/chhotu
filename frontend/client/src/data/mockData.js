export const DEFAULT_USER = {
  name: "Ramesh Kumar",
  shopName: "Ramesh Kirana Store",
  email: "ramesh@kirana.com",
  phone: "9876543210",
  password: "password123",
  gstin: "07AAAAA0000A1Z5",
  upiId: "rameshkirana@upi",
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
  { id: 1, name: "Kurkure", hindi_name: "कुरकुरे", price: 20, unit: "packet", stock: 11, category: "Dairy & Snacks" },
  { id: 2, name: "Sugar", hindi_name: "चीनी / शक्कर", price: 50, unit: "kg", stock: 25, category: "Staples" },
  { id: 3, name: "Atta", hindi_name: "आटा", price: 48, unit: "kg", stock: 40, category: "Staples" },
  { id: 4, name: "Cooking Oil", hindi_name: "तेल", price: 140, unit: "litre", stock: 8, category: "Oils" },
  { id: 5, name: "Toor Dal", hindi_name: "तूर दाल", price: 120, unit: "kg", stock: 15, category: "Staples" },
  { id: 6, name: "Basmati Rice", hindi_name: "बासमती चावल", price: 70, unit: "kg", stock: 50, category: "Staples" },
  { id: 7, name: "Tea Leaves", hindi_name: "चाय पत्ती", price: 110, unit: "packet", stock: 12, category: "Dairy & Snacks" },
  { id: 8, name: "Soaps", hindi_name: "साबुन", price: 35, unit: "piece", stock: 20, category: "Personal Care" },
  { id: 9, name: "Toothpaste", hindi_name: "कोलगेट / मंजन", price: 55, unit: "piece", stock: 14, category: "Personal Care" },
  { id: 10, name: "Salt", hindi_name: "नमक", price: 25, unit: "packet", stock: 30, category: "Staples" },
  { id: 11, name: "Milk", hindi_name: "दूध", price: 32, unit: "packet", stock: 18, category: "Dairy & Snacks" },
  { id: 12, name: "Bread", hindi_name: "ब्रेड", price: 40, unit: "packet", stock: 9, category: "Dairy & Snacks" },
  { id: 13, name: "Butter", hindi_name: "मक्खन", price: 56, unit: "packet", stock: 12, category: "Dairy & Snacks" },
  { id: 14, name: "Parle-G", hindi_name: "पारले-जी बिस्कुट", price: 10, unit: "packet", stock: 45, category: "Dairy & Snacks" },
  { id: 15, name: "Maggi", hindi_name: "मैगी", price: 14, unit: "packet", stock: 36, category: "Dairy & Snacks" },
  { id: 16, name: "Detergent", hindi_name: "सर्फ / डिटर्जेंट", price: 65, unit: "packet", stock: 16, category: "Personal Care" },
  { id: 17, name: "Shampoo", hindi_name: "शैम्पू", price: 120, unit: "bottle", stock: 10, category: "Personal Care" },
  { id: 18, name: "Mustard Oil", hindi_name: "सरसों का तेल", price: 165, unit: "litre", stock: 14, category: "Oils" },
  { id: 19, name: "Moong Dal", hindi_name: "मूंग दाल", price: 115, unit: "kg", stock: 20, category: "Staples" },
  { id: 20, name: "Besan", hindi_name: "बेसन", price: 85, unit: "kg", stock: 18, category: "Staples" }
];

export const getMockCustomers = () => [
  { id: 1, name: "Ramesh", phone: "9876543210", balance: 350 },
  { id: 2, name: "Sunita", phone: "9123456789", balance: 0 },
  { id: 3, name: "Mohan", phone: "9988776655", balance: 150 }
];

export const getMockLedger = () => [
  { id: 1, customer_name: "Ramesh", amount: 350, type: "credit", note: "Opening Udhaar", created_at: new Date().toISOString() },
  { id: 2, customer_name: "Mohan", amount: 150, type: "credit", note: "Opening Udhaar", created_at: new Date().toISOString() }
];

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
