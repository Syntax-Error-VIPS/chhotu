import React, { useState, useEffect } from 'react';
import { Download, FileText, Share2, CheckCircle2, X, Clock, Eye, RotateCcw, Search } from 'lucide-react';
import { parseBillItems } from '../utils/exportBill';
import { daysSince, localDateStr } from '../data/mockData';
import { SalesAnalyticsChart } from './PosVisuals';

export default function OrdersTab({
  isDarkMode,
  uiLabels,
  bills,
  orders,
  dayEndSummary,
  onPreviewBill,
  onDownloadBillPdf,
  onDownloadAllBillsPdf,
  onShareBillWhatsApp,
  onShareDayEndWhatsApp,
  onReturnBill,
  onCompleteOrder,
  onCancelOrder,
  onGoToBilling
}) {
  const [dateFilter, setDateFilter] = useState('all'); // today | week | all
  const [billSearch, setBillSearch] = useState('');
  const [visibleCount, setVisibleCount] = useState(20);
  const [viewStyle, setViewStyle] = useState('cards'); // cards | table
  const [returningBill, setReturningBill] = useState(null);
  const [returnQuantities, setReturnQuantities] = useState({});
  const [confirmCancelOrderId, setConfirmCancelOrderId] = useState(null);

  useEffect(() => {
    if (!returningBill) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setReturningBill(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [returningBill]);

  const pendingOrders = orders.filter(o => (o.status || 'Pending') === 'Pending');
  const todayStr = localDateStr();
  const q = billSearch.trim().toLowerCase();

  const filteredBills = bills.filter(b => {
    const raw = b.date || b.created_at;
    const d = raw ? localDateStr(raw) : todayStr;
    const dateOk = dateFilter === 'today' ? d === todayStr : (dateFilter === 'week' ? daysSince(d) <= 7 : true);
    if (!dateOk) return false;
    if (!q) return true;
    return (
      String(b.customer_name || '').toLowerCase().includes(q)
      || String(b.invoice_number || '').toLowerCase().includes(q)
      || String(b.id || '').includes(q)
    );
  });

  const pagedBills = filteredBills.slice(0, visibleCount);

  const openPartialReturn = (bill) => {
    const items = parseBillItems(bill.items);
    const init = {};
    items.forEach((it, idx) => {
      init[idx] = Number(it.qty || 1);
    });
    setReturnQuantities(init);
    setReturningBill(bill);
  };

  const confirmPartialReturn = async () => {
    if (!returningBill) return;
    const origItems = parseBillItems(returningBill.items);
    const chosen = [];
    origItems.forEach((it, idx) => {
      const rq = Number(returnQuantities[idx] || 0);
      if (rq > 0) {
        const origQty = Number(it.qty || 1);
        const unitLinePrice = origQty > 0 ? Number(it.price || 0) / origQty : Number(it.price || 0);
        chosen.push({
          ...it,
          qty: Math.min(origQty, rq),
          price: Number((unitLinePrice * Math.min(origQty, rq)).toFixed(2)),
        });
      }
    });
    if (chosen.length === 0) return;
    await onReturnBill?.(returningBill, chosen);
    setReturningBill(null);
  };

  const modeBadgeCls = (bill) => {
    if (bill.is_return) return 'bg-red-500/12 text-red-600 dark:text-red-400';
    if (bill.payment_mode === 'udhaar') return 'bg-red-500/12 text-red-600 dark:text-red-400';
    if (bill.payment_mode === 'split') return 'bg-amber-500/12 text-amber-700 dark:text-amber-400';
    if (bill.payment_mode === 'upi') return 'bg-sky-500/12 text-sky-700 dark:text-sky-400';
    return 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400';
  };

  return (
    <div className="space-y-5">
      {/* Unified KPI Strip */}
      <div className="ui-surface p-3.5 sm:px-5 sm:py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div className="grid grid-cols-3 divide-x divide-hairline w-full md:w-auto">
          <div className="pr-3 sm:pr-5">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">Today&apos;s sales</span>
            <span className="text-base sm:text-lg font-bold numeral">₹{dayEndSummary.salesTotal}</span>
          </div>
          <div className="px-3 sm:px-5">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">Est. profit</span>
            <span className={`text-base sm:text-lg font-bold numeral ${dayEndSummary.estProfit > 0 ? 'text-emerald-600' : 'text-zinc-500'}`}>₹{dayEndSummary.estProfit}</span>
          </div>
          <div className="pl-3 sm:pl-5">
            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 block">Today bills</span>
            <span className="text-base sm:text-lg font-bold numeral">{dayEndSummary.billCount}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onShareDayEndWhatsApp}
          className="w-full md:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 md:py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors"
        >
          <Share2 className="w-3.5 h-3.5" />
          Share Day-End Report
        </button>
      </div>

      <SalesAnalyticsChart bills={bills} isDarkMode={isDarkMode} />

      {pendingOrders.length > 0 && (
        <div className="space-y-2.5">
          <h2 className="text-xs font-bold text-amber-600 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            {uiLabels.pendingOrders} ({pendingOrders.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingOrders.map(order => {
              const items = parseBillItems(order.items);
              return (
                <div key={order.id} className="ui-surface p-4 space-y-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-bold">{order.customer_name}</p>
                      <p className="text-xs text-slate-500">
                        {order.tracking_code || `Order #${order.id}`} • {order.phone || 'Online Storefront'}
                        {order.delivery_slot ? ` • ${order.delivery_slot}` : ''}
                      </p>
                      {order.delivery_address && <p className="text-xs text-slate-500 mt-0.5">{order.delivery_address}</p>}
                    </div>
                    <span className="text-sm font-extrabold numeral">₹{order.total}</span>
                  </div>
                  {items.length > 0 && (
                    <div className="text-xs text-slate-500 space-y-1 border-t border-hairline pt-2">
                      {items.map((it, i) => (
                        <div key={i} className="flex justify-between numeral">
                          <span>{it.name} ({it.qty} {it.unit})</span>
                          <span>₹{it.price}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2 justify-end pt-1">
                    {confirmCancelOrderId === order.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => { setConfirmCancelOrderId(null); onCancelOrder(order.id); }}
                          className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
                        >
                          Confirm Cancel?
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelOrderId(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-hairline text-xs text-slate-500"
                        >
                          Keep
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelOrderId(order.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-hairline text-xs font-semibold text-slate-500 hover:text-red-500 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                        {uiLabels.cancel || 'Cancel'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onCompleteOrder(order)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-brand-700 text-white text-xs font-semibold hover:bg-brand-800 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {uiLabels.deliverBill || 'Deliver & Bill'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-sm font-bold">
              {uiLabels.orderedBills} <span className="text-slate-500 font-medium numeral">({filteredBills.length})</span>
            </h2>
            <div className="flex gap-1">
              {[
                { id: 'today', label: 'Today' },
                { id: 'week', label: '7 Days' },
                { id: 'all', label: 'All' }
              ].map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setDateFilter(f.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                    dateFilter === f.id
                      ? 'bg-brand-700 text-white border-brand-700'
                      : 'border-hairline bg-surface text-slate-500 hover:bg-canvas'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={billSearch}
                onChange={(e) => { setBillSearch(e.target.value); setVisibleCount(20); }}
                placeholder="Search customer or INV #..."
                className="ui-input !pl-8 !py-1.5 !w-48 sm:!w-56"
              />
            </div>
          </div>

          {filteredBills.length > 0 && (
            <div className="flex items-center gap-3">
              <div className="flex p-0.5 rounded-lg border border-hairline bg-canvas text-xs">
                <button type="button" onClick={() => setViewStyle('cards')} className={`px-2.5 py-1 rounded-md font-semibold ${viewStyle === 'cards' ? 'bg-brand-700 text-white' : 'text-slate-500'}`}>Cards</button>
                <button type="button" onClick={() => setViewStyle('table')} className={`px-2.5 py-1 rounded-md font-semibold ${viewStyle === 'table' ? 'bg-brand-700 text-white' : 'text-slate-500'}`}>Table</button>
              </div>
              <button type="button" onClick={onDownloadAllBillsPdf} className="flex items-center gap-1.5 text-xs font-semibold text-brand-700 dark:text-teal-400 hover:underline">
                <Download className="w-3.5 h-3.5" />
                {uiLabels.downloadAll}
              </button>
            </div>
          )}
        </div>

        {filteredBills.length === 0 ? (
          <div className="ui-surface p-8 border-dashed text-center space-y-3">
            <FileText className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">No matching bills recorded</p>
              <p className="text-xs text-slate-500">Use Voice or POS Billing to create an invoice or credit note.</p>
            </div>
            <button type="button" onClick={onGoToBilling} className="px-4 py-2 rounded-lg text-xs font-semibold bg-brand-700 text-white hover:bg-brand-800">
              {uiLabels.nav?.billing || 'Go to Billing'}
            </button>
          </div>
        ) : viewStyle === 'cards' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {pagedBills.map(b => {
              const billItems = parseBillItems(b.items);
              const custName = b.customer_name || 'Cash Customer';
              return (
                <div key={b.id} className="ui-surface p-4 space-y-3 transition-colors hover:border-brand-700/40">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-sm shrink-0 ${b.is_return ? 'bg-red-500/12 text-red-600' : 'bg-brand-700/10 text-brand-700 dark:text-teal-300'}`}>
                        {custName[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold truncate">{custName}</span>
                          <span className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${modeBadgeCls(b)}`}>
                            {b.is_return ? 'Return' : (b.payment_mode || 'cash')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 font-mono">
                          {b.invoice_number || `INV-${b.id}`} • {(b.date || b.created_at)?.slice(0, 10) || 'Today'}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-base font-extrabold numeral">{b.is_return ? `-₹${b.total}` : `₹${b.total}`}</p>
                      {Number(b.gst_amount) > 0 && (
                        <p className="text-[11px] text-slate-500 numeral">
                          {Number(b.igst_amount) > 0 ? `IGST ₹${b.igst_amount}` : `GST ₹${b.gst_amount}`}
                        </p>
                      )}
                    </div>
                  </div>

                  {billItems.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {billItems.slice(0, 4).map((it, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded-md text-[11px] font-medium border border-hairline bg-canvas text-slate-600 dark:text-slate-300 numeral">
                          {it.name} ×{it.qty} • ₹{it.price}
                        </span>
                      ))}
                      {billItems.length > 4 && <span className="px-1.5 py-0.5 text-[11px] text-slate-500 font-medium">+{billItems.length - 4} more</span>}
                    </div>
                  )}

                  <div className="pt-2.5 border-t border-hairline flex flex-wrap justify-between items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => onPreviewBill(b)} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold">
                        <Eye className="w-3.5 h-3.5" /> Invoice
                      </button>
                      <button type="button" onClick={() => onShareBillWhatsApp(b)} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600/12 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white text-xs font-semibold transition-colors">
                        <Share2 className="w-3.5 h-3.5" /> {uiLabels.whatsApp || 'WhatsApp'}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!b.is_return && billItems.length > 0 && (
                        <button type="button" onClick={() => openPartialReturn(b)} className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10" title="Return / Credit Note">
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                      <button type="button" onClick={() => onDownloadBillPdf(b)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-700 text-white hover:bg-brand-800 text-xs font-semibold">
                        <Download className="w-3.5 h-3.5" /> PDF
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="ui-surface overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-hairline bg-canvas text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Invoice</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Items</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-xs">
                {pagedBills.map(b => {
                  const billItems = parseBillItems(b.items);
                  return (
                    <tr key={b.id} className="hover:bg-canvas/70">
                      <td className="py-2.5 px-4 font-semibold font-mono">
                        {b.invoice_number || `#${b.id}`}
                        <p className="text-[11px] font-sans font-normal text-slate-500">{(b.date || b.created_at)?.slice(0, 10) || 'Today'}</p>
                      </td>
                      <td className="py-2.5 px-4 font-semibold">{b.customer_name || 'Cash Customer'}</td>
                      <td className="py-2.5 px-4 hidden sm:table-cell text-slate-500 max-w-xs truncate">{billItems.map(it => `${it.name} ×${it.qty}`).join(', ')}</td>
                      <td className="py-2.5 px-4"><span className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${modeBadgeCls(b)}`}>{b.is_return ? 'Return' : (b.payment_mode || 'cash')}</span></td>
                      <td className="py-2.5 px-4 text-right font-bold numeral text-sm">{b.is_return ? `-₹${b.total}` : `₹${b.total}`}</td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => onPreviewBill(b)} className="p-1.5 rounded-md text-slate-400 hover:text-brand-700"><Eye className="w-4 h-4" /></button>
                          <button type="button" onClick={() => onShareBillWhatsApp(b)} className="p-1.5 rounded-md text-emerald-600 hover:bg-emerald-500/10"><Share2 className="w-4 h-4" /></button>
                          <button type="button" onClick={() => onDownloadBillPdf(b)} className="p-1.5 rounded-md text-brand-700 dark:text-teal-400 hover:bg-brand-700/10"><Download className="w-4 h-4" /></button>
                          {!b.is_return && billItems.length > 0 && (
                            <button type="button" onClick={() => openPartialReturn(b)} className="p-1.5 rounded-md text-red-500 hover:bg-red-500/10"><RotateCcw className="w-4 h-4" /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filteredBills.length > visibleCount && (
          <div className="text-center">
            <button
              type="button"
              onClick={() => setVisibleCount(v => v + 20)}
              className="px-4 py-2 rounded-lg border border-hairline bg-surface hover:bg-canvas text-xs font-semibold numeral"
            >
              Load More Invoices ({filteredBills.length - visibleCount} remaining)
            </button>
          </div>
        )}
      </div>

      {returningBill && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setReturningBill(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md ui-surface p-5 space-y-4 modal-enter"
          >
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <h3 className="text-sm font-bold">Partial Return / Credit Note ({returningBill.invoice_number || `#${returningBill.id}`})</h3>
              <button type="button" onClick={() => setReturningBill(null)} className="p-1 text-slate-400 hover:text-slate-600" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {parseBillItems(returningBill.items).map((it, idx) => (
                <div key={idx} className="p-3 rounded-lg border border-hairline bg-canvas text-xs flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold">{it.name}</p>
                    <p className="text-slate-500 numeral">Sold: {it.qty} {it.unit} • ₹{it.price}</p>
                  </div>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    max={Number(it.qty || 1)}
                    step="0.5"
                    value={returnQuantities[idx] ?? 0}
                    onChange={(e) => setReturnQuantities(prev => ({ ...prev, [idx]: e.target.value }))}
                    className="ui-input !w-20 !py-1.5 text-center numeral"
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setReturningBill(null)} className="flex-1 py-2.5 rounded-lg border border-hairline text-xs font-semibold hover:bg-canvas">
                {uiLabels.cancel || 'Cancel'}
              </button>
              <button type="button" onClick={confirmPartialReturn} className="flex-1 py-2.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700">
                Issue Credit Note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
