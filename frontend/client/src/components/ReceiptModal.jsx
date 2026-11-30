import React, { useState, useEffect } from 'react';
import { X, Printer, Download, Share2, QrCode, Usb } from 'lucide-react';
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
  const shopName = currentUser?.shopName || 'Chhotu';
  const upiLink = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(shopName)}&am=${encodeURIComponent(bill.total || 0)}&cu=INR`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=132x132&data=${encodeURIComponent(upiLink)}`;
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
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Thermal Receipt Preview"
    >
      <div className={`w-full max-w-sm rounded-3xl border shadow-2xl overflow-hidden ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}`}>
        <div className={`px-5 py-3.5 border-b flex items-center justify-between ${isDarkMode ? 'border-slate-800' : 'border-slate-100'}`}>
          <span className="text-xs font-bold uppercase tracking-widest text-amber-500">Thermal Receipt Preview</span>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-red-500 transition-colors" aria-label="Close receipt">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div id="thermal-receipt-printable" className={`p-6 font-mono text-xs space-y-4 max-h-[70vh] overflow-y-auto ${isDarkMode ? 'bg-slate-950/60' : 'bg-[#FFFDF8]'}`}>
          <div className="text-center space-y-1">
            <p className="text-base font-bold tracking-tight uppercase">{shopName}</p>
            {currentUser?.address && <p className="text-[10px] text-slate-400">{currentUser.address}</p>}
            <p className="text-[10px] text-slate-400">GSTIN: {currentUser?.gstin || 'N/A'} • Ph: {currentUser?.phone || 'N/A'}</p>
            <p className="text-[10px] text-slate-400">Bill #{bill.id} • {dateStr}</p>
          </div>

          <div className="border-t border-dashed border-slate-400/40 pt-3 flex justify-between text-[11px]">
            <span className="text-slate-400">Customer:</span>
            <span className="font-bold">{bill.customer_name || 'Cash Customer'}</span>
          </div>

          <div className="border-y border-dashed border-slate-400/40 py-3 space-y-1.5">
            <div className="flex justify-between text-[10px] text-slate-400 uppercase font-bold pb-1">
              <span>Item</span>
              <span>Amount</span>
            </div>
            {items.map((it, idx) => (
              <div key={idx} className="flex justify-between gap-2">
                <span className="truncate">{it.name} ({it.qty} {it.unit || 'u'})</span>
                <span className="font-bold tabular-nums shrink-0">₹{it.price}</span>
              </div>
            ))}
          </div>

          <div className="space-y-1 text-[11px]">
            {bill.subtotal != null && (
              <div className="flex justify-between text-slate-400">
                <span>Subtotal</span>
                <span className="tabular-nums">₹{bill.subtotal}</span>
              </div>
            )}
            {Number(bill.discount) > 0 && (
              <div className="flex justify-between text-emerald-500">
                <span>Discount</span>
                <span className="tabular-nums">-₹{bill.discount}</span>
              </div>
            )}
            {Number(bill.gst_rate) > 0 && (
              <>
                <div className="flex justify-between text-slate-400">
                  <span>CGST ({bill.gst_rate / 2}%)</span>
                  <span className="tabular-nums">₹{Number((Number(bill.gst_amount || 0) / 2).toFixed(2))}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>SGST ({bill.gst_rate / 2}%)</span>
                  <span className="tabular-nums">₹{Number((Number(bill.gst_amount || 0) / 2).toFixed(2))}</span>
                </div>
              </>
            )}
          </div>

          <div className="flex justify-between items-center text-sm font-extrabold border-t border-dashed border-slate-400/40 pt-2">
            <span>GRAND TOTAL</span>
            <span className="tabular-nums text-base">₹{bill.total}</span>
          </div>

          <div className={`p-3 rounded-2xl border border-dashed flex flex-col items-center gap-2 text-center ${isDarkMode ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'}`}>
            <span className="text-[10px] font-sans font-bold uppercase tracking-wider text-emerald-600 flex items-center gap-1">
              <QrCode className="w-3.5 h-3.5" />
              Scan to Pay via UPI • ₹{bill.total}
            </span>
            {!qrFailed ? (
              <img
                src={qrUrl}
                alt={`UPI QR for ₹${bill.total}`}
                onError={() => setQrFailed(true)}
                className="w-28 h-28 rounded-xl bg-white p-1 border border-slate-200"
              />
            ) : (
              <div className="w-28 h-28 rounded-xl bg-slate-100 text-slate-700 flex flex-col items-center justify-center p-2">
                <QrCode className="w-10 h-10 mb-1" />
                <span className="text-[9px] font-sans font-semibold">UPI Ready</span>
              </div>
            )}
            <p className="text-[10px] text-slate-400 font-sans">UPI ID: {upiId}</p>
          </div>

          <p className="text-center text-[10px] text-slate-400 pt-1">Dhanyavaad! Visit Again 🙏</p>
        </div>

        <div className={`p-4 border-t grid grid-cols-4 gap-1.5 ${isDarkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-white'}`}>
          <button
            onClick={() => window.print()}
            className={`flex items-center justify-center gap-1 py-2.5 rounded-xl text-[11px] font-bold border transition-colors ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'}`}
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
          <button
            onClick={handleEscPosPrint}
            title="Print to USB/Serial Thermal Printer"
            className={`flex items-center justify-center gap-1 py-2.5 rounded-xl text-[11px] font-bold border transition-colors ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'}`}
          >
            <Usb className="w-3.5 h-3.5" />
            POS
          </button>
          <button
            onClick={() => onDownloadPdf(bill)}
            className="flex items-center justify-center gap-1 py-2.5 rounded-xl text-[11px] font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </button>
          <button
            onClick={() => onShareWhatsApp(bill)}
            className="flex items-center justify-center gap-1 py-2.5 rounded-xl text-[11px] font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
        </div>
      </div>
    </div>
  );
}
