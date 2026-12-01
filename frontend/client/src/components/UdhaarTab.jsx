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

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const inputCls = isDarkMode
    ? 'px-3 py-2.5 text-xs border border-slate-700 bg-slate-950 text-slate-100 rounded-xl focus:outline-none focus:border-teal-500'
    : 'px-3 py-2.5 text-xs border border-slate-300 bg-white text-slate-900 rounded-xl focus:outline-none focus:border-teal-600';

  const totalOutstanding = Number(customers.reduce((s, c) => s + Number(c.balance || 0), 0).toFixed(2));

  return (
    <div className="space-y-6">
      <div className="lg:grid lg:grid-cols-12 lg:gap-6 space-y-6 lg:space-y-0">
        <div className="lg:col-span-5 space-y-5">
          <div className={`p-5 border rounded-2xl flex items-center justify-between ${cardBg}`}>
            <div>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{uiLabels.totalUdhaar}</span>
              <p className="text-2xl font-extrabold text-red-600 tabular-nums mt-1">₹{totalOutstanding}</p>
            </div>
            <div className="text-right text-xs text-slate-500 leading-relaxed">
              <p className="font-bold text-teal-600">Voice examples</p>
              <p>&ldquo;Ramesh ke 200 udhaar&rdquo;</p>
              <p>&ldquo;Ramesh ne 150 diye&rdquo;</p>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onRecordUdhaar({
                customerId: udhaarForm.customerId || null,
                customerName: udhaarForm.customerName,
                amount: udhaarForm.amount,
                type: udhaarForm.type,
                note: udhaarForm.note
              });
              setUdhaarForm({ customerId: null, customerName: '', amount: '', type: udhaarForm.type, note: '' });
            }}
            className={`p-5 border rounded-2xl space-y-3.5 ${cardBg}`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Record Khata Entry</h2>
              <div className={`flex p-1 rounded-xl border ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
                <button
                  type="button"
                  onClick={() => setUdhaarForm({ ...udhaarForm, type: 'credit' })}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${udhaarForm.type === 'credit' ? 'bg-red-600 text-white' : 'text-slate-500'}`}
                >
                  + Udhaar
                </button>
                <button
                  type="button"
                  onClick={() => setUdhaarForm({ ...udhaarForm, type: 'payment' })}
                  className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${udhaarForm.type === 'payment' ? 'bg-emerald-600 text-white' : 'text-slate-500'}`}
                >
                  Payment
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Customer Name"
                value={udhaarForm.customerName}
                onChange={(e) => setUdhaarForm({ ...udhaarForm, customerId: null, customerName: e.target.value })}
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
                placeholder="Note (e.g. Atta + Oil)"
                value={udhaarForm.note}
                onChange={(e) => setUdhaarForm({ ...udhaarForm, note: e.target.value })}
                className={`flex-1 ${inputCls}`}
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-teal-700 text-white hover:bg-teal-800 transition-all"
              >
                {udhaarForm.type === 'credit' ? 'Add' : 'Receive'}
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            {uiLabels.activeLedger} ({customers.length})
          </h2>
          <div className="space-y-3">
            {customers.map(c => {
              const isOpen = expandedCustomerId === c.id;
              const custTx = ledger.filter(entry => (
                entry.customer_id != null
                  ? entry.customer_id === c.id
                  : (entry.customer_name || '').toLowerCase() === (c.name || '').toLowerCase()
              ));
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
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${isDarkMode ? 'bg-slate-800 text-teal-400' : 'bg-teal-50 text-teal-700'}`}>
                        {(c.name || '?')[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold truncate flex items-center gap-1">
                            {c.name}
                            {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                          </p>
                          {overdueDays >= 7 && (
                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-red-500/15 text-red-600 shrink-0">
                              {overdueDays}d overdue
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 tabular-nums">{c.phone && c.phone !== 'N/A' ? c.phone : 'No phone'} • ID #{c.id}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <span className={`font-extrabold tabular-nums text-sm mr-1 ${c.balance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                        ₹{c.balance}
                      </span>
                      <button
                        onClick={() => setUdhaarForm({ customerId: c.id, customerName: c.name, amount: '', type: 'credit', note: '' })}
                        className={`px-3 py-2 rounded-xl text-xs font-bold transition-colors ${isDarkMode ? 'bg-slate-800 text-slate-200 hover:bg-slate-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
                      >
                        + Add
                      </button>
                      {c.balance > 0 && (
                        <>
                          <button
                            onClick={() => setUdhaarForm({ customerId: c.id, customerName: c.name, amount: String(c.balance), type: 'payment', note: 'Settled udhaar' })}
                            className="px-3 py-2 rounded-xl bg-emerald-600/15 hover:bg-emerald-600 hover:text-white text-emerald-700 dark:text-emerald-400 text-xs font-bold transition-colors"
                          >
                            Pay
                          </button>
                          <button
                            onClick={() => onRemindWhatsApp(c)}
                            className="p-2 rounded-xl bg-teal-600/15 hover:bg-teal-700 hover:text-white text-teal-700 dark:text-teal-400 transition-colors"
                            title="Send WhatsApp Reminder"
                            aria-label={`Remind ${c.name} on WhatsApp`}
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {isOpen && (
                    <div className={`px-4 pb-4 pt-3 border-t space-y-3 ${isDarkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-50/70'}`}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        {editingPhoneId === c.id ? (
                          <div className="flex items-center gap-2 w-full">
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
                              className="p-2.5 rounded-xl bg-emerald-600 text-white"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className="text-xs text-slate-500 flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5" /> {c.phone && c.phone !== 'N/A' ? c.phone : 'No phone saved'}
                            </span>
                            <button
                              type="button"
                              onClick={() => { setEditingPhoneId(c.id); setPhoneInput(c.phone === 'N/A' ? '' : (c.phone || '')); }}
                              className="text-xs font-bold text-teal-600 hover:underline"
                            >
                              Edit Phone
                            </button>
                          </>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className={`p-2.5 rounded-xl border ${cardBg}`}>
                          <p className="text-xs text-slate-500 font-semibold">Credit</p>
                          <p className="text-sm font-bold text-red-600 tabular-nums">₹{totalCredit}</p>
                        </div>
                        <div className={`p-2.5 rounded-xl border ${cardBg}`}>
                          <p className="text-xs text-slate-500 font-semibold">Paid</p>
                          <p className="text-sm font-bold text-emerald-600 tabular-nums">₹{totalPaid}</p>
                        </div>
                        <div className={`p-2.5 rounded-xl border ${cardBg}`}>
                          <p className="text-xs text-slate-500 font-semibold">Pending</p>
                          <p className="text-sm font-bold tabular-nums">₹{c.balance}</p>
                        </div>
                      </div>

                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                        {custTx.length === 0 ? (
                          <p className="text-xs text-slate-500 text-center py-2">No transaction history yet.</p>
                        ) : custTx.map(tx => (
                          <div key={tx.id} className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs ${cardBg}`}>
                            <div className="min-w-0 pr-2">
                              <p className="font-medium truncate">{tx.note || (tx.type === 'credit' ? 'Udhaar Added' : 'Payment Received')}</p>
                              <p className="text-xs text-slate-500">{(tx.created_at || '').slice(0, 10) || 'Today'}</p>
                            </div>
                            <span className={`font-bold tabular-nums shrink-0 ${tx.type === 'credit' ? 'text-red-600' : 'text-emerald-600'}`}>
                              {tx.type === 'credit' ? '+' : '-'}₹{tx.amount}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {bills.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">{uiLabels.recentInvoices}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {bills.slice(0, 6).map(b => (
              <div key={b.id} className={`p-4 border rounded-2xl flex items-center justify-between gap-2 ${cardBg}`}>
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate">Bill #{b.id} • ₹{b.total}</p>
                  <p className="text-xs text-slate-500 truncate">{b.customer_name || 'Cash Customer'}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button onClick={() => onPreviewBill(b)} className="p-2 rounded-lg text-slate-400 hover:text-teal-600" aria-label="Preview receipt">
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onDownloadBillPdf(b)}
                    className={`flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${isDarkMode ? 'bg-slate-800 text-teal-400 hover:bg-teal-700 hover:text-white' : 'bg-slate-100 text-slate-700 hover:bg-teal-700 hover:text-white'}`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
