import React, { useState } from 'react';
import { ShoppingCart, Plus, Minus, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { getItemMeta } from '../data/mockData';

export default function CustomerOrderView({
  shopName,
  shopId,
  products,
  isDarkMode,
  onSubmitOrder,
  onBackToPos
}) {
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [cart, setCart] = useState([]);
  const [submitted, setSubmitted] = useState(false);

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
    <div className={`min-h-screen ${isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-[#F8FAFC] text-slate-900'} p-4 md:p-8 flex justify-center`}>
      <div className={`w-full max-w-2xl border rounded-3xl p-6 space-y-6 h-fit ${cardBg}`}>
        <div className="flex items-center justify-between gap-3 border-b border-slate-500/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center text-lg">🛒</div>
            <div>
              <h1 className="font-extrabold text-base">{shopName || 'Chhotu Kirana Store'}</h1>
              <p className="text-[11px] text-slate-400">Customer Self-Order Portal • {shopId}</p>
            </div>
          </div>
          {onBackToPos && (
            <button onClick={onBackToPos} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-500/20 text-xs font-bold text-slate-400 hover:text-amber-500">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
          )}
        </div>

        {submitted ? (
          <div className="py-10 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h2 className="text-lg font-bold">Order Sent to {shopName}!</h2>
            <p className="text-xs text-slate-400">The shopkeeper can now view and deliver your order from Pending Orders.</p>
            <button onClick={() => setSubmitted(false)} className="px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold">
              Place Another Order
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-96 overflow-y-auto pr-1">
              {products.map(p => {
                const inCart = cart.find(i => i.id === p.id);
                const meta = getItemMeta(p.name);
                return (
                  <div key={p.id} className={`p-3.5 border rounded-2xl flex items-center justify-between gap-2 ${isDarkMode ? 'border-slate-800 bg-slate-950/50' : 'border-slate-100 bg-slate-50/50'}`}>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-lg">{meta.emoji}</span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{p.name}</p>
                        <p className="text-[10px] text-slate-400">₹{p.price}/{p.unit}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {inCart && (
                        <>
                          <button type="button" onClick={() => adjustQty(p, -1)} className="w-6 h-6 rounded-full border border-slate-500/30 flex items-center justify-center"><Minus className="w-3 h-3" /></button>
                          <span className="w-4 text-center text-xs font-bold">{inCart.qty}</span>
                        </>
                      )}
                      <button type="button" onClick={() => adjustQty(p, 1)} className="w-7 h-7 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center"><Plus className="w-3.5 h-3.5" /></button>
                    </div>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 pt-3 border-t border-slate-500/10">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Your Name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}
                  required
                />
                <input
                  type="text"
                  placeholder="Phone Number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={`px-3.5 py-2.5 rounded-xl border text-xs ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}
                />
              </div>
              <button
                type="submit"
                disabled={cart.length === 0}
                className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-2 disabled:opacity-40"
              >
                <ShoppingCart className="w-4 h-4" />
                Send Order ({cart.reduce((s, i) => s + i.qty, 0)} items) • ₹{total}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
