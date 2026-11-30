import React from 'react';
import { FileText, MessageSquare } from 'lucide-react';

export default function UdhaarTab({
  isDarkMode,
  uiLabels,
  customers,
  ledger,
  bills,
  udhaarForm,
  setUdhaarForm,
  onRecordUdhaar,
  onDownloadBillPdf,
  onRemindWhatsApp
}) {
  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100';
  const inputCls = isDarkMode
    ? 'px-3 py-2 text-xs border border-slate-700 bg-slate-800 text-slate-100 rounded-xl focus:outline-none'
    : 'px-3 py-2 text-xs border border-slate-200 bg-white text-slate-900 rounded-xl focus:outline-none focus:border-black';

  return (
    <div className="space-y-8">
      <div className={`p-5 border rounded-2xl flex items-center justify-between ${isDarkMode ? 'bg-slate-900/70 border-slate-800' : 'bg-slate-50/60 border-slate-100'}`}>
        <div>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{uiLabels.totalUdhaar}</span>
          <p className="text-2xl font-bold text-red-500 tabular-nums mt-1">
            ₹{customers.reduce((s, c) => s + Number(c.balance || 0), 0)}
          </p>
        </div>
        <div className="text-right text-[10px] text-slate-400 font-medium leading-relaxed">
          <p>Voice supported:</p>
          <p className="italic">"Ramesh ke 200 udhaar"</p>
          <p className="italic">"Ramesh ne 150 diye"</p>
        </div>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await onRecordUdhaar({
            customerName: udhaarForm.customerName,
            amount: udhaarForm.amount,
            type: udhaarForm.type,
            note: udhaarForm.note
          });
          setUdhaarForm({ customerName: '', amount: '', type: udhaarForm.type, note: '' });
        }}
        className={`p-5 border rounded-2xl space-y-3 ${cardBg}`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Udhaar Accountancy</h2>
          <div className={`flex p-0.5 rounded-lg border ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-100'}`}>
            <button
              type="button"
              onClick={() => setUdhaarForm({ ...udhaarForm, type: 'credit' })}
              className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition-all ${udhaarForm.type === 'credit' ? 'bg-red-500 text-white' : 'text-slate-400'}`}
            >
              + New Udhaar
            </button>
            <button
              type="button"
              onClick={() => setUdhaarForm({ ...udhaarForm, type: 'payment' })}
              className={`px-2.5 py-1 text-[10px] font-bold rounded-md transition-all ${udhaarForm.type === 'payment' ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}
            >
              ✓ Pay Previous
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            placeholder="Customer Name"
            value={udhaarForm.customerName}
            onChange={(e) => setUdhaarForm({ ...udhaarForm, customerName: e.target.value })}
            className={inputCls}
            required
          />
          <input
            type="number"
            min="1"
            step="0.01"
            placeholder="Amount (₹)"
            value={udhaarForm.amount}
            onChange={(e) => setUdhaarForm({ ...udhaarForm, amount: e.target.value })}
            className={inputCls}
            required
          />
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Note (optional, e.g. Atta + Oil)"
            value={udhaarForm.note}
            onChange={(e) => setUdhaarForm({ ...udhaarForm, note: e.target.value })}
            className={`flex-1 ${inputCls}`}
          />
          <button
            type="submit"
            className={`px-4 py-2 rounded-xl text-xs font-bold hover:opacity-90 transition-all ${isDarkMode ? 'bg-white text-black' : 'bg-black text-white'}`}
          >
            {udhaarForm.type === 'credit' ? 'Add' : 'Pay'}
          </button>
        </div>
      </form>

      <div className="space-y-4">
        <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{uiLabels.activeLedger}</h2>
        <div className="space-y-3">
          {customers.map(c => (
            <div key={c.id} className={`p-4 border rounded-2xl flex items-center justify-between gap-2 ${cardBg}`}>
              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">{c.name}</p>
                <p className="text-[10px] text-slate-400 font-medium tabular-nums">{c.phone}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className={`font-bold tabular-nums text-sm mr-1 ${c.balance > 0 ? 'text-red-500' : 'text-emerald-500'}`}>
                  ₹{c.balance}
                </span>
                <button
                  onClick={() => setUdhaarForm({ customerName: c.name, amount: '', type: 'credit', note: '' })}
                  className={`px-2 py-1.5 rounded-lg text-[10px] font-bold transition-colors ${isDarkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'}`}
                >
                  + Add
                </button>
                {c.balance > 0 && (
                  <>
                    <button
                      onClick={() => setUdhaarForm({ customerName: c.name, amount: String(c.balance), type: 'payment', note: 'Settled udhaar' })}
                      className="px-2 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-600 hover:text-white text-emerald-600 text-[10px] font-bold transition-colors"
                    >
                      Pay
                    </button>
                    <button
                      onClick={() => onRemindWhatsApp(c)}
                      className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500 hover:text-white text-amber-500 transition-colors"
                      title="Send WhatsApp Reminder"
                      aria-label={`Remind ${c.name} on WhatsApp`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4 pt-4 border-t border-slate-500/10">
        <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{uiLabels.khataTransactions} ({ledger.length})</h2>
        <div className="space-y-2.5">
          {ledger.length === 0 ? (
            <p className="text-xs text-slate-400">No udhaar transactions recorded yet.</p>
          ) : (
            ledger.map(entry => (
              <div key={entry.id} className={`p-3.5 border rounded-2xl flex items-center justify-between ${cardBg}`}>
                <div className="min-w-0 pr-2">
                  <p className="text-xs font-semibold truncate">{entry.customer_name}</p>
                  <p className="text-[10px] text-slate-400 truncate">
                    {entry.note || (entry.type === 'credit' ? 'Udhaar added' : 'Payment received')} • {(entry.created_at || '').slice(0, 10)}
                  </p>
                </div>
                <span className={`text-xs font-bold tabular-nums shrink-0 ${entry.type === 'credit' ? 'text-red-500' : 'text-emerald-500'}`}>
                  {entry.type === 'credit' ? `+₹${entry.amount}` : `-₹${entry.amount}`}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="space-y-4 pt-4 border-t border-slate-500/10">
        <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{uiLabels.recentInvoices}</h2>
        <div className="space-y-3">
          {bills.map(b => (
            <div key={b.id} className={`p-4 border rounded-2xl flex items-center justify-between group ${cardBg}`}>
              <div>
                <p className="text-xs font-bold">Invoice #{b.id}</p>
                <p className="text-[10px] text-slate-400 font-medium">{b.customer_name} • {(b.date || b.created_at)?.slice(0, 10)}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold tabular-nums text-slate-400">₹{b.total}</span>
                <button onClick={() => onDownloadBillPdf(b)} className="p-2 text-slate-400 hover:text-amber-500 transition-colors" aria-label={`Download bill ${b.id}`}>
                  <FileText className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
