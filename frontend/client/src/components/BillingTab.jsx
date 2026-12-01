import React, { useState } from 'react';
import { Search, X, ShoppingCart, Minus, Plus, Trash2, ScanBarcode, QrCode, UserPlus, PauseCircle } from 'lucide-react';
import { PRODUCT_CATEGORIES, getItemMeta } from '../data/mockData';
import { BarcodeScannerModal, SkuBadge } from './PosVisuals';

export default function BillingTab({
  isDarkMode,
  uiLabels,
  products,
  customers,
  currentUser,
  cart,
  setCart,
  heldBills = [],
  onHoldCurrentBill,
  onResumeHeldBill,
  inventorySearch,
  setInventorySearch,
  searchInputRef,
  orderCustomer,
  setOrderCustomer,
  paymentMode,
  setPaymentMode,
  splitCashAmount,
  setSplitCashAmount,
  discountInput,
  setDiscountInput,
  discountMode,
  setDiscountMode,
  gstRate,
  setGstRate,
  gstMode,
  setGstMode,
  placingOrder,
  addToCart,
  updateCartQty,
  removeFromCart,
  onPlaceOrder,
  onQuickAddCustomer,
  onNotify
}) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [customItem, setCustomItem] = useState({ name: '', price: '', gst_rate: '0' });
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [showQuickCust, setShowQuickCust] = useState(false);
  const [quickCust, setQuickCust] = useState({ name: '', phone: '' });
  const [customerPhoneInput, setCustomerPhoneInput] = useState('');
  const [phonePromptModal, setPhonePromptModal] = useState(false);
  const [promptCustName, setPromptCustName] = useState('');
  const [promptCustPhone, setPromptCustPhone] = useState('');
  const [tenderedInput, setTenderedInput] = useState('');

  React.useEffect(() => {
    const matched = customers.find(c => c.name === orderCustomer);
    setCustomerPhoneInput(matched?.phone && matched.phone !== 'N/A' ? matched.phone : '');
  }, [orderCustomer, customers]);

  const isRameshShop = currentUser?.shopId === 'shop_01' || currentUser?.phone === '9876543210';

  const q = inventorySearch.trim().toLowerCase();
  const filteredProducts = products.filter(p => {
    const meta = getItemMeta(p.name);
    const cat = p.category || meta.category;
    const matchesSearch =
      !q ||
      p.name?.toLowerCase().includes(q) ||
      p.hindi_name?.toLowerCase().includes(q) ||
      (p.barcode && p.barcode.toLowerCase().includes(q));
    const matchesCategory =
      selectedCategory === 'All' ||
      (selectedCategory === 'Low Stock' ? Number(p.stock) < 10 : cat === selectedCategory);
    return matchesSearch && matchesCategory;
  });

  const cartCount = cart.reduce((sum, it) => sum + it.qty, 0);
  const subtotal = Number(cart.reduce((sum, it) => sum + it.price * it.qty, 0).toFixed(2));
  const rawDisc = Number(discountInput || 0);
  const discountAmount = discountMode === 'pct'
    ? Number(Math.min(subtotal, (subtotal * Math.min(100, Math.max(0, rawDisc))) / 100).toFixed(2))
    : Number(Math.min(subtotal, Math.max(0, rawDisc)).toFixed(2));
  const taxable = Math.max(0, subtotal - discountAmount);

  const itemWiseGstAmount = Number(
    cart.reduce((sum, it) => {
      const lineTotal = it.price * it.qty;
      const lineShare = subtotal > 0 ? (lineTotal / subtotal) * taxable : 0;
      return sum + (lineShare * Number(it.gst_rate || 0)) / 100;
    }, 0).toFixed(2)
  );
  const billGstAmount = Number(((taxable * Number(gstRate || 0)) / 100).toFixed(2));
  const gstAmount = gstMode === 'item' ? itemWiseGstAmount : billGstAmount;
  const effectiveGstRate = gstMode === 'item'
    ? (taxable > 0 ? Number(((gstAmount / taxable) * 100).toFixed(1)) : 0)
    : Number(gstRate || 0);
  const grandTotal = Number((taxable + gstAmount).toFixed(2));

  const paidNow = paymentMode === 'split'
    ? Math.min(grandTotal, Math.max(0, Number(splitCashAmount || 0)))
    : (paymentMode === 'udhaar' ? 0 : grandTotal);
  const udhaarPortion = Number(Math.max(0, grandTotal - paidNow).toFixed(2));

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const inputBg = isDarkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900';

  const handleDetectedBarcode = (code) => {
    const clean = String(code || '').trim();
    const match = products.find(p => p.barcode === clean);
    if (match) {
      addToCart(match);
      onNotify?.(`Added ${match.name} via barcode`);
    } else {
      setInventorySearch(clean);
      onNotify?.(`No SKU matched barcode ${clean}`);
    }
  };

  const handleSearchKeyDown = (e) => {
    if (e.key !== 'Enter' || !q) return;
    const barcodeHit = products.find(p => p.barcode && p.barcode.toLowerCase() === q);
    const exactHit = barcodeHit || (filteredProducts.length === 1 ? filteredProducts[0] : null);
    if (exactHit) {
      e.preventDefault();
      addToCart(exactHit);
      setInventorySearch('');
      onNotify?.(`Added ${exactHit.name} to bill`);
    }
  };

  const handleAddCustomItem = (e) => {
    e.preventDefault();
    const price = Number(customItem.price);
    if (!customItem.name.trim() || Number.isNaN(price) || price <= 0) return;
    setCart(prev => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        name: customItem.name.trim(),
        price,
        cost_price: Number((price * 0.8).toFixed(2)),
        unit: 'item',
        stock: 999,
        qty: 1,
        gst_rate: Number(customItem.gst_rate || 0),
        isCustom: true
      }
    ]);
    setCustomItem({ name: '', price: '', gst_rate: '0' });
    setShowCustomForm(false);
  };

  const upiId = currentUser?.upiId || 'rameshkirana@upi';
  const upiPayUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(currentUser?.shopName || 'Kirana Store')}&am=${encodeURIComponent(paidNow)}&cu=INR`;

  const tenderedNum = tenderedInput !== '' ? Number(tenderedInput) : grandTotal;
  const changeReturned = paymentMode === 'cash' && tenderedNum > grandTotal
    ? Number((tenderedNum - grandTotal).toFixed(2))
    : 0;

  const renderCartPanel = () => (
    <div className={`p-5 border rounded-2xl space-y-4 ${cardBg} shadow-sm`}>
      <div className="flex items-center justify-between pb-2 border-b border-slate-500/15 gap-2">
        <span className="text-sm font-bold flex items-center gap-2">
          <ShoppingCart className="w-4 h-4 text-teal-600" />
          Current Bill {cart.length > 0 ? `(${cartCount})` : ''}
        </span>
        <div className="flex items-center gap-2">
          {cart.length > 0 && onHoldCurrentBill && (
            <button
              type="button"
              onClick={onHoldCurrentBill}
              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 hover:underline"
              title="Park this bill to serve another customer"
            >
              <PauseCircle className="w-3.5 h-3.5" /> Hold
            </button>
          )}
          {cart.length > 0 && (
            <button
              onClick={() => { setCart([]); setTenderedInput(''); }}
              className="text-xs font-semibold text-red-600 hover:underline"
            >
              Clear All
            </button>
          )}
        </div>
      </div>

      {heldBills.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {heldBills.map((hb, idx) => (
            <button
              key={hb.id}
              type="button"
              onClick={() => onResumeHeldBill?.(hb.id)}
              className={`px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap ${isDarkMode ? 'border-amber-500/30 bg-amber-500/10 text-amber-300' : 'border-amber-300 bg-amber-50 text-amber-800'}`}
            >
              Resume Hold #{idx + 1} ({hb.cart.length})
            </button>
          ))}
        </div>
      )}

      {cart.length === 0 ? (
        <div className="py-8 text-center space-y-1.5">
          <p className="text-sm font-semibold text-slate-500">Bill is empty</p>
          <p className="text-xs text-slate-400">Tap + on an item, scan a barcode, or add a custom item.</p>
        </div>
      ) : (
        <>
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {cart.map(item => (
              <div key={item.id} className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-xs ${isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div className="flex items-center gap-2.5 min-w-0 pr-2">
                  <SkuBadge name={item.name} imageUrl={item.image_url} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      ₹{item.price} × {item.qty} {item.unit}
                      {Number(item.gst_rate) > 0 ? ` • ${item.gst_rate}% GST` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-sm font-bold tabular-nums mr-1">₹{Number((item.price * item.qty).toFixed(2))}</span>
                  <button
                    onClick={() => updateCartQty(item.id, -1)}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center ${isDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-white border border-slate-200 text-slate-700'}`}
                    aria-label={`Decrease ${item.name}`}
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-5 text-center text-xs font-bold tabular-nums">{item.qty}</span>
                  <button
                    onClick={() => updateCartQty(item.id, 1)}
                    disabled={item.qty >= item.stock}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center disabled:opacity-40 ${isDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-white border border-slate-200 text-slate-700'}`}
                    aria-label={`Increase ${item.name}`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => removeFromCart(item.id)}
                    className="p-2 text-slate-400 hover:text-red-500 transition-colors"
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div className="flex items-center gap-1">
              <input
                type="number"
                min="0"
                step="0.5"
                placeholder="Discount"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className={`w-full px-3 py-2 text-xs rounded-xl border ${inputBg}`}
              />
              <button
                type="button"
                onClick={() => setDiscountMode(discountMode === 'flat' ? 'pct' : 'flat')}
                className={`px-3 py-2 rounded-xl border text-xs font-bold shrink-0 ${isDarkMode ? 'border-slate-700 bg-slate-800' : 'border-slate-300 bg-white'}`}
              >
                {discountMode === 'flat' ? '₹' : '%'}
              </button>
            </div>
            <div className="flex items-center gap-1">
              <select
                value={gstMode === 'item' ? 'item' : String(gstRate)}
                onChange={(e) => {
                  if (e.target.value === 'item') setGstMode('item');
                  else {
                    setGstMode('bill');
                    setGstRate(Number(e.target.value));
                  }
                }}
                className={`w-full px-3 py-2 text-xs rounded-xl border font-medium ${inputBg}`}
              >
                <option value="0">GST 0%</option>
                <option value="5">Bill GST 5%</option>
                <option value="12">Bill GST 12%</option>
                <option value="18">Bill GST 18%</option>
                <option value="item">Item-wise Slabs</option>
              </select>
            </div>
          </div>

          <div className="text-xs space-y-1.5 pt-2 border-t border-slate-500/15">
            <div className="flex justify-between text-slate-500"><span>Subtotal</span><span className="tabular-nums font-medium">₹{subtotal}</span></div>
            {discountAmount > 0 && <div className="flex justify-between text-emerald-600"><span>Discount</span><span className="tabular-nums font-medium">-₹{discountAmount}</span></div>}
            {gstAmount > 0 && (
              <div className="flex justify-between text-slate-500">
                <span>{gstMode === 'item' ? 'Item-wise GST' : `GST (${gstRate}%)`}</span>
                <span className="tabular-nums font-medium">+₹{gstAmount}</span>
              </div>
            )}
            <div className="flex justify-between font-extrabold text-base pt-1.5 border-t border-slate-500/15">
              <span>Grand Total</span>
              <span className="tabular-nums">₹{grandTotal}</span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[
              { id: 'cash', label: 'Cash', activeCls: 'bg-teal-700 text-white border-teal-700' },
              { id: 'upi', label: 'UPI QR', activeCls: 'bg-sky-700 text-white border-sky-700' },
              { id: 'udhaar', label: 'Udhaar', activeCls: 'bg-red-600 text-white border-red-600' },
              { id: 'split', label: 'Split', activeCls: 'bg-amber-600 text-white border-amber-600' }
            ].map(mode => (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setPaymentMode(mode.id);
                  if ((mode.id === 'udhaar' || mode.id === 'split') && orderCustomer === 'Cash Customer' && customers.length > 0) {
                    setOrderCustomer(customers[0].name);
                  }
                  if (mode.id === 'split') {
                    setSplitCashAmount(String(Math.round(grandTotal / 2)));
                  }
                }}
                className={`min-h-[40px] py-2 rounded-xl text-xs font-bold border transition-all ${
                  paymentMode === mode.id
                    ? mode.activeCls
                    : (isDarkMode ? 'bg-slate-950 text-slate-400 border-slate-700' : 'bg-white text-slate-600 border-slate-300')
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {paymentMode === 'split' && (
            <div className={`p-3 rounded-xl border text-xs space-y-2 ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-amber-50/70 border-amber-200'}`}>
              <div className="flex items-center justify-between gap-2">
                <label className="font-semibold">Paid Cash / UPI (₹)</label>
                <input
                  type="number"
                  min="0"
                  max={grandTotal}
                  step="1"
                  value={splitCashAmount}
                  onChange={(e) => setSplitCashAmount(e.target.value)}
                  className={`w-28 px-2.5 py-1.5 rounded-lg border text-right font-bold ${inputBg}`}
                />
              </div>
              <div className="flex justify-between text-red-600 font-semibold">
                <span>Remaining to Udhaar:</span>
                <span>₹{udhaarPortion}</span>
              </div>
            </div>
          )}

          {paymentMode === 'cash' && grandTotal > 0 && (
            <div className={`p-3 rounded-xl border text-xs space-y-2 ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <div className="flex items-center justify-between gap-2">
                <label className="font-semibold text-slate-500">Cash Tendered (₹)</label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  placeholder={String(grandTotal)}
                  value={tenderedInput}
                  onChange={(e) => setTenderedInput(e.target.value)}
                  className={`w-28 px-2.5 py-1.5 rounded-lg border text-right font-bold ${inputBg}`}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex gap-1">
                  {[grandTotal, 100, 200, 500].filter((v, i, a) => v > 0 && a.indexOf(v) === i).map(amt => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setTenderedInput(String(amt))}
                      className={`px-2 py-1 rounded border text-[11px] font-semibold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 bg-white hover:bg-slate-100'}`}
                    >
                      {amt === grandTotal ? 'Exact' : `₹${amt}`}
                    </button>
                  ))}
                </div>
                <span className={`font-bold ${changeReturned > 0 ? 'text-emerald-600' : 'text-slate-500'}`}>
                  Change: ₹{changeReturned}
                </span>
              </div>
            </div>
          )}

          {paymentMode === 'upi' && paidNow > 0 && (
            <div className={`p-3 rounded-xl border flex items-center gap-3 ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-sky-50 border-sky-200'}`}>
              {isRameshShop ? (
                <img
                  src="/ramesh-upi-qr.jpg"
                  alt="Ramesh Shop Payment QR"
                  className="w-16 h-16 rounded-lg border border-slate-300 bg-white p-0.5 object-contain shrink-0"
                />
              ) : (
                <QrCode className="w-8 h-8 text-sky-600 shrink-0" />
              )}
              <div className="min-w-0 text-xs">
                <p className="font-bold">Collect ₹{paidNow} {isRameshShop ? 'on Store QR' : `on ${upiId}`}</p>
                <a href={upiPayUri} className="text-sky-600 font-semibold hover:underline">
                  {isRameshShop ? 'Customer can scan QR above or on receipt' : 'Open UPI App / Show QR on Receipt'}
                </a>
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <select
                value={orderCustomer}
                onChange={(e) => setOrderCustomer(e.target.value)}
                className={`flex-1 text-xs font-medium px-3.5 py-2.5 rounded-xl border focus:outline-none ${inputBg}`}
              >
                {(paymentMode === 'cash' || paymentMode === 'upi') && <option value="Cash Customer">Cash Customer</option>}
                {customers.map(c => (
                  <option key={c.id} value={c.name}>{c.name} ({c.phone && c.phone !== 'N/A' ? c.phone : 'No Ph'} • ₹{c.balance})</option>
                ))}
              </select>
              {onQuickAddCustomer && (
                <button
                  type="button"
                  onClick={() => setShowQuickCust(!showQuickCust)}
                  className={`p-2.5 rounded-xl border text-xs font-semibold shrink-0 ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}
                  title="Quick add customer"
                >
                  <UserPlus className="w-4 h-4 text-teal-600" />
                </button>
              )}
            </div>

            <input
              type="tel"
              placeholder="Customer Mobile / WhatsApp No. (optional)"
              value={customerPhoneInput}
              onChange={(e) => setCustomerPhoneInput(e.target.value)}
              className={`w-full text-xs px-3.5 py-2 rounded-xl border focus:outline-none ${inputBg}`}
            />

            {showQuickCust && (
              <div className={`p-3 rounded-xl border space-y-2 ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="Customer name"
                    value={quickCust.name}
                    onChange={(e) => setQuickCust({ ...quickCust, name: e.target.value })}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs ${inputBg}`}
                  />
                  <input
                    type="text"
                    placeholder="Phone (opt)"
                    value={quickCust.phone}
                    onChange={(e) => setQuickCust({ ...quickCust, phone: e.target.value })}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs ${inputBg}`}
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button type="button" onClick={() => setShowQuickCust(false)} className="text-xs text-slate-500 px-2 py-1">Cancel</button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!quickCust.name.trim()) return;
                      onQuickAddCustomer(quickCust.name, quickCust.phone);
                      setQuickCust({ name: '', phone: '' });
                      setShowQuickCust(false);
                    }}
                    className="px-3 py-1 rounded-lg bg-teal-700 text-white text-xs font-bold"
                  >
                    Save &amp; Select
                  </button>
                </div>
              </div>
            )}
            <button
              onClick={async () => {
                const digits = customerPhoneInput.replace(/\D/g, '');
                if (digits.length < 10) {
                  setPromptCustName(orderCustomer === 'Cash Customer' ? '' : orderCustomer);
                  setPromptCustPhone(customerPhoneInput);
                  setPhonePromptModal(true);
                  return;
                }
                await onPlaceOrder({
                  subtotal,
                  discount: discountAmount,
                  gstRate: effectiveGstRate,
                  gstAmount,
                  total: grandTotal,
                  paymentMode,
                  paidAmount: paidNow,
                  udhaarAmount: udhaarPortion,
                  tenderedAmount: paymentMode === 'cash' ? tenderedNum : null,
                  changeReturned,
                  customerName: orderCustomer,
                  customerPhone: customerPhoneInput.trim()
                });
                setTenderedInput('');
                setCustomerPhoneInput('');
              }}
              disabled={placingOrder}
              className={`w-full min-h-[44px] py-3 rounded-xl text-sm font-bold text-white hover:opacity-95 active:scale-[0.99] disabled:opacity-50 transition-all shadow-sm ${
                paymentMode === 'udhaar' ? 'bg-red-600' : paymentMode === 'split' ? 'bg-amber-600' : 'bg-teal-700'
              }`}
            >
              {placingOrder ? 'Processing...' : `${uiLabels.placeOrder} • ₹${grandTotal}`}
            </button>
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className="lg:grid lg:grid-cols-12 lg:gap-6 space-y-5 lg:space-y-0">
      <div className="lg:col-span-7 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            {uiLabels.inventoryList} ({filteredProducts.length}/{products.length})
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${isDarkMode ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}
            >
              <ScanBarcode className="w-4 h-4 text-teal-600" />
              Scan Barcode
            </button>
            <button
              type="button"
              onClick={() => setShowCustomForm(!showCustomForm)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
            >
              + Custom Item
            </button>
          </div>
        </div>

        {showCustomForm && (
          <form onSubmit={handleAddCustomItem} className={`p-4 border rounded-xl grid grid-cols-1 sm:grid-cols-4 gap-2 ${cardBg}`}>
            <input
              type="text"
              placeholder="Item name (e.g. Chana)"
              value={customItem.name}
              onChange={(e) => setCustomItem({ ...customItem, name: e.target.value })}
              className={`sm:col-span-2 px-3 py-2 text-xs rounded-xl border ${inputBg}`}
              required
            />
            <input
              type="number"
              min="1"
              step="0.5"
              placeholder="Price (₹)"
              value={customItem.price}
              onChange={(e) => setCustomItem({ ...customItem, price: e.target.value })}
              className={`px-3 py-2 text-xs rounded-xl border ${inputBg}`}
              required
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800">
              Add to Bill
            </button>
          </form>
        )}

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            value={inventorySearch}
            onChange={(e) => setInventorySearch(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder={`${uiLabels.searchPlaceholder} (Press / to focus, Enter to add exact match)`}
            className={`w-full pl-10 pr-10 py-3 border rounded-xl text-sm focus:outline-none focus:border-teal-600 transition-all ${inputBg}`}
          />
          {inventorySearch && (
            <button
              onClick={() => setInventorySearch('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[...PRODUCT_CATEGORIES, 'Low Stock'].map(cat => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-all ${
                  active
                    ? (cat === 'Low Stock' ? 'bg-red-600 text-white border-red-600' : 'bg-teal-700 text-white border-teal-700')
                    : (isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300')
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        <div className="lg:hidden">{renderCartPanel()}</div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[540px] overflow-y-auto pr-1">
          {filteredProducts.length === 0 ? (
            <div className={`col-span-full p-8 border border-dashed rounded-xl text-center text-sm text-slate-500 ${cardBg}`}>
              No matching products found. Use Custom Item above or clear your filter.
            </div>
          ) : filteredProducts.map(p => {
            const inCart = cart.find(c => c.id === p.id);
            const outOfStock = Number(p.stock) <= 0;
            const lowStock = Number(p.stock) < 10;
            return (
              <div key={p.id} className={`p-3.5 border rounded-xl flex justify-between items-center transition-all ${cardBg}`}>
                <div className="flex items-center gap-3 min-w-0 pr-2">
                  <SkuBadge name={p.name} imageUrl={p.image_url} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{p.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      ₹{p.price}/{p.unit} • <span className={lowStock ? 'text-red-500 font-semibold' : ''}>{p.stock} left</span>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {inCart && (
                    <span className="px-2 py-0.5 rounded-md bg-teal-600/15 text-teal-700 dark:text-teal-300 text-xs font-bold tabular-nums">
                      ×{inCart.qty}
                    </span>
                  )}
                  <button
                    onClick={() => addToCart(p)}
                    disabled={outOfStock}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all disabled:opacity-40 ${
                      inCart
                        ? 'bg-teal-700 text-white hover:bg-teal-800'
                        : (isDarkMode ? 'bg-slate-800 text-slate-100 hover:bg-teal-700' : 'bg-slate-100 text-slate-800 hover:bg-teal-700 hover:text-white')
                    }`}
                  >
                    {outOfStock ? 'Out' : '+ Add'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-6 h-fit">
        {renderCartPanel()}
      </div>

      <BarcodeScannerModal
        open={scannerOpen}
        isDarkMode={isDarkMode}
        onClose={() => setScannerOpen(false)}
        onDetected={handleDetectedBarcode}
      />

      {phonePromptModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const finalName = promptCustName.trim() || orderCustomer || 'Cash Customer';
              const finalPhone = promptCustPhone.trim();
              setPhonePromptModal(false);
              await onPlaceOrder({
                subtotal,
                discount: discountAmount,
                gstRate: effectiveGstRate,
                gstAmount,
                total: grandTotal,
                paymentMode,
                paidAmount: paidNow,
                udhaarAmount: udhaarPortion,
                tenderedAmount: paymentMode === 'cash' ? tenderedNum : null,
                changeReturned,
                customerName: finalName,
                customerPhone: finalPhone
              });
              setTenderedInput('');
              setCustomerPhoneInput('');
            }}
            className={`w-full max-w-sm rounded-2xl border p-5 space-y-4 shadow-2xl ${cardBg}`}
          >
            <div className="flex items-center justify-between border-b border-slate-500/15 pb-3">
              <h3 className="text-sm font-extrabold">Customer Number for Bill</h3>
              <button type="button" onClick={() => setPhonePromptModal(false)} className="p-1 text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-500">Ask the customer&apos;s mobile number for WhatsApp e-bill &amp; records.</p>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Customer Name</label>
                <input
                  type="text"
                  placeholder="Customer Name (optional)"
                  value={promptCustName}
                  onChange={(e) => setPromptCustName(e.target.value)}
                  className={`w-full px-3.5 py-2.5 text-sm border rounded-xl ${inputBg}`}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Mobile / WhatsApp Number</label>
                <input
                  type="tel"
                  autoFocus
                  placeholder="10-digit WhatsApp / Mobile number"
                  value={promptCustPhone}
                  onChange={(e) => setPromptCustPhone(e.target.value)}
                  className={`w-full px-3.5 py-2.5 text-sm border rounded-xl ${inputBg}`}
                />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  const finalName = promptCustName.trim() || orderCustomer || 'Cash Customer';
                  setPhonePromptModal(false);
                  await onPlaceOrder({
                    subtotal,
                    discount: discountAmount,
                    gstRate: effectiveGstRate,
                    gstAmount,
                    total: grandTotal,
                    paymentMode,
                    paidAmount: paidNow,
                    udhaarAmount: udhaarPortion,
                    tenderedAmount: paymentMode === 'cash' ? tenderedNum : null,
                    changeReturned,
                    customerName: finalName,
                    customerPhone: ''
                  });
                  setTenderedInput('');
                  setCustomerPhoneInput('');
                }}
                className="flex-1 py-2.5 rounded-xl border border-slate-500/25 text-xs font-bold"
              >
                Skip Number
              </button>
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800">
                Save &amp; Generate Bill
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
