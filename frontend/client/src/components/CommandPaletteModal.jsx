import React, { useEffect, useMemo, useState } from 'react';
import { Search, X, ShoppingCart, Package, User, FileText, ArrowRight, Wallet } from 'lucide-react';

export default function CommandPaletteModal({
  open,
  uiLabels = {},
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
  const [selectedIdx, setSelectedIdx] = useState(0);

  const q = query.trim().toLowerCase();
  const matchedProducts = useMemo(
    () => products.filter(p => !q || p.name?.toLowerCase().includes(q) || p.barcode?.toLowerCase().includes(q)).slice(0, 5),
    [products, q]
  );
  const matchedCustomers = useMemo(
    () => customers.filter(c => !q || c.name?.toLowerCase().includes(q) || c.phone?.includes(q)).slice(0, 4),
    [customers, q]
  );
  const matchedBills = useMemo(
    () => bills.filter(b => !q || String(b.id).includes(q) || String(b.invoice_number || '').toLowerCase().includes(q) || b.customer_name?.toLowerCase().includes(q)).slice(0, 4),
    [bills, q]
  );

  const flatActions = useMemo(() => {
    const list = [
      { id: 'act-billing', group: 'Quick', label: uiLabels.billingTab || 'Open POS Billing', meta: 'Enter', icon: 'cart', run: () => { onNavigate('billing'); onClose(); } },
      { id: 'act-shift', group: 'Quick', label: uiLabels.cashDrawer || 'Cash Drawer Shift', meta: 'Galla', icon: 'wallet', run: () => { onOpenShiftModal(); onClose(); } },
      { id: 'act-stock', group: 'Quick', label: uiLabels.stockTab || 'Manage Inventory', meta: 'SKUs', icon: 'pkg', run: () => { onNavigate('stock'); onClose(); } },
    ];
    matchedProducts.forEach(p => {
      list.push({
        id: `prod-${p.id}`,
        group: 'Products',
        label: p.name,
        meta: `₹${p.price}/${p.unit} • ${p.stock} left`,
        icon: 'pkg',
        run: () => { onAddToCart(p); onNavigate('billing'); onClose(); }
      });
    });
    matchedCustomers.forEach(c => {
      list.push({
        id: `cust-${c.id}`,
        group: 'Customers',
        label: c.name,
        meta: `₹${c.balance} due`,
        icon: 'user',
        run: () => { onNavigate('udhaar'); onClose(); }
      });
    });
    matchedBills.forEach(b => {
      list.push({
        id: `bill-${b.id}`,
        group: 'Invoices',
        label: `${b.invoice_number || `Bill #${b.id}`} — ${b.customer_name || 'Cash'}`,
        meta: `₹${b.total}`,
        icon: 'bill',
        run: () => { onPreviewBill(b); onClose(); }
      });
    });
    return list;
  }, [matchedProducts, matchedCustomers, matchedBills, uiLabels, onNavigate, onClose, onOpenShiftModal, onAddToCart, onPreviewBill]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSelectedIdx(0);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [q]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIdx(i => (flatActions.length > 0 ? (i + 1) % flatActions.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIdx(i => (flatActions.length > 0 ? (i - 1 + flatActions.length) % flatActions.length : 0));
      } else if (e.key === 'Enter' && flatActions[selectedIdx]) {
        e.preventDefault();
        flatActions[selectedIdx].run();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, flatActions, selectedIdx, onClose]);

  if (!open) return null;

  const renderIcon = (kind) => {
    if (kind === 'cart') return <ShoppingCart className="w-3.5 h-3.5 text-brand-600" />;
    if (kind === 'wallet') return <Wallet className="w-3.5 h-3.5 text-emerald-600" />;
    if (kind === 'pkg') return <Package className="w-3.5 h-3.5 text-sky-600" />;
    if (kind === 'user') return <User className="w-3.5 h-3.5 text-amber-600" />;
    return <FileText className="w-3.5 h-3.5 text-brand-600" />;
  };

  let lastGroup = '';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-start justify-center pt-16 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Command Palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl ui-surface rounded-xl shadow-2xl overflow-hidden modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-hairline flex items-center gap-3">
          <Search className="w-4 h-4 text-brand-600 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search SKUs, barcodes, customers, or invoices (↑↓ + Enter)..."
            className="flex-1 bg-transparent text-xs font-medium focus:outline-none text-zinc-900 dark:text-zinc-100"
          />
          <button onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-600" aria-label="Close search">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-2 space-y-1">
          {flatActions.map((act, idx) => {
            const showGroup = act.group !== lastGroup;
            lastGroup = act.group;
            const active = idx === selectedIdx;
            return (
              <React.Fragment key={act.id}>
                {showGroup && (
                  <p className="px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    {act.group}
                  </p>
                )}
                <button
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={act.run}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors ${
                    active ? 'bg-brand-700/10 text-brand-700 dark:text-teal-300 font-semibold' : 'hover:bg-elevated'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {renderIcon(act.icon)}
                    <span className="truncate">{act.label}</span>
                  </span>
                  <span className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 numeral shrink-0">
                    <span>{act.meta}</span>
                    {active && <ArrowRight className="w-3 h-3 text-brand-600" />}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
          {flatActions.length === 0 && (
            <p className="text-center text-xs text-zinc-500 py-8">No matching results.</p>
          )}
        </div>
      </div>
    </div>
  );
}
