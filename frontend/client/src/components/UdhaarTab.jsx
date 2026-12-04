import React, { useState } from 'react';
import { FileText, MessageSquare, ChevronDown, ChevronUp, Eye, Phone, Check, ShieldAlert } from 'lucide-react';
import { daysSince } from '../data/mockData';

const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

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
  const [editError, setEditError] = useState('');
  const [agingFilter, setAgingFilter] = useState('all'); // all | 7d | 30d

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

  const handleSaveCustomerEdit = async (c) => {
    setEditError('');
    const cleanedPhone = editCustForm.phone.trim();
    const phoneDigits = cleanedPhone.replace(/\D/g, '');
    const cleanedGstin = editCustForm.gstin.trim().toUpperCase();
    if (cleanedPhone && phoneDigits.length < 10) {
      setEditError('Enter at least 10 digits for WhatsApp / mobile.');
      return;
    }
    if (cleanedGstin && !GSTIN_PATTERN.test(cleanedGstin)) {
      setEditError('GSTIN must be 15 alphanumeric characters (e.g. 22AAAAA0000A1Z5).');
      return;
    }
    if (onUpdateCustomerDetails) {
      await onUpdateCustomerDetails(c.id, {
        phone: cleanedPhone || null,
        gstin: cleanedGstin || null,
        credit_limit: editCustForm.credit_limit !== '' ? Number(editCustForm.credit_limit) : 0,
        due_date: editCustForm.due_date || null
      });
    } else {
      onUpdateCustomerPhone?.(c.id, cleanedPhone);
    }
    setEditingCustomerId(null);
  };

  return (
    <div className="space-y-5">
      <div className="lg:grid lg:grid-cols-12 lg:gap-5 space-y-5 lg:space-y-0">
        <div className="lg:col-span-5 space-y-4">
          <div className="ui-surface p-4 sm:p-5 flex items-center justify-between gap-3">
            <div>
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{uiLabels.totalUdhaar}</span>
              <p className="text-2xl font-bold text-red-600 numeral mt-0.5">₹{totalOutstanding}</p>
            </div>
            <div className="text-right text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              <p className="font-semibold text-brand-700 dark:text-teal-400">Voice examples</p>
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
            className="ui-surface p-4 sm:p-5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">Record khata entry</h2>
              <div className="flex p-0.5 rounded-lg border border-hairline bg-canvas">
                <button
                  type="button"
                  onClick={() => setUdhaarForm({ ...udhaarForm, type: 'credit' })}
                  className={`px-3 py-1.5 sm:py-1 text-xs font-semibold rounded-md transition-colors ${udhaarForm.type === 'credit' ? 'bg-red-600 text-white' : 'text-slate-500'}`}
                >
                  + Udhaar
                </button>
                <button
                  type="button"
                  onClick={() => setUdhaarForm({ ...udhaarForm, type: 'payment' })}
                  className={`px-3 py-1.5 sm:py-1 text-xs font-semibold rounded-md transition-colors ${udhaarForm.type === 'payment' ? 'bg-emerald-600 text-white' : 'text-slate-500'}`}
                >
                  Payment
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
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
                  className="ui-input w-full"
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
                inputMode="decimal"
                min="1"
                step="0.01"
                placeholder="Amount (₹)"
                value={udhaarForm.amount}
                onChange={(e) => setUdhaarForm({ ...udhaarForm, amount: e.target.value })}
                className="ui-input w-full numeral"
                required
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="Note (e.g. Atta + Oil)"
                value={udhaarForm.note}
                onChange={(e) => setUdhaarForm({ ...udhaarForm, note: e.target.value })}
                className="ui-input flex-1"
              />
              <button
                type="submit"
                className="h-11 sm:h-[38px] px-5 rounded-lg text-xs font-semibold bg-brand-700 text-white hover:bg-brand-800 transition-colors shrink-0"
              >
                {udhaarForm.type === 'credit' ? 'Add Udhaar' : 'Receive Payment'}
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {uiLabels.activeLedger} <span className="numeral">({enrichedCustomers.length})</span>
            </h2>
            <div className="flex gap-1">
              {[
                { id: 'all', label: 'All' },
                { id: '7d', label: 'Overdue 7d+' },
                { id: '30d', label: 'Overdue 30d+' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAgingFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                    agingFilter === tab.id
                      ? 'bg-brand-700 text-white border-brand-700'
                      : 'border-hairline bg-surface text-slate-500 hover:bg-canvas'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="ui-surface divide-y divide-hairline overflow-hidden">
            {enrichedCustomers.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">No customers matching this ledger filter.</p>
            ) : enrichedCustomers.map(c => {
              const isOpen = expandedCustomerId === c.id;
              const custTx = c.custTx;
              const totalCredit = custTx.filter(t => t.type === 'credit').reduce((s, t) => s + Number(t.amount || 0), 0);
              const totalPaid = custTx.filter(t => t.type === 'payment').reduce((s, t) => s + Number(t.amount || 0), 0);
              const limit = Number(c.credit_limit || 0);
              const nearLimit = limit > 0 && Number(c.balance || 0) >= limit;

              return (
                <div key={c.id} className="transition-colors">
                  <div
                    onClick={() => setExpandedCustomerId(isOpen ? null : c.id)}
                    className="p-3.5 sm:p-4 flex items-center justify-between gap-2 cursor-pointer hover:bg-canvas/70"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${isDarkMode ? 'bg-zinc-800 text-teal-400' : 'bg-brand-700/10 text-brand-700'}`}>
                        {(c.name || '?')[0].toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-bold truncate flex items-center gap-1">
                            {c.name}
                            {isOpen ? <ChevronUp className="w-3.5 h-3.5 text-slate-400" /> : <ChevronDown className="w-3.5 h-3.5 text-slate-400" />}
                          </p>
                          {c.overdueDays >= 7 && (
                            <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-red-500/12 text-red-600 shrink-0 numeral">
                              {c.overdueDays}d overdue
                            </span>
                          )}
                          {nearLimit && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/12 text-amber-600 shrink-0 numeral">
                              <ShieldAlert className="w-3 h-3" /> Limit ₹{limit}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 numeral">
                          {c.phone && c.phone !== 'N/A' ? c.phone : 'No phone'} • ID #{c.id}
                          {c.gstin ? ` • GSTIN ${c.gstin}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <span className={`font-bold numeral text-sm mr-1 ${c.balance > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                        ₹{c.balance}
                      </span>
                      <button
                        type="button"
                        onClick={() => setUdhaarForm({ customerId: c.id, customerName: c.name, amount: '', type: 'credit', note: '' })}
                        className="px-2.5 py-1.5 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold transition-colors"
                      >
                        + Add
                      </button>
                      {c.balance > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => setUdhaarForm({ customerId: c.id, customerName: c.name, amount: String(c.balance), type: 'payment', note: 'Settled udhaar' })}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600/12 hover:bg-emerald-600 hover:text-white text-emerald-700 dark:text-emerald-400 text-xs font-semibold transition-colors"
                          >
                            Pay
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemindWhatsApp(c)}
                            className="p-1.5 rounded-lg bg-brand-700/10 hover:bg-brand-700 hover:text-white text-brand-700 dark:text-teal-400 transition-colors"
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
                    <div className="px-4 pb-4 pt-3 border-t border-hairline bg-canvas space-y-3">
                      <div className="space-y-2 text-xs">
                        {editingCustomerId === c.id ? (
                          <div className="space-y-2">
                            {editError && <p className="text-[11px] font-medium text-red-500">{editError}</p>}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="tel"
                                inputMode="tel"
                                value={editCustForm.phone}
                                onChange={(e) => setEditCustForm({ ...editCustForm, phone: e.target.value })}
                                placeholder="WhatsApp phone"
                                className="ui-input numeral"
                              />
                              <input
                                type="text"
                                value={editCustForm.gstin}
                                onChange={(e) => setEditCustForm({ ...editCustForm, gstin: e.target.value.toUpperCase() })}
                                placeholder="Customer B2B GSTIN (opt)"
                                className="ui-input font-mono uppercase"
                              />
                              <input
                                type="number"
                                inputMode="decimal"
                                min="0"
                                value={editCustForm.credit_limit}
                                onChange={(e) => setEditCustForm({ ...editCustForm, credit_limit: e.target.value })}
                                placeholder="Credit limit (₹, 0=unlimited)"
                                className="ui-input numeral"
                              />
                              <div className="flex gap-2">
                                <input
                                  type="date"
                                  value={editCustForm.due_date}
                                  onChange={(e) => setEditCustForm({ ...editCustForm, due_date: e.target.value })}
                                  className="ui-input flex-1"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveCustomerEdit(c)}
                                  className="px-3 rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center hover:bg-emerald-700"
                                  aria-label="Save customer details"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-500 flex items-center gap-1.5 numeral">
                              <Phone className="w-3.5 h-3.5" />
                              {c.phone && c.phone !== 'N/A' ? c.phone : 'No phone'}
                              {limit > 0 ? ` • Limit ₹${limit}` : ''}
                              {c.due_date ? ` • Due ${c.due_date}` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditError('');
                                setEditingCustomerId(c.id);
                                setEditCustForm({
                                  phone: c.phone === 'N/A' ? '' : (c.phone || ''),
                                  gstin: c.gstin || '',
                                  credit_limit: c.credit_limit ? String(c.credit_limit) : '',
                                  due_date: c.due_date || ''
                                });
                              }}
                              className="text-xs font-semibold text-brand-700 dark:text-teal-400 hover:underline"
                            >
                              Edit Phone / Limit / GSTIN
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="ui-surface grid grid-cols-3 divide-x divide-hairline text-center">
                        <div className="p-2">
                          <p className="text-[11px] text-slate-500 font-semibold">Credit</p>
                          <p className="text-sm font-bold text-red-600 numeral">₹{totalCredit}</p>
                        </div>
                        <div className="p-2">
                          <p className="text-[11px] text-slate-500 font-semibold">Paid</p>
                          <p className="text-sm font-bold text-emerald-600 numeral">₹{totalPaid}</p>
                        </div>
                        <div className="p-2">
                          <p className="text-[11px] text-slate-500 font-semibold">Pending</p>
                          <p className="text-sm font-bold numeral">₹{c.balance}</p>
                        </div>
                      </div>

                      <div className="ui-surface divide-y divide-hairline max-h-40 overflow-y-auto">
                        {custTx.length === 0 ? (
                          <p className="text-xs text-slate-500 text-center py-2.5">No transaction history yet.</p>
                        ) : custTx.map(tx => (
                          <div key={tx.id} className="flex items-center justify-between px-3 py-2 text-xs">
                            <div className="min-w-0 pr-2">
                              <p className="font-medium truncate">{tx.note || (tx.type === 'credit' ? 'Udhaar Added' : 'Payment Received')}</p>
                              <p className="text-[11px] text-slate-500 font-mono">{(tx.created_at || '').slice(0, 10) || 'Today'}</p>
                            </div>
                            <span className={`font-bold numeral shrink-0 ${tx.type === 'credit' ? 'text-red-600' : 'text-emerald-600'}`}>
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
        <div className="space-y-2.5">
          <h2 className="text-xs font-bold text-slate-500 uppercase tracking-wider">{uiLabels.recentInvoices}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {bills.slice(0, 6).map(b => (
              <div key={b.id} className="ui-surface p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-bold truncate numeral">{b.invoice_number || `Bill #${b.id}`} • ₹{b.total}</p>
                  <p className="text-xs text-slate-500 truncate">{b.customer_name || 'Cash Customer'}</p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button type="button" onClick={() => onPreviewBill(b)} className="p-1.5 rounded-lg text-slate-400 hover:text-brand-700" aria-label="Preview receipt">
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownloadBillPdf(b)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-hairline bg-canvas hover:bg-brand-700 hover:text-white text-xs font-semibold transition-colors"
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
