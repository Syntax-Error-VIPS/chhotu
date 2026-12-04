import React, { useState, useEffect } from 'react';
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
  const [taxInclusive, setTaxInclusive] = useState(false);
  const [upiRefInput, setUpiRefInput] = useState('');
  const [confirmClearCart, setConfirmClearCart] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [skipWalkinPhone, setSkipWalkinPhone] = useState(() => {
    try { return window.localStorage.getItem('chhotu_skip_walkin_phone') === '1'; } catch { return false; }
  });

  useEffect(() => {
    if (cart.length === 0 && heldBills.length === 0) {
      setMobileCartOpen(false);
    }
  }, [cart.length, heldBills.length]);

  useEffect(() => {
    if (!mobileCartOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileCartOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileCartOpen]);

  useEffect(() => {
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
      const rate = Number(it.gst_rate || 0);
      if (rate <= 0) return sum;
      return sum + (taxInclusive ? (lineShare * rate) / (100 + rate) : (lineShare * rate) / 100);
    }, 0).toFixed(2)
  );
  const billGstRate = Number(gstRate || 0);
  const billGstAmount = billGstRate > 0
    ? Number((taxInclusive ? (taxable * billGstRate) / (100 + billGstRate) : (taxable * billGstRate) / 100).toFixed(2))
    : 0;
  const gstAmount = gstMode === 'item' ? itemWiseGstAmount : billGstAmount;
  const effectiveGstRate = gstMode === 'item'
    ? (taxable > 0 ? Number(((gstAmount / Math.max(1, taxInclusive ? (taxable - gstAmount) : taxable)) * 100).toFixed(1)) : 0)
    : billGstRate;
  const grandTotal = taxInclusive ? Number(taxable.toFixed(2)) : Number((taxable + gstAmount).toFixed(2));

  const setExactCartQty = (item, rawVal) => {
    const parsed = Number(rawVal);
    if (Number.isNaN(parsed)) return;
    if (parsed <= 0) {
      removeFromCart(item.id);
      return;
    }
    const maxStock = Number(item.stock ?? 999);
    const clamped = Math.min(maxStock, Number(parsed.toFixed(3)));
    setCart(prev => prev.map(it => (it.id === item.id ? { ...it, qty: clamped } : it)));
  };

  const toggleCartLineWholesale = (item) => {
    const ws = Number(item.wholesale_price || 0);
    if (!(ws > 0)) return;
    setCart(prev => prev.map(it => {
      if (it.id !== item.id) return it;
      const baseRetail = Number(it.retail_price ?? it.price);
      const nextWs = !it.is_wholesale;
      return {
        ...it,
        retail_price: baseRetail,
        is_wholesale: nextWs,
        price: nextWs ? ws : baseRetail
      };
    }));
  };

  const paidNow = paymentMode === 'split'
    ? Math.min(grandTotal, Math.max(0, Number(splitCashAmount || 0)))
    : (paymentMode === 'udhaar' ? 0 : grandTotal);
  const udhaarPortion = Number(Math.max(0, grandTotal - paidNow).toFixed(2));

  const handleDetectedBarcode = (code) => {
    const clean = String(code || '').trim();
    const match = products.find(p => p.barcode === clean);
    if (match) {
      addToCart(match);
      onNotify?.(`Added ${match.name}`);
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
      onNotify?.(`Added ${exactHit.name}`);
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

  const renderCartPanel = ({ onClose = null } = {}) => (
    <div className={`ui-surface flex flex-col overflow-hidden ${onClose ? 'rounded-t-2xl h-full border-0' : 'rounded-xl lg:h-full'}`}>
      {/* Receipt Header */}
      <div className="px-4 py-3 border-b border-hairline flex items-center justify-between gap-2 shrink-0">
        <span className="text-xs font-bold flex items-center gap-2">
          <ShoppingCart className="w-3.5 h-3.5 text-brand-600" />
          {uiLabels.currentBill || 'Current Bill'} {cart.length > 0 ? `(${cartCount})` : ''}
        </span>
        <div className="flex items-center gap-2.5">
          {cart.length > 0 && onHoldCurrentBill && (
            <button
              type="button"
              onClick={onHoldCurrentBill}
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 hover:underline"
              title="Park this bill to serve another customer"
            >
              <PauseCircle className="w-3.5 h-3.5" /> {uiLabels.holdBill || 'Hold'}
            </button>
          )}
          {cart.length > 0 && (
            confirmClearCart ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => { setCart([]); setTenderedInput(''); setConfirmClearCart(false); }}
                  className="text-xs font-semibold text-red-600 hover:underline"
                >
                  Confirm Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearCart(false)}
                  className="text-xs text-zinc-400 hover:text-zinc-600"
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearCart(true)}
                className="text-xs font-medium text-red-600 hover:underline"
              >
                {uiLabels.clearAll || 'Clear'}
              </button>
            )
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 -mr-1 rounded-lg text-zinc-500 hover:bg-elevated"
              aria-label="Close bill panel"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {heldBills.length > 0 && (
        <div className="px-4 py-2 border-b border-hairline bg-elevated/50 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {heldBills.map((hb, idx) => (
            <button
              key={hb.id}
              type="button"
              onClick={() => onResumeHeldBill?.(hb.id)}
              className="px-2.5 py-1 rounded-md border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[11px] font-semibold whitespace-nowrap"
            >
              Hold #{idx + 1} ({hb.cart.length})
            </button>
          ))}
        </div>
      )}

      {cart.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-12 px-6 text-center space-y-1">
          <ShoppingCart className="w-7 h-7 text-zinc-300 dark:text-zinc-600 mb-1" />
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {uiLabels.emptyBill || 'Tap an item or scan barcode to start billing.'}
          </p>
        </div>
      ) : (
        <>
          {/* Independent Scrolling Line Items */}
          <div className="flex-1 overflow-y-auto divide-y divide-hairline">
            {cart.map(item => (
              <div key={item.id} className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-elevated/40">
                <div className="flex items-center gap-2.5 min-w-0">
                  <SkuBadge name={item.name} imageUrl={item.image_url} category={item.category} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-semibold truncate">{item.name}</p>
                      {Number(item.wholesale_price || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => toggleCartLineWholesale(item)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                            item.is_wholesale
                              ? 'bg-brand-700 text-white border-brand-700'
                              : 'border-hairline text-zinc-500 hover:border-brand-600'
                          }`}
                          title="Toggle Wholesale Rate"
                        >
                          WS ₹{item.wholesale_price}
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 numeral">
                      ₹{item.price} × {item.qty} {item.unit}
                      {Number(item.gst_rate) > 0 ? ` • ${item.gst_rate}% GST` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-xs font-bold numeral mr-1">₹{Number((item.price * item.qty).toFixed(2))}</span>
                  {(item.unit === 'kg' || item.unit === 'litre') && (
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.id, 0.5)}
                      disabled={item.qty + 0.5 > item.stock}
                      className="px-1.5 h-7 rounded-md border border-hairline bg-surface text-[10px] font-semibold hover:bg-elevated disabled:opacity-40 numeral"
                      title={`Add 0.5 ${item.unit}`}
                    >
                      +.5
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.id, -1)}
                    className="w-7 h-7 rounded-md border border-hairline bg-surface flex items-center justify-center hover:bg-elevated"
                    aria-label={`Decrease ${item.name}`}
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0.05"
                    max={item.stock}
                    step="any"
                    value={item.qty}
                    onChange={(e) => setExactCartQty(item, e.target.value)}
                    aria-label={`Quantity for ${item.name}`}
                    className="w-12 h-7 text-center text-xs font-semibold numeral rounded-md border border-hairline bg-surface focus:outline-none focus:border-brand-700"
                  />
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.id, 1)}
                    disabled={item.qty >= item.stock}
                    className="w-7 h-7 rounded-md border border-hairline bg-surface flex items-center justify-center hover:bg-elevated disabled:opacity-40"
                    aria-label={`Increase ${item.name}`}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => removeFromCart(item.id)}
                    className="p-1.5 text-zinc-400 hover:text-red-500 transition-colors"
                    aria-label={`Remove ${item.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Pinned Bottom Totals + Payment Keypad Area */}
          <div className="border-t border-hairline p-4 space-y-3 bg-surface shrink-0">
            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.5"
                  placeholder="Discount"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  className="ui-input w-full !h-8 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setDiscountMode(discountMode === 'flat' ? 'pct' : 'flat')}
                  className="h-8 px-2.5 rounded-lg border border-hairline bg-elevated text-xs font-semibold shrink-0"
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
                  className="ui-input !h-8 text-xs font-medium flex-1"
                >
                  <option value="0">GST 0%</option>
                  <option value="5">Bill GST 5%</option>
                  <option value="12">Bill GST 12%</option>
                  <option value="18">Bill GST 18%</option>
                  <option value="item">Item-wise Slabs</option>
                </select>
                <button
                  type="button"
                  onClick={() => setTaxInclusive(t => !t)}
                  className={`h-8 px-2 rounded-lg border text-[11px] font-semibold shrink-0 transition-colors ${
                    taxInclusive
                      ? 'bg-brand-700 text-white border-brand-700'
                      : 'border-hairline bg-elevated text-zinc-600 dark:text-zinc-300'
                  }`}
                  title="Toggle whether listed item price already includes GST (MRP inclusive)"
                >
                  {taxInclusive ? 'Incl' : '+GST'}
                </button>
              </div>
            </div>

            <div className="text-xs space-y-1 pt-2 border-t border-hairline">
              <div className="flex justify-between text-zinc-500 dark:text-zinc-400"><span>Subtotal</span><span className="numeral font-medium">₹{subtotal}</span></div>
              {discountAmount > 0 && <div className="flex justify-between text-emerald-600"><span>Discount</span><span className="numeral font-medium">-₹{discountAmount}</span></div>}
              {gstAmount > 0 && (
                <div className="flex justify-between text-zinc-500 dark:text-zinc-400">
                  <span>{gstMode === 'item' ? 'Item GST' : `GST (${gstRate}%)`}{taxInclusive ? ' (Incl.)' : ''}</span>
                  <span className="numeral font-medium">{taxInclusive ? '' : '+'}₹{gstAmount}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline font-bold text-base pt-1.5 border-t border-hairline">
                <span>{uiLabels.grandTotal || 'Grand Total'}</span>
                <span className="numeral text-lg">₹{grandTotal}</span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 'cash', label: 'Cash', activeCls: 'bg-brand-700 text-white border-brand-700' },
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
                  className={`h-9 rounded-lg text-xs font-semibold border transition-colors ${
                    paymentMode === mode.id
                      ? mode.activeCls
                      : 'bg-surface border-hairline text-zinc-600 dark:text-zinc-300 hover:bg-elevated'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            {paymentMode === 'split' && (
              <div className="p-2.5 rounded-lg border border-hairline bg-elevated/60 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-medium">Paid Cash / UPI (₹)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max={grandTotal}
                    step="1"
                    value={splitCashAmount}
                    onChange={(e) => setSplitCashAmount(e.target.value)}
                    className="ui-input w-24 !h-7 text-right font-semibold numeral"
                  />
                </div>
                <div className="flex justify-between text-red-600 font-semibold numeral">
                  <span>To Udhaar:</span>
                  <span>₹{udhaarPortion}</span>
                </div>
              </div>
            )}

            {paymentMode === 'cash' && grandTotal > 0 && (
              <div className="p-2.5 rounded-lg border border-hairline bg-elevated/60 text-xs space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-medium text-zinc-500 dark:text-zinc-400">{uiLabels.cashTendered || 'Cash Received (₹)'}</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="1"
                    placeholder={String(grandTotal)}
                    value={tenderedInput}
                    onChange={(e) => setTenderedInput(e.target.value)}
                    className="ui-input w-24 !h-7 text-right font-semibold numeral"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex gap-1">
                    {[grandTotal, 100, 200, 500].filter((v, i, a) => v > 0 && a.indexOf(v) === i).map(amt => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setTenderedInput(String(amt))}
                        className="px-2 py-0.5 rounded border border-hairline bg-surface text-[11px] font-medium hover:bg-elevated numeral"
                      >
                        {amt === grandTotal ? 'Exact' : `₹${amt}`}
                      </button>
                    ))}
                  </div>
                  <span className={`font-semibold numeral ${changeReturned > 0 ? 'text-emerald-600' : 'text-zinc-500'}`}>
                    {uiLabels.changeLabel || 'Change'}: ₹{changeReturned}
                  </span>
                </div>
              </div>
            )}

            {paymentMode === 'upi' && paidNow > 0 && (
              <div className="p-2.5 rounded-lg border border-sky-500/25 bg-sky-500/5 space-y-2">
                <div className="flex items-center gap-3">
                  {isRameshShop ? (
                    <img
                      src="/ramesh-upi-qr.jpg"
                      alt="Ramesh Shop Payment QR"
                      className="w-14 h-14 rounded-md border border-hairline bg-white p-0.5 object-contain shrink-0"
                    />
                  ) : (
                    <QrCode className="w-7 h-7 text-sky-600 shrink-0" />
                  )}
                  <div className="min-w-0 text-xs flex-1">
                    <p className="font-semibold numeral">Collect ₹{paidNow} {isRameshShop ? 'on Store QR' : `on ${upiId}`}</p>
                    <a href={upiPayUri} className="text-sky-600 font-medium hover:underline">
                      {isRameshShop ? 'Customer can scan QR or pay on receipt' : 'Open UPI App / Receipt QR'}
                    </a>
                  </div>
                </div>
                <input
                  type="text"
                  value={upiRefInput}
                  onChange={(e) => setUpiRefInput(e.target.value)}
                  placeholder="Optional UTR / UPI Ref No. (for reconciliation)"
                  className="ui-input w-full !h-7 text-xs font-mono"
                />
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center gap-1.5">
                <select
                  value={orderCustomer}
                  onChange={(e) => setOrderCustomer(e.target.value)}
                  className="ui-input flex-1 !h-9 text-xs font-medium"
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
                    className="w-9 h-9 rounded-lg border border-hairline bg-surface flex items-center justify-center hover:bg-elevated shrink-0"
                    title="Quick add customer"
                  >
                    <UserPlus className="w-4 h-4 text-brand-600" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder={uiLabels.customerPhonePh || 'Customer mobile / WhatsApp (optional)'}
                  value={customerPhoneInput}
                  onChange={(e) => setCustomerPhoneInput(e.target.value)}
                  className="ui-input flex-1 !h-8 text-xs"
                />
                {orderCustomer === 'Cash Customer' && (
                  <label className="inline-flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400 cursor-pointer shrink-0 select-none" title="Skip asking customer mobile on quick walk-in cash bills">
                    <input
                      type="checkbox"
                      checked={skipWalkinPhone}
                      onChange={(e) => {
                        const next = e.target.checked;
                        setSkipWalkinPhone(next);
                        try { window.localStorage.setItem('chhotu_skip_walkin_phone', next ? '1' : '0'); } catch {}
                      }}
                      className="rounded border-hairline text-brand-700"
                    />
                    Quick
                  </label>
                )}
              </div>

              {showQuickCust && (
                <div className="p-2.5 rounded-lg border border-hairline bg-elevated/60 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Customer name"
                      value={quickCust.name}
                      onChange={(e) => setQuickCust({ ...quickCust, name: e.target.value })}
                      className="ui-input !h-8 text-xs"
                    />
                    <input
                      type="tel"
                      inputMode="tel"
                      placeholder="Phone"
                      value={quickCust.phone}
                      onChange={(e) => setQuickCust({ ...quickCust, phone: e.target.value })}
                      className="ui-input !h-8 text-xs"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setShowQuickCust(false)} className="text-xs text-zinc-500 px-2 py-1">{uiLabels.cancel || 'Cancel'}</button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!quickCust.name.trim()) return;
                        onQuickAddCustomer(quickCust.name, quickCust.phone);
                        setQuickCust({ name: '', phone: '' });
                        setShowQuickCust(false);
                      }}
                      className="px-3 py-1 rounded-md bg-brand-700 text-white text-xs font-semibold"
                    >
                      {uiLabels.save || 'Save'}
                    </button>
                  </div>
                </div>
              )}

              <button
                onClick={async () => {
                  const digits = customerPhoneInput.replace(/\D/g, '');
                  if (digits.length < 10 && !(skipWalkinPhone && orderCustomer === 'Cash Customer')) {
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
                    taxInclusive,
                    upiRef: upiRefInput.trim(),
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
                  setUpiRefInput('');
                  setCustomerPhoneInput('');
                  setMobileCartOpen(false);
                }}
                disabled={placingOrder}
                className={`w-full h-10 rounded-lg text-xs font-semibold text-white hover:opacity-95 active:scale-[0.99] disabled:opacity-50 transition-all numeral ${
                  paymentMode === 'udhaar' ? 'bg-red-600' : paymentMode === 'split' ? 'bg-amber-600' : 'bg-brand-700'
                }`}
              >
                {placingOrder ? 'Processing...' : `${uiLabels.placeOrder} • ₹${grandTotal}`}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );

  return (
    <div className="lg:grid lg:grid-cols-12 lg:gap-5 lg:h-[calc(100vh-5.5rem)] space-y-4 lg:space-y-0">
      {/* Left Independent Scrollable Catalog Pane */}
      <div className="lg:col-span-7 flex flex-col lg:h-full min-h-0 space-y-3">
        <div className="flex items-center justify-between gap-2 shrink-0">
          <h2 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
            {uiLabels.inventoryList} <span className="numeral">({filteredProducts.length}/{products.length})</span>
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border border-hairline bg-surface text-xs font-medium hover:bg-elevated transition-colors"
            >
              <ScanBarcode className="w-3.5 h-3.5 text-brand-600" />
              {uiLabels.scanBarcode || 'Scan Barcode'}
            </button>
            <button
              type="button"
              onClick={() => setShowCustomForm(!showCustomForm)}
              className="inline-flex items-center gap-1 px-3 h-8 rounded-lg bg-brand-700 text-white text-xs font-semibold hover:bg-brand-800 transition-colors"
            >
              {uiLabels.customItem || '+ Custom Item'}
            </button>
          </div>
        </div>

        {showCustomForm && (
          <form onSubmit={handleAddCustomItem} className="ui-surface p-3 rounded-xl grid grid-cols-1 sm:grid-cols-4 gap-2 shrink-0">
            <input
              type="text"
              placeholder="Item name (e.g. Chana)"
              value={customItem.name}
              onChange={(e) => setCustomItem({ ...customItem, name: e.target.value })}
              className="ui-input sm:col-span-2"
              required
            />
            <input
              type="number"
              inputMode="decimal"
              min="1"
              step="0.5"
              placeholder="Price (₹)"
              value={customItem.price}
              onChange={(e) => setCustomItem({ ...customItem, price: e.target.value })}
              className="ui-input"
              required
            />
            <div className="flex gap-1.5">
              <select
                value={customItem.gst_rate}
                onChange={(e) => setCustomItem({ ...customItem, gst_rate: e.target.value })}
                className="ui-input w-20 text-xs"
              >
                <option value="0">0%</option><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option>
              </select>
              <button type="submit" className="flex-1 h-[38px] rounded-lg bg-brand-700 text-white text-xs font-semibold">Add</button>
            </div>
          </form>
        )}

        <div className="relative shrink-0">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder={uiLabels.searchPlaceholder}
            value={inventorySearch}
            onChange={(e) => setInventorySearch(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            className="ui-input w-full !pl-9 !pr-9"
          />
          {inventorySearch && (
            <button
              onClick={() => setInventorySearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
          {[...PRODUCT_CATEGORIES, 'Low Stock'].map(cat => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 h-8 sm:h-7 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
                  active
                    ? (cat === 'Low Stock' ? 'bg-red-600 text-white border-red-600' : 'bg-brand-700 text-white border-brand-700')
                    : 'bg-surface border-hairline text-zinc-600 dark:text-zinc-300 hover:bg-elevated'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* High-Density Product List/Grid */}
        <div className="flex-1 overflow-y-auto pr-0.5 pb-20 lg:pb-0">
          {filteredProducts.length === 0 ? (
            <div className="ui-surface p-8 rounded-xl text-center text-xs text-zinc-500">
              No matching SKUs. Use Custom Item above or clear filter.
            </div>
          ) : (
            <div className="ui-surface rounded-xl divide-y divide-hairline overflow-hidden">
              {filteredProducts.map(p => {
                const inCart = cart.find(c => c.id === p.id);
                const outOfStock = Number(p.stock) <= 0;
                const lowStock = Number(p.stock) < 10;
                return (
                  <div
                    key={p.id}
                    className="px-3.5 py-3 sm:py-2.5 flex justify-between items-center gap-3 hover:bg-elevated/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <SkuBadge name={p.name} imageUrl={p.image_url} category={p.category} />
                      <div className="min-w-0">
                        <p className="text-sm sm:text-xs font-semibold truncate">{p.name}</p>
                        <p className="text-xs sm:text-[11px] text-zinc-500 dark:text-zinc-400 numeral truncate">
                          ₹{p.price}/{p.unit} • <span className={lowStock ? 'text-red-500 font-semibold' : ''}>{p.stock} left</span>
                          {Number(p.gst_rate) > 0 ? ` • ${p.gst_rate}% GST` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {inCart && (
                        <span className="px-2 py-0.5 rounded bg-brand-700/10 text-brand-700 dark:text-teal-300 text-xs font-semibold numeral">
                          ×{inCart.qty}
                        </span>
                      )}
                      <button
                        onClick={() => addToCart(p)}
                        disabled={outOfStock}
                        className={`h-9 sm:h-8 px-3.5 sm:px-3 rounded-lg text-xs font-semibold transition-colors disabled:opacity-40 ${
                          inCart
                            ? 'bg-brand-700 text-white hover:bg-brand-800'
                            : 'border border-hairline bg-surface hover:bg-brand-700 hover:text-white hover:border-brand-700'
                        }`}
                      >
                        {outOfStock ? 'Out' : '+ Add'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Full-Height Pinned Bill Rail */}
      <div className="hidden lg:block lg:col-span-5 lg:h-full min-h-0">
        {renderCartPanel()}
      </div>

      {/* Mobile Sticky Bottom Cart Bar */}
      {(cart.length > 0 || heldBills.length > 0) && (
        <div className="lg:hidden fixed bottom-[68px] left-3 right-3 z-30">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="w-full h-12 px-4 rounded-xl bg-brand-700 text-white shadow-xl flex items-center justify-between gap-3 active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="px-2 py-0.5 rounded-md bg-white/20 text-xs font-bold numeral">
                {cart.length > 0 ? `${cartCount} ${cartCount === 1 ? 'item' : 'items'}` : `${heldBills.length} held`}
              </span>
              <span className="text-sm font-bold numeral truncate">
                {cart.length > 0 ? `₹${grandTotal}` : 'Held Bills'}
              </span>
            </div>
            <span className="text-xs font-semibold tracking-wide shrink-0">
              {cart.length > 0 ? 'Review Bill →' : 'Open Bills →'}
            </span>
          </button>
        </div>
      )}

      {/* Mobile Slide-Up Bill Sheet */}
      {mobileCartOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          onClick={() => setMobileCartOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-h-[88vh] h-[88vh] bg-surface rounded-t-2xl shadow-2xl flex flex-col overflow-hidden modal-enter"
          >
            <div className="pt-2.5 pb-1 flex justify-center shrink-0">
              <span className="w-10 h-1 rounded-full bg-zinc-300 dark:bg-zinc-700" />
            </div>
            <div className="flex-1 min-h-0 flex flex-col">
              {renderCartPanel({ onClose: () => setMobileCartOpen(false) })}
            </div>
          </div>
        </div>
      )}

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleDetectedBarcode}
      />

      {phonePromptModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setPhonePromptModal(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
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
                taxInclusive,
                upiRef: upiRefInput.trim(),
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
              setUpiRefInput('');
              setCustomerPhoneInput('');
              setMobileCartOpen(false);
            }}
            className="w-full max-w-sm ui-surface rounded-xl p-5 space-y-4 shadow-2xl modal-enter"
          >
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <h3 className="text-sm font-bold">Customer Number Before Billing</h3>
              <button type="button" onClick={() => setPhonePromptModal(false)} className="p-1 text-zinc-400 hover:text-zinc-600"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Ask customer&apos;s mobile number for WhatsApp bill &amp; records.</p>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 block mb-1">Customer Name</label>
                <input
                  type="text"
                  autoComplete="name"
                  placeholder="Customer Name (optional)"
                  value={promptCustName}
                  onChange={(e) => setPromptCustName(e.target.value)}
                  className="ui-input w-full"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400 block mb-1">Mobile / WhatsApp Number</label>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  autoFocus
                  placeholder="10-digit WhatsApp / Mobile number"
                  value={promptCustPhone}
                  onChange={(e) => setPromptCustPhone(e.target.value)}
                  className="ui-input w-full"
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
                    taxInclusive,
                    upiRef: upiRefInput.trim(),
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
                  setUpiRefInput('');
                  setCustomerPhoneInput('');
                }}
                className="flex-1 h-9 rounded-lg border border-hairline text-xs font-medium hover:bg-elevated"
              >
                Skip Number
              </button>
              <button type="submit" className="flex-1 h-9 rounded-lg bg-brand-700 text-white text-xs font-semibold hover:bg-brand-800">
                Save &amp; Generate Bill
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
