import React, { useState } from 'react';
import { FileText, MessageSquare, ChevronDown, ChevronUp, Eye, Phone, Check, ShieldAlert } from 'lucide-react';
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
  onUpdateCustomerDetails,
  onDownloadBillPdf,
  onPreviewBill,
  onRemindWhatsApp
}) {
  const [expandedCustomerId, setExpandedCustomerId] = useState(null);
  const [editingCustomerId, setEditingCustomerId] = useState(null);
  const [editCustForm, setEditCustForm] = useState({ phone: '', gstin: '', credit_limit: '', due_date: '' });
  const [agingFilter, setAgingFilter] = useState('all'); // all | 7d | 30d

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const inputCls = isDarkMode
    ? 'px-3 py-2.5 text-xs border border-slate-700 bg-slate-950 text-slate-100 rounded-xl focus:outline-none focus:border-teal-500'
    : 'px-3 py-2.5 text-xs border border-slate-300 bg-white text-slate-900 rounded-xl focus:outline-none focus:border-teal-600';

  const totalOutstanding = Number(customers.reduce((s, c) => s + Number(c.balance || 0), 0).toFixed(2));

  const enrichedCustomers = customers.map(c => {
    const custTx = ledger.filter(entry => (
      entry.customer_id != null
        ? entry.customer_id === c.id
        : (entry.customer_name || '').toLowerCase() === (c.name || '').toLowerCase()
    ));
    const latestCredit = custTx.find(t => t.type === 'credit');
    const overdueDays = c.balance > 0 && latestCredit ? daysSince(latestCredit.created_at) : 0;
    return { ...c, custTx, overdueDays };
  }).filter(c => {
    if (agingFilter === '7d') return c.balance > 0 && c.overdueDays >= 7;
    if (agingFilter === '30d') return c.balance > 0 && c.overdueDays >= 30;
    return true;
  });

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
              <div className="relative">
                <input
                  type="text"
                  list="udhaar-customer-list"
                  placeholder="Customer Name"
                  value={udhaarForm.customerName}
                  onChange={(e) => {
                    const val = e.target.value;
                    const hit = customers.find(c => c.name.toLowerCase() === val.trim().toLowerCase());
                    setUdhaarForm({ ...udhaarForm, customerId: hit ? hit.id : null, customerName: val });
                  }}
                  className={`w-full ${inputCls}`}
                  required
                />
                <datalist id="udhaar-customer-list">
                  {customers.map(c => (
                    <option key={c.id} value={c.name} />
                  ))}
                </datalist>
              </div>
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
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {uiLabels.activeLedger} ({enrichedCustomers.length})
            </h2>
            <div className="flex gap-1.5">
              {[
                { id: 'all', label: 'All' },
                { id: '7d', label: 'Overdue 7d+' },
                { id: '30d', label: 'Overdue 30d+' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAgingFilter(tab.id)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                    agingFilter === tab.id
                      ? 'bg-teal-700 text-white border-teal-700'
                      : (isDarkMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-600')
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {enrichedCustomers.map(c => {
              const isOpen = expandedCustomerId === c.id;
              const custTx = c.custTx;
              const totalCredit = custTx.filter(t => t.type === 'credit').reduce((s, t) => s + Number(t.amount || 0), 0);
              const totalPaid = custTx.filter(t => t.type === 'payment').reduce((s, t) => s + Number(t.amount || 0), 0);
              const limit = Number(c.credit_limit || 0);
              const nearLimit = limit > 0 && Number(c.balance || 0) >= limit;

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
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold truncate flex items-center gap-1">
                            {c.name}
                            {isOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                          </p>
                          {c.overdueDays >= 7 && (
                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-red-500/15 text-red-600 shrink-0">
                              {c.overdueDays}d overdue
                            </span>
                          )}
                          {nearLimit && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded bg-amber-500/15 text-amber-600 shrink-0">
                              <ShieldAlert className="w-3 h-3" /> Limit ₹{limit}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {c.phone && c.phone !== 'N/A' ? c.phone : 'No phone'} • ID #{c.id}
                          {c.gstin ? ` • GSTIN ${c.gstin}` : ''}
                        </p>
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
                      <div className="space-y-2 text-xs">
                        {editingCustomerId === c.id ? (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={editCustForm.phone}
                              onChange={(e) => setEditCustForm({ ...editCustForm, phone: e.target.value })}
                              placeholder="WhatsApp phone"
                              className={inputCls}
                            />
                            <input
                              type="text"
                              value={editCustForm.gstin}
                              onChange={(e) => setEditCustForm({ ...editCustForm, gstin: e.target.value.toUpperCase() })}
                              placeholder="Customer B2B GSTIN (opt)"
                              className={inputCls}
                            />
                            <input
                              type="number"
                              min="0"
                              value={editCustForm.credit_limit}
                              onChange={(e) => setEditCustForm({ ...editCustForm, credit_limit: e.target.value })}
                              placeholder="Credit limit (₹, 0=unlimited)"
                              className={inputCls}
                            />
                            <div className="flex gap-2">
                              <input
                                type="date"
                                value={editCustForm.due_date}
                                onChange={(e) => setEditCustForm({ ...editCustForm, due_date: e.target.value })}
                                className={`flex-1 ${inputCls}`}
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  if (onUpdateCustomerDetails) {
                                    await onUpdateCustomerDetails(c.id, {
                                      phone: editCustForm.phone.trim() || null,
                                      gstin: editCustForm.gstin.trim() || null,
                                      credit_limit: editCustForm.credit_limit !== '' ? Number(editCustForm.credit_limit) : 0,
                                      due_date: editCustForm.due_date || null
                                    });
                                  } else {
                                    onUpdateCustomerPhone?.(c.id, editCustForm.phone.trim());
                                  }
                                  setEditingCustomerId(null);
                                }}
                                className="px-3 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-500 flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5" />
                              {c.phone && c.phone !== 'N/A' ? c.phone : 'No phone'}
                              {limit > 0 ? ` • Limit ₹${limit}` : ''}
                              {c.due_date ? ` • Due ${c.due_date}` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCustomerId(c.id);
                                setEditCustForm({
                                  phone: c.phone === 'N/A' ? '' : (c.phone || ''),
                                  gstin: c.gstin || '',
                                  credit_limit: c.credit_limit ? String(c.credit_limit) : '',
                                  due_date: c.due_date || ''
                                });
                              }}
                              className="text-xs font-bold text-teal-600 hover:underline"
                            >
                              Edit Phone / Limit / GSTIN
                            </button>
                          </div>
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
                  <p className="text-sm font-bold truncate">{b.invoice_number || `Bill #${b.id}`} • ₹{b.total}</p>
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
