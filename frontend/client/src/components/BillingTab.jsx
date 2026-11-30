import React from 'react';
import { Search, X, ShoppingCart, Minus, Plus, Trash2 } from 'lucide-react';

export default function BillingTab({
  isDarkMode,
  uiLabels,
  products,
  customers,
  cart,
  setCart,
  inventorySearch,
  setInventorySearch,
  orderCustomer,
  setOrderCustomer,
  paymentMode,
  setPaymentMode,
  placingOrder,
  addToCart,
  updateCartQty,
  removeFromCart,
  onPlaceOrder
}) {
  const q = inventorySearch.trim().toLowerCase();
  const filteredProducts = products.filter(p =>
    !q ||
    p.name?.toLowerCase().includes(q) ||
    p.hindi_name?.toLowerCase().includes(q)
  );
  const cartCount = cart.reduce((sum, it) => sum + it.qty, 0);
  const cartTotal = Number(cart.reduce((sum, it) => sum + it.price * it.qty, 0).toFixed(2));

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100';
  const subtleBg = isDarkMode ? 'bg-slate-800/70 border-slate-700' : 'bg-slate-50/70 border-slate-200';
  const inputBg = isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-100' : 'bg-slate-50 border-slate-100 text-slate-900 focus:bg-white';

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          {uiLabels.inventoryList} ({products.length})
        </h2>
        {cart.length > 0 && (
          <button
            onClick={() => setCart([])}
            className="text-[10px] font-bold uppercase tracking-widest text-red-400 hover:text-red-500 transition-colors"
          >
            Clear Cart ({cartCount})
          </button>
        )}
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={inventorySearch}
          onChange={(e) => setInventorySearch(e.target.value)}
          placeholder={uiLabels.searchPlaceholder}
          className={`w-full pl-10 pr-9 py-2.5 text-sm border rounded-xl focus:outline-none transition-all ${inputBg}`}
        />
        {inventorySearch && (
          <button
            onClick={() => setInventorySearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {cart.length > 0 && (
        <div className={`p-5 border rounded-2xl space-y-4 ${subtleBg}`}>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
              <ShoppingCart className="w-3.5 h-3.5" />
              Order Cart • {cart.length} {cart.length === 1 ? 'item' : 'items'} ({cartCount} qty)
            </span>
            <span className="text-sm font-bold tabular-nums">₹{cartTotal}</span>
          </div>

          <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
            {cart.map(item => (
              <div key={item.id} className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs ${cardBg}`}>
                <div className="min-w-0 pr-2">
                  <p className="font-semibold truncate">{item.name}</p>
                  <p className="text-[10px] text-slate-400">₹{item.price} × {item.qty} {item.unit}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold tabular-nums">₹{Number((item.price * item.qty).toFixed(2))}</span>
                  <button
                    onClick={() => updateCartQty(item.id, -1)}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center ${isDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-50 text-slate-600'}`}
                    aria-label={`Decrease ${item.name}`}
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-4 text-center font-bold tabular-nums">{item.qty}</span>
                  <button
                    onClick={() => updateCartQty(item.id, 1)}
                    disabled={item.qty >= item.stock}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center disabled:opacity-40 ${isDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-50 text-slate-600'}`}
                    aria-label={`Increase ${item.name}`}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => removeFromCart(item.id)}
                    className="p-1 text-slate-400 hover:text-red-500 transition-colors"
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPaymentMode('cash')}
              className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                paymentMode === 'cash'
                  ? (isDarkMode ? 'bg-white text-black border-white' : 'bg-black text-white border-black')
                  : (isDarkMode ? 'bg-slate-900 text-slate-400 border-slate-700' : 'bg-white text-slate-500 border-slate-200')
              }`}
            >
              {uiLabels.cashPaid}
            </button>
            <button
              type="button"
              onClick={() => {
                setPaymentMode('udhaar');
                if (orderCustomer === 'Cash Customer' && customers.length > 0) {
                  setOrderCustomer(customers[0].name);
                }
              }}
              className={`flex-1 py-1.5 rounded-lg text-[11px] font-bold border transition-all ${
                paymentMode === 'udhaar'
                  ? 'bg-red-500 text-white border-red-500'
                  : (isDarkMode ? 'bg-slate-900 text-slate-400 border-slate-700' : 'bg-white text-slate-500 border-slate-200')
              }`}
            >
              {uiLabels.addToUdhaar}
            </button>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <select
              value={orderCustomer}
              onChange={(e) => setOrderCustomer(e.target.value)}
              className={`flex-1 text-xs font-medium px-3 py-2.5 rounded-xl border focus:outline-none ${isDarkMode ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}`}
            >
              {paymentMode === 'cash' && <option value="Cash Customer">Cash Customer</option>}
              {customers.map(c => (
                <option key={c.id} value={c.name}>{c.name} (₹{c.balance})</option>
              ))}
            </select>
            <button
              onClick={onPlaceOrder}
              disabled={placingOrder}
              className={`px-5 py-2.5 rounded-xl text-xs font-bold hover:opacity-90 active:scale-[0.98] disabled:opacity-50 transition-all whitespace-nowrap ${
                paymentMode === 'udhaar'
                  ? 'bg-red-500 text-white'
                  : (isDarkMode ? 'bg-white text-black' : 'bg-black text-white')
              }`}
            >
              {placingOrder ? 'Placing...' : `${uiLabels.placeOrder} • ₹${cartTotal}`}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3">
        {filteredProducts.map(p => {
          const inCart = cart.find(it => it.id === p.id);
          const outOfStock = p.stock <= 0;
          return (
            <div
              key={p.id}
              className={`flex items-center justify-between p-4 border rounded-2xl transition-all ${
                inCart
                  ? (isDarkMode ? 'border-white bg-slate-800/60' : 'border-black bg-slate-50/50')
                  : `${cardBg} hover:border-slate-300`
              }`}
            >
              <div className="text-left min-w-0 pr-3">
                <p className="text-sm font-semibold truncate">
                  {p.name}{' '}
                  {p.hindi_name && (
                    <span className="text-[11px] font-normal text-slate-400">({p.hindi_name})</span>
                  )}
                </p>
                <p className="text-[11px] text-slate-400 font-medium">
                  ₹{p.price}/{p.unit} •{' '}
                  <span className={p.stock < 10 ? 'text-red-500 font-semibold' : ''}>{p.stock} left</span>
                </p>
              </div>

              {inCart ? (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => updateCartQty(p.id, -1)}
                    className={`w-8 h-8 rounded-full border flex items-center justify-center transition-all ${isDarkMode ? 'border-slate-700 bg-slate-800 text-slate-200' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'}`}
                    aria-label={`Remove one ${p.name}`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-6 text-center text-xs font-bold tabular-nums">{inCart.qty}</span>
                  <button
                    onClick={() => updateCartQty(p.id, 1)}
                    disabled={inCart.qty >= p.stock}
                    className={`w-8 h-8 rounded-full flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition-all ${isDarkMode ? 'bg-white text-black' : 'bg-black text-white'}`}
                    aria-label={`Add one more ${p.name}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => addToCart(p)}
                  disabled={outOfStock}
                  className={`w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-40 transition-all shrink-0 ${isDarkMode ? 'bg-slate-800 text-slate-300 hover:bg-white hover:text-black' : 'bg-slate-50 text-slate-400 hover:text-black hover:bg-slate-100'}`}
                  aria-label={`Add ${p.name} to order`}
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}
        {filteredProducts.length === 0 && (
          <p className="text-center text-xs text-slate-400 py-8">No items match "{inventorySearch}"</p>
        )}
      </div>
    </div>
  );
}
