import React, { useEffect, useState } from 'react';
import { ShoppingCart, Plus, Minus, ArrowLeft, CheckCircle2, Search, PackageSearch } from 'lucide-react';
import { PRODUCT_CATEGORIES, getItemMeta } from '../data/mockData';
import { BrandMark, SkuBadge } from './PosVisuals';

export default function CustomerOrderView({
  shopName,
  shopId,
  products: propProducts,
  isDarkMode,
  onSubmitOrder,
  onBackToPos
}) {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliverySlot, setDeliverySlot] = useState('Evening (5-8 PM)');
  const [cart, setCart] = useState([]);
  const [submittedOrder, setSubmittedOrder] = useState(null);
  const [formError, setFormError] = useState('');
  const [trackCode, setTrackCode] = useState('');
  const [trackResult, setTrackResult] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState('All');
  const [storeMeta, setStoreMeta] = useState({ shopName, products: propProducts });

  useEffect(() => {
    setStoreMeta({ shopName, products: propProducts });
    if (!propProducts || propProducts.length === 0) {
      fetch(`/api/public/shop/${encodeURIComponent(shopId)}`)
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
          if (data?.products) {
            setStoreMeta({ shopName: data.shopName || shopName, products: data.products });
          }
        })
        .catch(() => {});
    }
  }, [shopId, shopName, propProducts]);

  const products = storeMeta.products || [];
  const q = searchQuery.trim().toLowerCase();
  const filteredProducts = products.filter(p => {
    const cat = p.category || getItemMeta(p.name).category;
    const matchQ = !q || p.name?.toLowerCase().includes(q) || p.hindi_name?.toLowerCase().includes(q);
    const matchCat = selectedCat === 'All' || cat === selectedCat;
    return matchQ && matchCat;
  });

  const adjustQty = (prod, delta) => {
    const maxStock = Number(prod.stock ?? 999);
    if (delta > 0 && maxStock <= 0) return;
    setCart(prev => {
      const existing = prev.find(i => i.id === prod.id);
      if (existing) {
        const nextQty = Math.min(maxStock, existing.qty + delta);
        return prev.map(i => (i.id === prod.id ? { ...i, qty: nextQty } : i)).filter(i => i.qty > 0);
      }
      if (delta > 0) return [...prev, { ...prod, qty: 1 }];
      return prev;
    });
  };

  const total = Number(cart.reduce((s, it) => s + it.price * it.qty, 0).toFixed(2));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const digits = phone.replace(/\D/g, '');
    if (!customerName.trim() || cart.length === 0) return;
    if (phone.trim() && digits.length < 10) {
      setFormError('Please enter a valid 10-digit WhatsApp / mobile number.');
      return;
    }
    const created = await onSubmitOrder({
      customer_name: customerName.trim(),
      phone: phone.trim(),
      delivery_address: deliveryAddress.trim(),
      delivery_slot: deliverySlot,
      items: cart.map(it => ({ name: it.name, qty: it.qty, unit: it.unit, price: Number((it.price * it.qty).toFixed(2)) })),
      total,
      shop_id: shopId
    });
    const orderObj = Array.isArray(created) ? created[0] : created;
    setSubmittedOrder(orderObj || { tracking_code: `ORD-${Date.now().toString().slice(-4)}`, status: 'Pending' });
    setCart([]);
  };

  const handleTrackOrder = async (e) => {
    e.preventDefault();
    if (!trackCode.trim()) return;
    const res = await fetch(`/api/public/order/${encodeURIComponent(trackCode.trim())}`).catch(() => null);
    if (res && res.ok) {
      setTrackResult(await res.json());
    } else {
      setTrackResult({ error: 'Order tracking code not found.' });
    }
  };

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900';
  const inputCls = isDarkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900';

  return (
    <div className={`min-h-screen ${isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'} p-4 md:p-8 flex justify-center`}>
      <div className={`w-full max-w-2xl border rounded-2xl p-6 space-y-5 h-fit ${cardBg}`}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-500/15 pb-4">
          <div className="flex items-center gap-3">
            <BrandMark />
            <div>
              <h1 className="font-extrabold text-base">{storeMeta.shopName || 'Chhotu Kirana Store'}</h1>
              <p className="text-xs text-slate-500">Online Storefront • {shopId}</p>
            </div>
          </div>
          {onBackToPos && (
            <button onClick={onBackToPos} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/25 text-xs font-bold text-slate-500 hover:text-teal-600">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to POS
            </button>
          )}
        </div>

        <form onSubmit={handleTrackOrder} className="flex gap-2">
          <div className="relative flex-1">
            <PackageSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value)}
              placeholder="Track order code (e.g. ORD-A1B2C3)"
              className={`w-full pl-8 pr-3 py-2 text-xs border rounded-xl ${inputCls}`}
            />
          </div>
          <button type="submit" className="px-4 py-2 rounded-xl border border-slate-500/25 text-xs font-bold hover:border-teal-600">Track</button>
        </form>
        {trackResult && (
          <div className={`p-3 rounded-xl border text-xs ${trackResult.error ? 'border-red-500/30 text-red-500' : 'border-teal-600/30 bg-teal-600/5'}`}>
            {trackResult.error ? trackResult.error : (
              <div className="flex justify-between font-semibold">
                <span>{trackResult.tracking_code} • {trackResult.customer_name} (₹{trackResult.total})</span>
                <span className="text-teal-600 uppercase">{trackResult.status}</span>
              </div>
            )}
          </div>
        )}

        {submittedOrder ? (
          <div className="py-10 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h2 className="text-lg font-bold">Order Sent to {storeMeta.shopName}!</h2>
            {submittedOrder.tracking_code && (
              <p className="text-sm font-mono font-bold text-teal-600">Tracking Code: {submittedOrder.tracking_code}</p>
            )}
            <p className="text-xs text-slate-500">Save your tracking code above to check delivery status anytime.</p>
            <button onClick={() => setSubmittedOrder(null)} className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-bold">
              Place Another Order
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search groceries (e.g. Atta, Sugar, Oil)..."
                  className={`w-full pl-10 pr-4 py-2.5 text-sm border rounded-xl focus:outline-none focus:border-teal-600 ${inputCls}`}
                />
              </div>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {PRODUCT_CATEGORIES.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCat(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border ${
                      selectedCat === cat ? 'bg-teal-700 text-white border-teal-700' : (isDarkMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-600')
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
              {filteredProducts.map(p => {
                const inCart = cart.find(i => i.id === p.id);
                const outOfStock = Number(p.stock ?? 0) <= 0;
                return (
                  <div key={p.id} className={`p-3.5 border rounded-xl flex items-center justify-between gap-2 ${isDarkMode ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-slate-50'}`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <SkuBadge name={p.name} imageUrl={p.image_url} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{p.name}</p>
                        <p className="text-xs text-slate-500">₹{p.price}/{p.unit} {outOfStock ? '• Out of stock' : ''}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {inCart && (
                        <>
                          <button type="button" onClick={() => adjustQty(p, -1)} className="w-8 h-8 rounded-lg border border-slate-500/30 flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button>
                          <span className="w-5 text-center text-xs font-bold">{inCart.qty}</span>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={outOfStock || (inCart && inCart.qty >= Number(p.stock ?? 999))}
                        onClick={() => adjustQty(p, 1)}
                        className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center disabled:opacity-40"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 pt-4 border-t border-slate-500/15">
              {formError && <p className="text-xs font-semibold text-red-500">{formError}</p>}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input type="text" placeholder="Your Name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className={`px-3.5 py-2.5 text-sm border rounded-xl ${inputCls}`} required />
                <input type="tel" placeholder="10-digit WhatsApp / Mobile" value={phone} onChange={(e) => setPhone(e.target.value)} className={`px-3.5 py-2.5 text-sm border rounded-xl ${inputCls}`} required />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input type="text" placeholder="Delivery Address / Flat No." value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} className={`px-3.5 py-2.5 text-sm border rounded-xl ${inputCls}`} />
                <select value={deliverySlot} onChange={(e) => setDeliverySlot(e.target.value)} className={`px-3.5 py-2.5 text-sm border rounded-xl ${inputCls}`}>
                  <option>Instant Pickup (30 mins)</option>
                  <option>Morning (8-11 AM)</option>
                  <option>Afternoon (1-4 PM)</option>
                  <option>Evening (5-8 PM)</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={cart.length === 0}
                className="w-full py-3.5 rounded-xl bg-teal-700 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <ShoppingCart className="w-4 h-4" />
                Submit Order • ₹{total} ({cart.reduce((s, i) => s + i.qty, 0)} items)
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
