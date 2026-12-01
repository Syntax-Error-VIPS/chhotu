import React, { useState } from 'react';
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

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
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
    if (bill.is_return) return 'bg-red-500/15 text-red-600';
    if (bill.payment_mode === 'udhaar') return 'bg-red-500/15 text-red-600';
    if (bill.payment_mode === 'split') return 'bg-amber-500/15 text-amber-700 dark:text-amber-400';
    if (bill.payment_mode === 'upi') return 'bg-sky-500/15 text-sky-700 dark:text-sky-400';
    return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400';
  };

  return (
    <div className="space-y-6">
      <div className={`p-5 border rounded-2xl flex flex-wrap items-center justify-between gap-4 ${cardBg}`}>
        <div className="flex flex-wrap items-center gap-6 text-xs">
          <div>
            <span className="text-xs font-semibold text-slate-500 block">Today&apos;s Sales</span>
            <span className="text-lg font-extrabold tabular-nums">₹{dayEndSummary.salesTotal}</span>
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 block">Est. Profit</span>
            <span className="text-lg font-extrabold text-emerald-600 tabular-nums">₹{dayEndSummary.estProfit}</span>
          </div>
          <div>
            <span className="text-xs font-semibold text-slate-500 block">Today Bills</span>
            <span className="text-lg font-extrabold tabular-nums">{dayEndSummary.billCount}</span>
          </div>
        </div>
        <button
          onClick={onShareDayEndWhatsApp}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
        >
          <Share2 className="w-4 h-4" />
          Share Day-End Report
        </button>
      </div>

      <SalesAnalyticsChart bills={bills} isDarkMode={isDarkMode} />

      {pendingOrders.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-amber-600 uppercase tracking-wider flex items-center gap-1.5">
            <Clock className="w-4 h-4" />
            {uiLabels.pendingOrders} ({pendingOrders.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingOrders.map(order => {
              const items = parseBillItems(order.items);
              return (
                <div key={order.id} className={`p-4 border rounded-2xl space-y-3 ${cardBg}`}>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-bold">{order.customer_name}</p>
                      <p className="text-xs text-slate-500">
                        {order.tracking_code || `Order #${order.id}`} • {order.phone || 'Online Storefront'}
                        {order.delivery_slot ? ` • ${order.delivery_slot}` : ''}
                      </p>
                      {order.delivery_address && <p className="text-xs text-slate-500 mt-0.5">{order.delivery_address}</p>}
                    </div>
                    <span className="text-sm font-extrabold tabular-nums">₹{order.total}</span>
                  </div>
                  {items.length > 0 && (
                    <div className="text-xs text-slate-500 space-y-1">
                      {items.map((it, i) => (
                        <div key={i} className="flex justify-between">
                          <span>{it.name} ({it.qty} {it.unit})</span>
                          <span>₹{it.price}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex gap-2 justify-end pt-1">
                    <button
                      onClick={() => onCancelOrder(order.id)}
                      className="flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-500/25 text-xs font-semibold text-slate-500 hover:text-red-500 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                    <button
                      onClick={() => onCompleteOrder(order)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800 transition-colors"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Deliver &amp; Bill
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-sm font-bold">
              {uiLabels.orderedBills} ({filteredBills.length})
            </h2>
            <div className="flex gap-1.5">
              {[
                { id: 'today', label: 'Today' },
                { id: 'week', label: '7 Days' },
                { id: 'all', label: 'All' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setDateFilter(f.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                    dateFilter === f.id
                      ? 'bg-teal-700 text-white border-teal-700'
                      : (isDarkMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-600')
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
                className={`pl-8 pr-3 py-1.5 text-xs border rounded-lg ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
              />
            </div>
          </div>

          {filteredBills.length > 0 && (
            <div className="flex items-center gap-3">
              <div className={`flex p-0.5 rounded-lg border text-xs ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
                <button type="button" onClick={() => setViewStyle('cards')} className={`px-2.5 py-1 rounded-md font-bold ${viewStyle === 'cards' ? 'bg-teal-700 text-white' : 'text-slate-500'}`}>Cards</button>
                <button type="button" onClick={() => setViewStyle('table')} className={`px-2.5 py-1 rounded-md font-bold ${viewStyle === 'table' ? 'bg-teal-700 text-white' : 'text-slate-500'}`}>Table</button>
              </div>
              <button onClick={onDownloadAllBillsPdf} className="flex items-center gap-1.5 text-xs font-bold text-teal-600 hover:underline">
                <Download className="w-4 h-4" />
                {uiLabels.downloadAll}
              </button>
            </div>
          )}
        </div>

        {filteredBills.length === 0 ? (
          <div className={`p-8 border border-dashed rounded-2xl text-center space-y-3 ${cardBg}`}>
            <FileText className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">No matching bills recorded</p>
              <p className="text-xs text-slate-500">Use Voice or POS Billing to create an invoice or credit note.</p>
            </div>
            <button onClick={onGoToBilling} className="px-4 py-2.5 rounded-xl text-xs font-bold bg-teal-700 text-white hover:bg-teal-800">Go to Billing</button>
          </div>
        ) : viewStyle === 'cards' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pagedBills.map(b => {
              const billItems = parseBillItems(b.items);
              const custName = b.customer_name || 'Cash Customer';
              return (
                <div key={b.id} className={`p-5 border rounded-2xl space-y-4 transition-all hover:border-teal-600/40 ${cardBg}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-sm shrink-0 ${b.is_return ? 'bg-red-500/15 text-red-600' : 'bg-teal-700/15 text-teal-700 dark:text-teal-300'}`}>
                        {custName[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold truncate">{custName}</span>
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold uppercase ${modeBadgeCls(b)}`}>
                            {b.is_return ? 'Return' : (b.payment_mode || 'cash')}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">{b.invoice_number || `Invoice #${b.id}`} • {(b.date || b.created_at)?.slice(0, 10) || 'Today'}</p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-lg font-extrabold tabular-nums">{b.is_return ? `-₹${b.total}` : `₹${b.total}`}</p>
                      {Number(b.gst_amount) > 0 && (
                        <p className="text-[11px] text-slate-500">
                          {Number(b.igst_amount) > 0 ? `IGST ₹${b.igst_amount}` : `CGST+SGST ₹${b.gst_amount}`}
                        </p>
                      )}
                    </div>
                  </div>

                  {billItems.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {billItems.slice(0, 4).map((it, idx) => (
                        <span key={idx} className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                          {it.name} ×{it.qty} • ₹{it.price}
                        </span>
                      ))}
                      {billItems.length > 4 && <span className="px-2 py-1 text-xs text-slate-500 font-semibold">+{billItems.length - 4} more</span>}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-500/15 flex flex-wrap justify-between items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => onPreviewBill(b)} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${isDarkMode ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-slate-100 text-slate-800 hover:bg-slate-200'}`}>
                        <Eye className="w-3.5 h-3.5" /> Invoice
                      </button>
                      <button onClick={() => onShareBillWhatsApp(b)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white text-xs font-bold transition-colors">
                        <Share2 className="w-3.5 h-3.5" /> WhatsApp
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!b.is_return && billItems.length > 0 && (
                        <button onClick={() => openPartialReturn(b)} className="p-2 rounded-xl text-red-500 hover:bg-red-500/10" title="Return / Credit Note">
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                      <button onClick={() => onDownloadBillPdf(b)} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-teal-700 text-white hover:bg-teal-800 text-xs font-bold">
                        <Download className="w-3.5 h-3.5" /> PDF
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className={`border rounded-2xl overflow-hidden ${cardBg}`}>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className={`border-b text-xs font-bold uppercase tracking-wider text-slate-500 ${isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <th className="py-3 px-4">Invoice</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4 hidden sm:table-cell">Items</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/15 text-xs">
                {pagedBills.map(b => {
                  const billItems = parseBillItems(b.items);
                  return (
                    <tr key={b.id} className="hover:bg-slate-500/5">
                      <td className="py-3 px-4 font-bold">
                        {b.invoice_number || `#${b.id}`}
                        <p className="text-xs font-normal text-slate-500">{(b.date || b.created_at)?.slice(0, 10) || 'Today'}</p>
                      </td>
                      <td className="py-3 px-4 font-semibold">{b.customer_name || 'Cash Customer'}</td>
                      <td className="py-3 px-4 hidden sm:table-cell text-slate-500 max-w-xs truncate">{billItems.map(it => `${it.name} ×${it.qty}`).join(', ')}</td>
                      <td className="py-3 px-4"><span className={`px-2 py-1 rounded-md text-xs font-bold uppercase ${modeBadgeCls(b)}`}>{b.is_return ? 'Return' : (b.payment_mode || 'cash')}</span></td>
                      <td className="py-3 px-4 text-right font-extrabold tabular-nums text-sm">{b.is_return ? `-₹${b.total}` : `₹${b.total}`}</td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button onClick={() => onPreviewBill(b)} className="p-2 rounded-lg text-slate-400 hover:text-teal-600"><Eye className="w-4 h-4" /></button>
                          <button onClick={() => onShareBillWhatsApp(b)} className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-500/10"><Share2 className="w-4 h-4" /></button>
                          <button onClick={() => onDownloadBillPdf(b)} className="p-2 rounded-lg text-teal-600 hover:bg-teal-500/10"><Download className="w-4 h-4" /></button>
                          {!b.is_return && billItems.length > 0 && (
                            <button onClick={() => openPartialReturn(b)} className="p-2 rounded-lg text-red-500 hover:bg-red-500/10"><RotateCcw className="w-4 h-4" /></button>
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
              className={`px-5 py-2.5 rounded-xl border text-xs font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}
            >
              Load More Invoices ({filteredBills.length - visibleCount} remaining)
            </button>
          </div>
        )}
      </div>

      {returningBill && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className={`w-full max-w-md rounded-2xl border p-5 space-y-4 ${cardBg}`}>
            <div className="flex items-center justify-between border-b border-slate-500/15 pb-3">
              <h3 className="text-sm font-extrabold">Partial Return / Credit Note ({returningBill.invoice_number || `#${returningBill.id}`})</h3>
              <button type="button" onClick={() => setReturningBill(null)} className="p-1 text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {parseBillItems(returningBill.items).map((it, idx) => (
                <div key={idx} className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <div>
                    <p className="font-bold">{it.name}</p>
                    <p className="text-slate-500">Sold: {it.qty} {it.unit} • ₹{it.price}</p>
                  </div>
                  <input
                    type="number"
                    min="0"
                    max={Number(it.qty || 1)}
                    step="0.5"
                    value={returnQuantities[idx] ?? 0}
                    onChange={(e) => setReturnQuantities(prev => ({ ...prev, [idx]: e.target.value }))}
                    className={`w-20 px-2.5 py-1.5 text-xs border rounded-lg text-center ${isDarkMode ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'}`}
                  />
                </div>
              ))}
            </div>
            <div className="flex gap-2 pt-2">
              <button type="button" onClick={() => setReturningBill(null)} className="flex-1 py-2.5 rounded-xl border border-slate-500/25 text-xs font-bold">Cancel</button>
              <button type="button" onClick={confirmPartialReturn} className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700">Issue Credit Note</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
