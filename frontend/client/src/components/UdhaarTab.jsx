import React, { useState } from 'react';
import { FileText, MessageSquare, ChevronDown, ChevronUp, Eye, Phone, Check } from 'lucide-react';
import { daysSince } from '../data/mockData';

export default function UdhaarTab({
  isDarkMode,
  uiLabels,
  customers,
  ledger,
  bills,
  udhaarForm,
  setUdhaarForm,
  onRecordUdhaar,
  onUpdateCustomerPhone,
  onDownloadBillPdf,
  onPreviewBill,
  onRemindWhatsApp
}) {
  const [expandedCustomerId, setExpandedCustomerId] = useState(null);
  const [editingPhoneId, setEditingPhoneId] = useState(null);
  const [phoneInput, setPhoneInput] = useState('');

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100';
  const inputCls = isDarkMode
    ? 'px-3 py-2 text-xs border border-slate-700 bg-slate-800 text-slate-100 rounded-xl focus:outline-none'
    : 'px-3 py-2 text-xs border border-slate-200 bg-white text-slate-900 rounded-xl focus:outline-none focus:border-amber-500';

  return (
    <div className="space-y-8">
      <div className="lg:grid lg:grid-cols-12 lg:gap-6 space-y-6 lg:space-y-0">
        <div className="lg:col-span-5 space-y-5">
          <div className={`p-5 border rounded-2xl flex items-center justify-between ${isDarkMode ? 'bg-slate-900/70 border-slate-800' : 'bg-amber-50/50 border-amber-200/60'}`}>
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{uiLabels.totalUdhaar}</span>
              <p className="text-2xl font-extrabold text-red-500 tabular-nums mt-1">
                ₹{customers.reduce((s, c) => s + Number(c.balance || 0), 0)}
              </p>
            </div>
            <div className="text-right text-[10px] text-slate-400 font-medium leading-relaxed">
              <p className="font-bold text-amber-600">Voice supported:</p>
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
                className="px-4 py-2 rounded-xl text-xs font-extrabold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-all"
              >
                {udhaarForm.type === 'credit' ? 'Add' : 'Pay'}
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            {uiLabels.activeLedger} (Tap customer for Khata timeline)
          </h2>
          <div className="space-y-3">
            {customers.map(c => {
              const isOpen = expandedCustomerId === c.id;
              const custTx = ledger.filter(
                entry => (entry.customer_name || '').toLowerCase() === (c.name || '').toLowerCase()
              );
              const totalCredit = custTx.filter(t => t.type === 'credit').reduce((s, t) => s + Number(t.amount || 0), 0);
              const totalPaid = custTx.filter(t => t.type === 'payment').reduce((s, t) => s + Number(t.amount || 0), 0);
              const latestCredit = custTx.find(t => t.type === 'credit');
              const overdueDays = c.balance > 0 && latestCredit ? daysSince(latestCredit.created_at) : 0;

              return (
                <div key={c.id} className={`border rounded-2xl overflow-hidden transition-all ${cardBg}`}>
                  <div
                    onClick={() => setExpandedCustomerId(isOpen ? null : c.id)}
                    className="p-4 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${isDarkMode ? 'bg-slate-800 text-amber-400' : 'bg-amber-50 text-amber-700'}`}>
                        {(c.name || '?')[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-sm font-semibold truncate flex items-center gap-1">
                            {c.name}
                            {isOpen ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                          </p>
                          {overdueDays >= 7 && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-red-500/15 text-red-500 shrink-0">
                              Overdue {overdueDays}d
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 font-medium tabular-nums">{c.phone || 'No phone'}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <span className={`font-bold tabular-nums text-sm mr-1 ${c.balance > 0 ? 'text-red-500' : 'text-emerald-500'}`}>
                        ₹{c.balance}
                      </span>
                      <button
                        onClick={() => setUdhaarForm({ customerName: c.name, amount: '', type: 'credit', note: '' })}
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-bold transition-colors ${isDarkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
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
                            className="p-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500 hover:text-slate-950 text-amber-500 transition-colors"
                            title="Send WhatsApp Reminder"
                            aria-label={`Remind ${c.name} on WhatsApp`}
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className={`px-4 pb-4 pt-3 border-t space-y-3 ${isDarkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-100 bg-slate-50/70'}`}>
                      {/* Inline Phone Editor */}
                      <div className="flex items-center justify-between gap-2 text-xs">
                        {editingPhoneId === c.id ? (
                          <div className="flex items-center gap-1.5 w-full">
                            <input
                              type="text"
                              value={phoneInput}
                              onChange={(e) => setPhoneInput(e.target.value)}
                              placeholder="10-digit WhatsApp phone"
                              className={`flex-1 ${inputCls}`}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                onUpdateCustomerPhone(c.id, phoneInput.trim());
                                setEditingPhoneId(null);
                              }}
                              className="p-2 rounded-lg bg-emerald-600 text-white"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="text-[11px] text-slate-400 flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {c.phone && c.phone !== 'N/A' ? c.phone : 'No phone saved'}
                            </span>
                            <button
                              type="button"
                              onClick={() => { setEditingPhoneId(c.id); setPhoneInput(c.phone === 'N/A' ? '' : (c.phone || '')); }}
                              className="text-[10px] font-bold text-amber-500 hover:underline"
                            >
                              Edit Phone
                            </button>
                          </>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className={`p-2 rounded-xl border ${cardBg}`}>
                          <p className="text-[9px] uppercase text-slate-400 font-bold">Total Credit</p>
                          <p className="text-xs font-bold text-red-500 tabular-nums">₹{totalCredit}</p>
                        </div>
                        <div className={`p-2 rounded-xl border ${cardBg}`}>
                          <p className="text-[9px] uppercase text-slate-400 font-bold">Total Paid</p>
                          <p className="text-xs font-bold text-emerald-500 tabular-nums">₹{totalPaid}</p>
                        </div>
                        <div className={`p-2 rounded-xl border ${cardBg}`}>
                          <p className="text-[9px] uppercase text-slate-400 font-bold">Pending</p>
                          <p className="text-xs font-bold tabular-nums">₹{c.balance}</p>
                        </div>
                      </div>

                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {custTx.length === 0 ? (
                          <p className="text-[11px] text-slate-400 text-center py-2">No transactions yet for {c.name}.</p>
                        ) : (
                          custTx.map(tx => (
                            <div key={tx.id} className={`px-3 py-2 rounded-xl border flex items-center justify-between text-xs ${cardBg}`}>
                              <div className="min-w-0 pr-2">
                                <p className="font-medium truncate">{tx.note || (tx.type === 'credit' ? 'Udhaar added' : 'Payment received')}</p>
                                <p className="text-[10px] text-slate-400">{(tx.created_at || '').slice(0, 10)}</p>
                              </div>
                              <span className={`font-bold tabular-nums shrink-0 ${tx.type === 'credit' ? 'text-red-500' : 'text-emerald-500'}`}>
                                {tx.type === 'credit' ? `+₹${tx.amount}` : `-₹${tx.amount}`}
                              </span>
                            </div>
                          ))
                        )}
                      </div>

                      {c.balance > 0 && (
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => onRecordUdhaar({
                              customerName: c.name,
                              amount: c.balance,
                              type: 'payment',
                              note: 'Full Khata Settlement'
                            })}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 transition-colors"
                          >
                            Settle Full ₹{c.balance}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-500/10">
        <div className="space-y-3">
          <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{uiLabels.khataTransactions} ({ledger.length})</h2>
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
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

        <div className="space-y-3">
          <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{uiLabels.recentInvoices} ({bills.length})</h2>
          <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
            {bills.length === 0 ? (
              <p className="text-xs text-slate-400">No invoices generated yet.</p>
            ) : (
              bills.map(b => (
                <div key={b.id} className={`p-3.5 border rounded-2xl flex items-center justify-between group ${cardBg}`}>
                  <div>
                    <p className="text-xs font-bold">Invoice #{b.id}</p>
                    <p className="text-[10px] text-slate-400 font-medium">{b.customer_name} • {(b.date || b.created_at)?.slice(0, 10)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold tabular-nums text-slate-400">₹{b.total}</span>
                    <button onClick={() => onPreviewBill(b)} className="p-1.5 text-slate-400 hover:text-amber-500 transition-colors" aria-label={`Preview bill ${b.id}`}>
                      <Eye className="w-4 h-4" />
                    </button>
                    <button onClick={() => onDownloadBillPdf(b)} className="p-1.5 text-slate-400 hover:text-amber-500 transition-colors" aria-label={`Download bill ${b.id}`}>
                      <FileText className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
