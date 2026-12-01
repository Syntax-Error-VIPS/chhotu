import React, { useEffect, useState } from 'react';
import { ShoppingCart, Plus, Minus, ArrowLeft, CheckCircle2 } from 'lucide-react';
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
  const [cart, setCart] = useState([]);
  const [submitted, setSubmitted] = useState(false);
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

  const adjustQty = (prod, delta) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === prod.id);
      if (existing) {
        return prev
          .map(i => (i.id === prod.id ? { ...i, qty: i.qty + delta } : i))
          .filter(i => i.qty > 0);
      }
      if (delta > 0) return [...prev, { ...prod, qty: 1 }];
      return prev;
    });
  };

  const total = Number(cart.reduce((s, it) => s + it.price * it.qty, 0).toFixed(2));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!customerName.trim() || cart.length === 0) return;
    await onSubmitOrder({
      customer_name: customerName.trim(),
      phone: phone.trim(),
      items: cart.map(it => ({ name: it.name, qty: it.qty, unit: it.unit, price: Number((it.price * it.qty).toFixed(2)) })),
      total,
      shop_id: shopId
    });
    setSubmitted(true);
    setCart([]);
  };

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900';

  return (
    <div className={`min-h-screen ${isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'} p-4 md:p-8 flex justify-center`}>
      <div className={`w-full max-w-2xl border rounded-2xl p-6 space-y-6 h-fit ${cardBg}`}>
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

        {submitted ? (
          <div className="py-10 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h2 className="text-lg font-bold">Order Sent to {storeMeta.shopName}!</h2>
            <p className="text-xs text-slate-500">The storekeeper will review and confirm delivery shortly.</p>
            <button onClick={() => setSubmitted(false)} className="px-5 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-bold">
              Place Another Order
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
              {products.map(p => {
                const inCart = cart.find(i => i.id === p.id);
                return (
                  <div key={p.id} className={`p-3.5 border rounded-xl flex items-center justify-between gap-2 ${isDarkMode ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-slate-50'}`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <SkuBadge name={p.name} />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{p.name}</p>
                        <p className="text-xs text-slate-500">₹{p.price}/{p.unit}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {inCart && (
                        <>
                          <button type="button" onClick={() => adjustQty(p, -1)} className="w-8 h-8 rounded-lg border border-slate-500/30 flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button>
                          <span className="w-5 text-center text-xs font-bold">{inCart.qty}</span>
                        </>
                      )}
                      <button type="button" onClick={() => adjustQty(p, 1)} className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center"><Plus className="w-4 h-4" /></button>
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 pt-4 border-t border-slate-500/15">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Your Name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className={`px-3.5 py-2.5 text-sm border rounded-xl ${cardBg}`}
                  required
                />
                <input
                  type="text"
                  placeholder="WhatsApp / Mobile Number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={`px-3.5 py-2.5 text-sm border rounded-xl ${cardBg}`}
                />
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
