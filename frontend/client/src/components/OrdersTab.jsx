import React from 'react';
import { Download, FileText, Share2, CheckCircle2, X, Clock, Eye } from 'lucide-react';
import { parseBillItems } from '../utils/exportBill';

export default function OrdersTab({
  isDarkMode,
  uiLabels,
  bills,
  orders,
  onPreviewBill,
  onDownloadBillPdf,
  onDownloadAllBillsPdf,
  onShareBillWhatsApp,
  onCompleteOrder,
  onCancelOrder,
  onGoToBilling
}) {
  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100';
  const pendingOrders = orders.filter(o => (o.status || 'Pending') === 'Pending');

  return (
    <div className="space-y-8">
      {pendingOrders.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-[10px] font-bold text-amber-500 uppercase tracking-widest flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            {uiLabels.pendingOrders} ({pendingOrders.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingOrders.map(order => {
              const items = parseBillItems(order.items);
              return (
                <div key={order.id} className={`p-4 border rounded-2xl space-y-3 ${cardBg}`}>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-semibold">{order.customer_name}</p>
                      <p className="text-[10px] text-slate-400">Order #{order.id} • {order.status}</p>
                    </div>
                    <span className="text-sm font-bold tabular-nums">₹{order.total}</span>
                  </div>
                  {items.length > 0 && (
                    <div className="text-xs text-slate-400 space-y-1">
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
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-500/20 text-xs font-semibold text-slate-400 hover:text-red-500 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                      Cancel
                    </button>
                    <button
                      onClick={() => onCompleteOrder(order)}
                      className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors"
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
        <div className="flex items-center justify-between">
          <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            {uiLabels.orderedBills} ({bills.length})
          </h2>
          {bills.length > 0 && (
            <button
              onClick={onDownloadAllBillsPdf}
              className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-amber-500 hover:text-amber-400 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              {uiLabels.downloadAll}
            </button>
          )}
        </div>

        {bills.length === 0 ? (
          <div className={`p-8 border border-dashed rounded-2xl text-center space-y-3 ${isDarkMode ? 'border-slate-800 bg-slate-900/50' : 'border-slate-200 bg-slate-50/40'}`}>
            <FileText className="w-7 h-7 text-slate-400 mx-auto" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">No ordered bills yet</p>
              <p className="text-xs text-slate-400">Place an order from Inventory or Voice AI to generate downloadable PDF bills.</p>
            </div>
            <button
              onClick={onGoToBilling}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-all"
            >
              Create Order
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {bills.map(b => {
              const billItems = parseBillItems(b.items);
              return (
                <div key={b.id} className={`p-5 border rounded-2xl space-y-3 transition-colors ${cardBg}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold">Bill #{b.id}</p>
                      <p className="text-[11px] text-slate-400 font-medium">
                        {b.customer_name || 'Cash Customer'} • {(b.date || b.created_at)?.slice(0, 10) || 'Today'}
                      </p>
                    </div>
                    <span className="text-sm font-bold tabular-nums">₹{b.total}</span>
                  </div>

                  {billItems.length > 0 && (
                    <div className="pt-2 border-t border-slate-500/10 space-y-1">
                      {billItems.map((it, idx) => (
                        <div key={idx} className="flex justify-between text-xs text-slate-400">
                          <span>{it.name} <span className="text-[10px] opacity-75">({it.qty} {it.unit || 'unit'})</span></span>
                          <span className="font-medium tabular-nums">₹{it.price}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 flex flex-wrap justify-end gap-2">
                    <button
                      onClick={() => onPreviewBill(b)}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${isDarkMode ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Receipt
                    </button>
                    <button
                      onClick={() => onShareBillWhatsApp(b)}
                      className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${isDarkMode ? 'bg-emerald-950/60 text-emerald-400 hover:bg-emerald-600 hover:text-white' : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white'}`}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      WhatsApp
                    </button>
                    <button
                      onClick={() => onDownloadBillPdf(b)}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-all"
                    >
                      <Download className="w-3.5 h-3.5" />
                      PDF
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
