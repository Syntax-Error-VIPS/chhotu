import React, { useEffect, useState } from 'react';
import { Search, X, ShoppingCart, Package, User, FileText, ArrowRight, Wallet } from 'lucide-react';

export default function CommandPaletteModal({
  open,
  isDarkMode,
  products,
  customers,
  bills,
  onClose,
  onAddToCart,
  onNavigate,
  onOpenShiftModal,
  onPreviewBill
}) {
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matchedProducts = products
    .filter(p => !q || p.name?.toLowerCase().includes(q) || p.barcode?.toLowerCase().includes(q))
    .slice(0, 5);
  const matchedCustomers = customers
    .filter(c => !q || c.name?.toLowerCase().includes(q) || c.phone?.includes(q))
    .slice(0, 4);
  const matchedBills = bills
    .filter(b => !q || String(b.id).includes(q) || b.customer_name?.toLowerCase().includes(q))
    .slice(0, 4);

  const surface = isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900';
  const rowCls = isDarkMode ? 'hover:bg-slate-800/80 text-slate-200' : 'hover:bg-slate-100 text-slate-800';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-start justify-center pt-16 p-4" role="dialog" aria-modal="true" aria-label="Quick Command Palette">
      <div className={`w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden ${surface}`}>
        <div className={`px-4 py-3.5 border-b flex items-center gap-3 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <Search className="w-4 h-4 text-teal-600 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search SKUs, barcodes, customers, or invoices (Esc to close)..."
            className="flex-1 bg-transparent text-sm focus:outline-none"
          />
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600" aria-label="Close search">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3 space-y-4">
          {/* Quick Actions */}
          <div>
            <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Quick Actions</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              <button
                onClick={() => { onNavigate('billing'); onClose(); }}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold ${rowCls}`}
              >
                <ShoppingCart className="w-3.5 h-3.5 text-teal-600" /> Open POS Billing
              </button>
              <button
                onClick={() => { onOpenShiftModal(); onClose(); }}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold ${rowCls}`}
              >
                <Wallet className="w-3.5 h-3.5 text-emerald-600" /> Cash Drawer Shift
              </button>
              <button
                onClick={() => { onNavigate('stock'); onClose(); }}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold ${rowCls}`}
              >
                <Package className="w-3.5 h-3.5 text-sky-600" /> Manage Inventory
              </button>
            </div>
          </div>

          {matchedProducts.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Products (Tap to add to Bill)</p>
              <div className="space-y-1">
                {matchedProducts.map(p => (
                  <button
                    key={p.id}
                    onClick={() => { onAddToCart(p); onNavigate('billing'); onClose(); }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs ${rowCls}`}
                  >
                    <span className="font-semibold">{p.name} <span className="text-slate-500">({p.stock} {p.unit} left)</span></span>
                    <span className="font-bold text-teal-600 flex items-center gap-1">₹{p.price} <ArrowRight className="w-3 h-3" /></span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedCustomers.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Customers</p>
              <div className="space-y-1">
                {matchedCustomers.map(c => (
                  <button
                    key={c.id}
                    onClick={() => { onNavigate('udhaar'); onClose(); }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs ${rowCls}`}
                  >
                    <span className="flex items-center gap-2 font-semibold"><User className="w-3.5 h-3.5 text-slate-400" /> {c.name}</span>
                    <span className={`font-bold ${c.balance > 0 ? 'text-red-500' : 'text-emerald-600'}`}>₹{c.balance}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedBills.length > 0 && (
            <div>
              <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Invoices</p>
              <div className="space-y-1">
                {matchedBills.map(b => (
                  <button
                    key={b.id}
                    onClick={() => { onPreviewBill(b); onClose(); }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs ${rowCls}`}
                  >
                    <span className="flex items-center gap-2 font-semibold"><FileText className="w-3.5 h-3.5 text-slate-400" /> Bill #{b.id} • {b.customer_name}</span>
                    <span className="font-bold">₹{b.total}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
