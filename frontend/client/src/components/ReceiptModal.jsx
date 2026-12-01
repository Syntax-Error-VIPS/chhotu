import React, { useState, useEffect } from 'react';
import { X, Printer, Download, Share2, QrCode, Usb, Copy, Check } from 'lucide-react';
import { parseBillItems } from '../utils/exportBill';

export default function ReceiptModal({
  bill,
  currentUser,
  isDarkMode,
  onClose,
  onDownloadPdf,
  onShareWhatsApp
}) {
  const [qrFailed, setQrFailed] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  useEffect(() => {
    if (!bill) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bill, onClose]);

  if (!bill) return null;

  const items = parseBillItems(bill.items);
  const upiId = currentUser?.upiId || 'rameshkirana@upi';
  const shopName = currentUser?.shopName || 'Chhotu Kirana Store';
  const dueNow = bill.payment_mode === 'split' ? Number(bill.paid_amount || 0) : Number(bill.total || 0);
  const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(shopName)}&am=${encodeURIComponent(dueNow)}&cu=INR&tn=${encodeURIComponent(`Bill-${bill.id}`)}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=148x148&data=${encodeURIComponent(upiLink)}`;
  const dateStr = (bill.date || bill.created_at || new Date().toISOString()).slice(0, 19).replace('T', ' ');

  const handleEscPosPrint = async () => {
    if ('serial' in navigator) {
      try {
        const port = await navigator.serial.requestPort();
        await port.open({ baudRate: 9600 });
        const writer = port.writable.getWriter();
        const lines = [
          `\x1B@\n`,
          `${shopName}\n`,
          `Bill #${bill.id} | ${bill.customer_name || 'Cash'}\n`,
          `--------------------------------\n`,
          ...items.map(it => `${it.name} x${it.qty}  Rs.${it.price}\n`),
          `--------------------------------\n`,
          `TOTAL: Rs.${bill.total}\n\n\n\x1DVA0`
        ];
        await writer.write(new TextEncoder().encode(lines.join('')));
        writer.releaseLock();
        await port.close();
        return;
      } catch {
        // User cancelled or no serial ESC/POS printer — fall back to browser print
      }
    }
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tax Invoice Receipt"
    >
      <div className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}`}>
        <div className={`px-5 py-3.5 border-b flex items-center justify-between ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <span className="text-xs font-bold uppercase tracking-wider text-teal-600">
            {bill.is_return ? 'Credit Note (Return)' : 'Thermal Receipt • 58/80mm'}
          </span>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600" aria-label="Close receipt">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div id="thermal-receipt-printable" className={`p-6 font-mono text-xs space-y-4 max-h-[68vh] overflow-y-auto ${isDarkMode ? 'bg-slate-950/60' : 'bg-[#FFFDF8]'}`}>
          <div className="text-center space-y-1">
            <p className="text-base font-bold tracking-tight uppercase">{shopName}</p>
            {currentUser?.address && <p className="text-xs text-slate-500">{currentUser.address}</p>}
            <p className="text-xs text-slate-500">GSTIN: {currentUser?.gstin || 'Unregistered'} • Ph: {currentUser?.phone || 'N/A'}</p>
            <p className="text-xs text-slate-500">Invoice #{bill.id} • {dateStr}</p>
          </div>

          <div className="border-t border-dashed border-slate-400/50 pt-3 flex justify-between text-xs">
            <span className="text-slate-500">Customer:</span>
            <span className="font-bold">{bill.customer_name || 'Cash Customer'}</span>
          </div>

          <div className="border-y border-dashed border-slate-400/50 py-3 space-y-2">
            <div className="flex justify-between text-xs text-slate-500 uppercase font-bold pb-1">
              <span>Item / HSN</span>
              <span>Amount</span>
            </div>
            {items.map((it, idx) => (
              <div key={idx} className="flex justify-between gap-2 text-xs">
                <span className="truncate">
                  {it.name} ({it.qty} {it.unit || 'u'})
                  {it.hsn_code ? ` [${it.hsn_code}]` : ''}
                </span>
                <span className="font-bold tabular-nums shrink-0">₹{it.price}</span>
              </div>
            ))}
          </div>

          <div className="space-y-1 text-xs">
            {bill.subtotal != null && (
              <div className="flex justify-between text-slate-500">
                <span>Subtotal</span>
                <span>₹{bill.subtotal}</span>
              </div>
            )}
            {Number(bill.discount) > 0 && (
              <div className="flex justify-between text-emerald-600">
                <span>Discount</span>
                <span>-₹{bill.discount}</span>
              </div>
            )}
            {Number(bill.gst_amount) > 0 && (
              <div className="flex justify-between text-slate-500">
                <span>CGST + SGST ({Number(bill.gst_rate) > 0 ? `${bill.gst_rate}%` : 'Item slabs'})</span>
                <span>₹{bill.gst_amount}</span>
              </div>
            )}
            <div className="flex justify-between text-sm font-extrabold pt-1 border-t border-dashed border-slate-400/50">
              <span>{bill.is_return ? 'CREDIT REFUND' : 'GRAND TOTAL'}</span>
              <span className="tabular-nums">₹{bill.total}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-500 pt-1">
              <span>Payment Mode</span>
              <span className="font-bold uppercase">{bill.payment_mode || 'cash'}</span>
            </div>
            {bill.payment_mode === 'split' && (
              <div className="flex justify-between text-xs text-amber-600 font-semibold">
                <span>Paid ₹{bill.paid_amount ?? 0}</span>
                <span>Udhaar ₹{bill.udhaar_amount ?? 0}</span>
              </div>
            )}
          </div>

          {!bill.is_return && dueNow > 0 && (
            <div className={`p-3.5 rounded-xl border text-center space-y-2 ${isDarkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'}`}>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center justify-center gap-1.5">
                <QrCode className="w-3.5 h-3.5 text-teal-600" /> Scan & Pay ₹{dueNow} via UPI
              </p>
              {!qrFailed ? (
                <img
                  src={qrUrl}
                  alt={`UPI QR for ${upiId}`}
                  onError={() => setQrFailed(true)}
                  className="w-32 h-32 mx-auto rounded-lg border border-slate-200 bg-white p-1"
                />
              ) : (
                <div className="py-2 text-xs text-slate-500">Offline mode: pay directly via UPI ID below</div>
              )}
              <div className="flex items-center justify-center gap-2">
                <span className="text-xs font-bold">{upiId}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(upiId).catch(() => {});
                    setCopiedUpi(true);
                    setTimeout(() => setCopiedUpi(false), 1800);
                  }}
                  className="p-1 rounded text-slate-400 hover:text-teal-600"
                  title="Copy UPI ID"
                >
                  {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          )}

          <p className="text-center text-xs text-slate-500 pt-1">Thank you for shopping at {shopName}</p>
        </div>

        <div className={`px-5 py-3.5 border-t grid grid-cols-3 gap-2 ${isDarkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-50'}`}>
          <button
            onClick={handleEscPosPrint}
            className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-semibold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 bg-white hover:bg-slate-100'}`}
          >
            {'serial' in navigator ? <Usb className="w-3.5 h-3.5" /> : <Printer className="w-3.5 h-3.5" />}
            Print
          </button>
          <button
            onClick={() => onShareWhatsApp(bill)}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
          >
            <Share2 className="w-3.5 h-3.5" />
            WhatsApp
          </button>
          <button
            onClick={() => onDownloadPdf(bill)}
            className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </button>
        </div>
      </div>
    </div>
  );
}
