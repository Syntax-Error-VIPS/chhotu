import React, { useState } from 'react';
import { Download, FileText, Share2, CheckCircle2, X, Clock, Eye, RotateCcw } from 'lucide-react';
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
  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const pendingOrders = orders.filter(o => (o.status || 'Pending') === 'Pending');
  const todayStr = localDateStr();

  const filteredBills = bills.filter(b => {
    const raw = b.date || b.created_at;
    const d = raw ? localDateStr(raw) : todayStr;
    if (dateFilter === 'today') return d === todayStr;
    if (dateFilter === 'week') return daysSince(d) <= 7;
    return true;
  });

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
                      <p className="text-xs text-slate-500">Order #{order.id} • {order.phone || 'Online Storefront'}</p>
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
                      Deliver & Bill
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
          <div className="flex items-center gap-3">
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
          </div>

          {filteredBills.length > 0 && (
            <button
              onClick={onDownloadAllBillsPdf}
              className="flex items-center gap-1.5 text-xs font-bold text-teal-600 hover:underline"
            >
              <Download className="w-4 h-4" />
              {uiLabels.downloadAll}
            </button>
          )}
        </div>

        {filteredBills.length === 0 ? (
          <div className={`p-8 border border-dashed rounded-2xl text-center space-y-3 ${cardBg}`}>
            <FileText className="w-8 h-8 text-slate-400 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">No bills recorded yet</p>
              <p className="text-xs text-slate-500">Use Voice or POS Billing to create an invoice or credit note.</p>
            </div>
            <button
              onClick={onGoToBilling}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-teal-700 text-white hover:bg-teal-800"
            >
              Go to Billing
            </button>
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
                {filteredBills.map(b => {
                  const billItems = parseBillItems(b.items);
                  return (
                    <tr key={b.id} className="hover:bg-slate-500/5">
                      <td className="py-3 px-4 font-bold">
                        #{b.id}
                        <p className="text-xs font-normal text-slate-500">{(b.date || b.created_at)?.slice(0, 10) || 'Today'}</p>
                      </td>
                      <td className="py-3 px-4 font-semibold">{b.customer_name || 'Cash Customer'}</td>
                      <td className="py-3 px-4 hidden sm:table-cell text-slate-500 max-w-xs truncate">
                        {billItems.map(it => `${it.name} ×${it.qty}`).join(', ')}
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-1 rounded-md text-xs font-bold uppercase ${modeBadgeCls(b)}`}>
                          {b.is_return ? 'Return' : (b.payment_mode || 'cash')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-extrabold tabular-nums text-sm">
                        {b.is_return ? `-₹${b.total}` : `₹${b.total}`}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button onClick={() => onPreviewBill(b)} className={`p-2 rounded-lg ${isDarkMode ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-700'}`} title="Receipt Preview">
                            <Eye className="w-4 h-4" />
                          </button>
                          <button onClick={() => onShareBillWhatsApp(b)} className="p-2 rounded-lg text-emerald-600 hover:bg-emerald-500/10" title="WhatsApp">
                            <Share2 className="w-4 h-4" />
                          </button>
                          <button onClick={() => onDownloadBillPdf(b)} className="p-2 rounded-lg text-teal-600 hover:bg-teal-500/10" title="Download PDF">
                            <Download className="w-4 h-4" />
                          </button>
                          {!b.is_return && billItems.length > 0 && (
                            <button onClick={() => onReturnBill?.(b)} className="p-2 rounded-lg text-red-500 hover:bg-red-500/10" title="Return / Credit Note">
                              <RotateCcw className="w-4 h-4" />
                            </button>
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
      </div>
    </div>
  );
}
