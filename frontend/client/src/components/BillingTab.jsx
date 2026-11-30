import React, { useState } from 'react';
import { Search, X, ShoppingCart, Minus, Plus, Trash2 } from 'lucide-react';
import { PRODUCT_CATEGORIES, getItemMeta } from '../data/mockData';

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
  const [selectedCategory, setSelectedCategory] = useState('All');

  const q = inventorySearch.trim().toLowerCase();
  const filteredProducts = products.filter(p => {
    const meta = getItemMeta(p.name);
    const cat = p.category || meta.category;
    const matchesSearch = !q || p.name?.toLowerCase().includes(q) || p.hindi_name?.toLowerCase().includes(q);
    const matchesCategory =
      selectedCategory === 'All' ||
      (selectedCategory === 'Low Stock' ? Number(p.stock) < 10 : cat === selectedCategory);
    return matchesSearch && matchesCategory;
  });

  const cartCount = cart.reduce((sum, it) => sum + it.qty, 0);
  const cartTotal = Number(cart.reduce((sum, it) => sum + it.price * it.qty, 0).toFixed(2));

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100';
  const subtleBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-amber-50/40 border-amber-200/70';
  const inputBg = isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900';

  const renderCartPanel = () => (
    <div className={`p-5 border rounded-2xl space-y-4 ${subtleBg}`}>
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold text-amber-600 uppercase tracking-widest flex items-center gap-1.5">
          <ShoppingCart className="w-3.5 h-3.5" />
          Order Cart {cart.length > 0 ? `• ${cart.length} ${cart.length === 1 ? 'item' : 'items'} (${cartCount} qty)` : ''}
        </span>
        {cart.length > 0 && (
          <button
            onClick={() => setCart([])}
            className="text-[10px] font-bold uppercase tracking-widest text-red-500 hover:text-red-600 transition-colors"
          >
            Clear
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="py-6 text-center space-y-1">
          <p className="text-xs font-semibold text-slate-400">Your cart is empty</p>
          <p className="text-[11px] text-slate-400">Tap + on any inventory item to build a multi-item bill.</p>
        </div>
      ) : (
        <>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {cart.map(item => (
              <div key={item.id} className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs ${cardBg}`}>
                <div className="min-w-0 pr-2">
                  <p className="font-semibold truncate">{getItemMeta(item.name).emoji} {item.name}</p>
                  <p className="text-[10px] text-slate-400">₹{item.price} × {item.qty} {item.unit}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-bold tabular-nums mr-1">₹{Number((item.price * item.qty).toFixed(2))}</span>
                  <button
                    onClick={() => updateCartQty(item.id, -1)}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center ${isDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-600'}`}
                    aria-label={`Decrease ${item.name}`}
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="w-4 text-center font-bold tabular-nums">{item.qty}</span>
                  <button
                    onClick={() => updateCartQty(item.id, 1)}
                    disabled={item.qty >= item.stock}
                    className={`w-6 h-6 rounded-lg flex items-center justify-center disabled:opacity-40 ${isDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-600'}`}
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
              className={`flex-1 py-2 rounded-xl text-[11px] font-bold border transition-all ${
                paymentMode === 'cash'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : (isDarkMode ? 'bg-slate-950 text-slate-400 border-slate-700' : 'bg-white text-slate-500 border-slate-200')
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
              className={`flex-1 py-2 rounded-xl text-[11px] font-bold border transition-all ${
                paymentMode === 'udhaar'
                  ? 'bg-red-500 text-white border-red-500'
                  : (isDarkMode ? 'bg-slate-950 text-slate-400 border-slate-700' : 'bg-white text-slate-500 border-slate-200')
              }`}
            >
              {uiLabels.addToUdhaar}
            </button>
          </div>

          <div className="space-y-2 pt-1">
            <select
              value={orderCustomer}
              onChange={(e) => setOrderCustomer(e.target.value)}
              className={`w-full text-xs font-medium px-3 py-2.5 rounded-xl border focus:outline-none ${isDarkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}`}
            >
              {paymentMode === 'cash' && <option value="Cash Customer">Cash Customer</option>}
              {customers.map(c => (
                <option key={c.id} value={c.name}>{c.name} (₹{c.balance})</option>
              ))}
            </select>
            <button
              onClick={onPlaceOrder}
              disabled={placingOrder}
              className={`w-full py-3 rounded-xl text-xs font-extrabold hover:opacity-95 active:scale-[0.98] disabled:opacity-50 transition-all shadow-md ${
                paymentMode === 'udhaar'
                  ? 'bg-red-500 text-white shadow-red-500/20'
                  : 'bg-amber-500 text-slate-950 shadow-amber-500/20'
              }`}
            >
              {placingOrder ? 'Placing...' : `${uiLabels.placeOrder} • ₹${cartTotal}`}
            </button>
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className="lg:grid lg:grid-cols-12 lg:gap-6 space-y-5 lg:space-y-0">
      {/* Left column: Search, Categories & Inventory Grid */}
      <div className="lg:col-span-7 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            {uiLabels.inventoryList} ({filteredProducts.length}/{products.length})
          </h2>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={inventorySearch}
            onChange={(e) => setInventorySearch(e.target.value)}
            placeholder={uiLabels.searchPlaceholder}
            className={`w-full pl-10 pr-9 py-2.5 text-sm border rounded-xl focus:outline-none focus:border-amber-500 transition-all ${inputBg}`}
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

        {/* Category Filter Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[...PRODUCT_CATEGORIES, 'Low Stock'].map(cat => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap border transition-all ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-500 shadow-sm'
                    : (isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white' : 'bg-white border-slate-200 text-slate-500 hover:text-black')
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Mobile inline cart (hidden on lg where right sidebar shows it sticky) */}
        <div className="lg:hidden">
          {cart.length > 0 && renderCartPanel()}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-16 lg:pb-0">
          {filteredProducts.map(p => {
            const inCart = cart.find(it => it.id === p.id);
            const outOfStock = p.stock <= 0;
            const meta = getItemMeta(p.name);
            return (
              <div
                key={p.id}
                className={`flex items-center justify-between p-4 border rounded-2xl transition-all ${
                  inCart
                    ? (isDarkMode ? 'border-amber-400 bg-amber-500/10' : 'border-amber-400 bg-amber-50/40')
                    : `${cardBg} hover:border-slate-300`
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 ${isDarkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
                    {meta.emoji}
                  </div>
                  <div className="text-left min-w-0">
                    <p className="text-sm font-semibold truncate">{p.name}</p>
                    {p.hindi_name && <p className="text-[10px] text-slate-400 truncate">{p.hindi_name}</p>}
                    <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                      ₹{p.price}/{p.unit} •{' '}
                      <span className={p.stock < 10 ? 'text-red-500 font-semibold' : 'text-emerald-600'}>{p.stock} left</span>
                    </p>
                  </div>
                </div>

                {inCart ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => updateCartQty(p.id, -1)}
                      className={`w-7 h-7 rounded-full border flex items-center justify-center transition-all ${isDarkMode ? 'border-slate-700 bg-slate-800 text-slate-200' : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'}`}
                      aria-label={`Remove one ${p.name}`}
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <span className="w-5 text-center text-xs font-bold tabular-nums">{inCart.qty}</span>
                    <button
                      onClick={() => updateCartQty(p.id, 1)}
                      disabled={inCart.qty >= p.stock}
                      className="w-7 h-7 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center hover:bg-amber-400 disabled:opacity-40 transition-all"
                      aria-label={`Add one more ${p.name}`}
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => addToCart(p)}
                    disabled={outOfStock}
                    className={`w-8 h-8 rounded-full flex items-center justify-center disabled:opacity-40 transition-all shrink-0 ${isDarkMode ? 'bg-slate-800 text-slate-300 hover:bg-amber-500 hover:text-slate-950' : 'bg-slate-100 text-slate-500 hover:bg-amber-500 hover:text-slate-950'}`}
                    aria-label={`Add ${p.name} to order`}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
              </div>
            );
          })}
          {filteredProducts.length === 0 && (
            <p className="col-span-full text-center text-xs text-slate-400 py-8">No items match your filter.</p>
          )}
        </div>
      </div>

      {/* Desktop Right Column: Pinned Sticky Order Cart */}
      <div className="hidden lg:block lg:col-span-5">
        <div className="sticky top-24">
          {renderCartPanel()}
        </div>
      </div>

      {/* Mobile Sticky Checkout Bar above bottom tab bar */}
      {cart.length > 0 && (
        <div className="lg:hidden fixed bottom-[70px] left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-md z-30">
          <div className={`px-4 py-3 rounded-2xl border shadow-xl flex items-center justify-between gap-3 ${isDarkMode ? 'bg-slate-900 border-slate-700 text-white' : 'bg-slate-900 border-slate-800 text-white'}`}>
            <div className="min-w-0">
              <p className="text-[10px] text-amber-400 font-bold uppercase tracking-wider">
                {cart.length} {cart.length === 1 ? 'item' : 'items'} • {cartCount} qty ({paymentMode === 'udhaar' ? 'Udhaar' : 'Cash'})
              </p>
              <p className="text-sm font-extrabold tabular-nums">₹{cartTotal}</p>
            </div>
            <button
              onClick={onPlaceOrder}
              disabled={placingOrder}
              className={`px-4 py-2 rounded-xl text-xs font-extrabold shrink-0 transition-all active:scale-95 ${
                paymentMode === 'udhaar' ? 'bg-red-500 text-white' : 'bg-amber-500 text-slate-950'
              }`}
            >
              {placingOrder ? 'Placing...' : uiLabels.placeOrder}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
