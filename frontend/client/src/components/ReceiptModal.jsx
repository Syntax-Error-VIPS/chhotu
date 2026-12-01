import React, { useState, useEffect } from 'react';
import { X, Printer, Download, Share2, QrCode, Usb, Copy, Check, CheckCircle2, FileText } from 'lucide-react';
import { parseBillItems } from '../utils/exportBill';
import { generateQrDataUrl } from '../utils/qrHelper';
import { BrandMark } from './PosVisuals';

export default function ReceiptModal({
  bill,
  currentUser,
  isDarkMode,
  onClose,
  onDownloadPdf,
  onShareWhatsApp
}) {
  const [viewMode, setViewMode] = useState('modern'); // modern | thermal
  const [qrSrc, setQrSrc] = useState('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  const upiId = currentUser?.upiId || 'rameshkirana@upi';
  const shopName = currentUser?.shopName || 'Chhotu Kirana Store';
  const isRameshShop = currentUser?.shopId === 'shop_01' || currentUser?.phone === '9876543210';
  const dueNow = bill ? (bill.payment_mode === 'split' ? Number(bill.paid_amount || 0) : Number(bill.total || 0)) : 0;
  const invoiceTitle = bill?.invoice_number || `#${bill?.id}`;
  const upiLink = bill
    ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(shopName)}&am=${encodeURIComponent(dueNow)}&cu=INR&tn=${encodeURIComponent(`Bill-${invoiceTitle}`)}`
    : '';

  useEffect(() => {
    let cancelled = false;
    if (bill && !bill.is_return && dueNow > 0 && isRameshShop) {
      setQrSrc('/ramesh-upi-qr.jpg');
    } else if (bill && !bill.is_return && dueNow > 0 && upiLink) {
      generateQrDataUrl(upiLink, 152)
        .then((url) => {
          if (!cancelled) setQrSrc(url);
        })
        .catch(() => {
          if (!cancelled) setQrSrc('');
        });
    } else {
      setQrSrc('');
    }
    return () => {
      cancelled = true;
    };
  }, [bill, dueNow, upiLink, isRameshShop]);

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
  const dateStr = (bill.date || bill.created_at || new Date().toISOString()).slice(0, 19).replace('T', ' ');
  const cgst = Number(bill.cgst_amount || 0);
  const sgst = Number(bill.sgst_amount || 0);
  const igst = Number(bill.igst_amount || 0);

  const stampLabel = bill.is_return
    ? 'CREDIT NOTE'
    : bill.payment_mode === 'udhaar'
      ? 'UDHAAR DUE'
      : bill.payment_mode === 'split'
        ? 'SPLIT PAY'
        : bill.payment_mode === 'upi'
          ? 'UPI PAID'
          : 'PAID IN FULL';

  const stampTone = bill.is_return || bill.payment_mode === 'udhaar'
    ? 'border-red-500 text-red-600 bg-red-500/10'
    : bill.payment_mode === 'split'
      ? 'border-amber-500 text-amber-700 dark:text-amber-400 bg-amber-500/10'
      : 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-emerald-500/10';

  const handleEscPosPrint = async () => {
    if ('serial' in navigator) {
      try {
        const port = await navigator.serial.requestPort();
        await port.open({ baudRate: 9600 });
        const writer = port.writable.getWriter();
        const taxLines = [];
        if (igst > 0) {
          taxLines.push(`IGST: Rs.${igst.toFixed(2)}\n`);
        } else if (Number(bill.gst_amount) > 0) {
          const half = Number((Number(bill.gst_amount) / 2).toFixed(2));
          taxLines.push(`CGST: Rs.${(cgst || half).toFixed(2)}  SGST: Rs.${(sgst || half).toFixed(2)}\n`);
        }
        const lines = [
          `\x1B@\n`,
          `${shopName}\n`,
          ...(currentUser?.gstin ? [`GSTIN: ${currentUser.gstin}\n`] : []),
          `Inv: ${invoiceTitle} | ${bill.customer_name || 'Cash'}\n`,
          `--------------------------------\n`,
          ...items.map(it => `${String(it.name || '').slice(0, 18).padEnd(18)} x${String(it.qty).padEnd(4)} Rs.${it.price}\n`),
          `--------------------------------\n`,
          ...taxLines,
          `TOTAL: Rs.${bill.total} (${stampLabel})\n\n\n\x1DVA0`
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
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tax Invoice Preview"
    >
      <div className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}`}>
        <div className={`px-5 py-3.5 border-b flex items-center justify-between gap-2 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="text-xs font-extrabold uppercase tracking-wider">Invoice {invoiceTitle}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className={`flex p-0.5 rounded-lg border text-xs ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
              <button
                type="button"
                onClick={() => setViewMode('modern')}
                className={`px-2.5 py-1 rounded-md font-bold transition-all ${viewMode === 'modern' ? 'bg-teal-700 text-white' : 'text-slate-500'}`}
              >
                Modern
              </button>
              <button
                type="button"
                onClick={() => setViewMode('thermal')}
                className={`px-2.5 py-1 rounded-md font-bold transition-all ${viewMode === 'thermal' ? 'bg-teal-700 text-white' : 'text-slate-500'}`}
              >
                58mm Slip
              </button>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600" aria-label="Close receipt">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div id="thermal-receipt-printable" className="max-h-[68vh] overflow-y-auto">
          {viewMode === 'modern' ? (
            <div className="p-5 sm:p-6 space-y-5">
              <div className={`rounded-2xl p-4 text-white flex items-start justify-between gap-3 ${bill.is_return ? 'bg-red-700' : 'bg-teal-700'}`}>
                <div className="flex items-center gap-3 min-w-0">
                  <BrandMark size="sm" />
                  <div className="min-w-0">
                    <h3 className="text-base font-extrabold truncate">{shopName}</h3>
                    <p className="text-xs text-white/80 truncate">{currentUser?.address || 'Kirana Retail Counter'} • Ph: {currentUser?.phone || 'N/A'}</p>
                    <p className="text-xs text-white/80">GSTIN: {currentUser?.gstin || 'Unregistered'}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="inline-block px-2.5 py-0.5 rounded-md bg-white/15 text-[11px] font-bold uppercase">
                    {bill.is_return ? 'Credit Note' : 'Tax Invoice'}
                  </span>
                  <p className="text-xs text-white/85 mt-1">{invoiceTitle}</p>
                  <p className="text-[11px] text-white/75">{dateStr.slice(0, 10)}</p>
                </div>
              </div>

              <div className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                <div>
                  <span className="text-[11px] font-bold uppercase text-slate-500 block">Billed To</span>
                  <p className="text-sm font-bold">{bill.customer_name || 'Cash Customer'}</p>
                  {bill.customer_phone && bill.customer_phone !== 'N/A' && (
                    <p className="text-[11px] text-slate-500 font-mono">Ph: {bill.customer_phone}</p>
                  )}
                  {bill.buyer_gstin && <p className="text-[11px] text-slate-500 font-mono">Buyer GSTIN: {bill.buyer_gstin}</p>}
                </div>
                <span className={`px-3 py-1 rounded-lg border-2 text-xs font-extrabold tracking-wider uppercase -rotate-2 ${stampTone}`}>
                  {stampLabel}
                </span>
              </div>

              <div className={`border rounded-xl overflow-hidden ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className={isDarkMode ? 'bg-slate-950 text-slate-400 border-b border-slate-800' : 'bg-slate-100 text-slate-600 border-b border-slate-200'}>
                      <th className="py-2.5 px-3 font-bold">Item</th>
                      <th className="py-2.5 px-3 font-bold text-center">Qty</th>
                      <th className="py-2.5 px-3 font-bold text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-500/15">
                    {items.map((it, idx) => {
                      const qty = Number(it.qty || 1);
                      const rate = qty > 0 ? Number((Number(it.price || 0) / qty).toFixed(2)) : Number(it.price || 0);
                      return (
                        <tr key={idx}>
                          <td className="py-2.5 px-3">
                            <p className="font-semibold">{it.name}</p>
                            <p className="text-[11px] text-slate-500">
                              ₹{rate}/{it.unit || 'u'}{it.hsn_code ? ` • HSN ${it.hsn_code}` : ''}{Number(it.gst_rate) > 0 ? ` • ${it.gst_rate}% GST` : ''}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 text-center font-medium tabular-nums">{qty} {it.unit || 'u'}</td>
                          <td className="py-2.5 px-3 text-right font-bold tabular-nums">₹{it.price}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
                {!bill.is_return && dueNow > 0 ? (
                  <div className={`p-3.5 rounded-xl border text-center flex flex-col items-center justify-center space-y-2 ${isDarkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'}`}>
                    <p className="text-xs font-bold text-teal-600 flex items-center gap-1">
                      <QrCode className="w-3.5 h-3.5" /> Pay ₹{dueNow} via UPI (Offline Ready)
                    </p>
                    {qrSrc ? (
                      <img
                        src={qrSrc}
                        alt={`Scannable UPI QR for ${upiId}`}
                        className="w-28 h-28 rounded-lg border border-slate-200 bg-white p-1"
                      />
                    ) : (
                      <div className="w-28 h-28 rounded-lg border border-dashed border-slate-400 flex items-center justify-center text-[11px] text-slate-400">
                        Generating QR...
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-mono font-semibold truncate max-w-[140px]">{upiId}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(upiId).catch(() => {});
                          setCopiedUpi(true);
                          setTimeout(() => setCopiedUpi(false), 1800);
                        }}
                        className="p-1 text-slate-400 hover:text-teal-600"
                        title="Copy UPI ID"
                      >
                        {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className={`p-3.5 rounded-xl border flex flex-col justify-center items-center text-center text-xs text-slate-500 ${isDarkMode ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-50'}`}>
                    <FileText className="w-6 h-6 text-slate-400 mb-1" />
                    <p className="font-semibold">{bill.is_return ? 'Stock Restored via Return' : 'Recorded in Customer Khata'}</p>
                  </div>
                )}

                <div className={`p-4 rounded-xl border flex flex-col justify-between space-y-2 text-xs ${isDarkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'}`}>
                  <div className="space-y-1.5">
                    {bill.subtotal != null && (
                      <div className="flex justify-between text-slate-500"><span>Subtotal</span><span className="tabular-nums">₹{bill.subtotal}</span></div>
                    )}
                    {Number(bill.discount) > 0 && (
                      <div className="flex justify-between text-emerald-600 font-semibold"><span>Discount</span><span className="tabular-nums">-₹{bill.discount}</span></div>
                    )}
                    {igst > 0 ? (
                      <div className="flex justify-between text-slate-500">
                        <span>IGST</span>
                        <span className="tabular-nums">₹{igst}</span>
                      </div>
                    ) : Number(bill.gst_amount) > 0 ? (
                      <>
                        <div className="flex justify-between text-slate-500">
                          <span>CGST</span>
                          <span className="tabular-nums">₹{cgst || Number((Number(bill.gst_amount) / 2).toFixed(2))}</span>
                        </div>
                        <div className="flex justify-between text-slate-500">
                          <span>SGST</span>
                          <span className="tabular-nums">₹{sgst || Number((Number(bill.gst_amount) - Number((Number(bill.gst_amount) / 2).toFixed(2))).toFixed(2))}</span>
                        </div>
                      </>
                    ) : null}
                    {bill.payment_mode === 'split' && (
                      <div className="pt-1 border-t border-slate-500/15 space-y-0.5 text-amber-600 font-semibold">
                        <div className="flex justify-between"><span>Paid Now</span><span>₹{bill.paid_amount ?? 0}</span></div>
                        <div className="flex justify-between"><span>To Udhaar</span><span>₹{bill.udhaar_amount ?? 0}</span></div>
                      </div>
                    )}
                  </div>
                  <div className="pt-2 border-t border-slate-500/20 flex justify-between items-center font-extrabold text-base">
                    <span>Total</span>
                    <span className="text-teal-600 tabular-nums">₹{bill.total}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className={`p-6 font-mono text-xs space-y-4 ${isDarkMode ? 'bg-slate-950/60' : 'bg-[#FFFDF8]'}`}>
              <div className="text-center space-y-1">
                <p className="text-base font-bold tracking-tight uppercase">{shopName}</p>
                {currentUser?.address && <p className="text-xs text-slate-500">{currentUser.address}</p>}
                <p className="text-xs text-slate-500">GSTIN: {currentUser?.gstin || 'N/A'} • Ph: {currentUser?.phone || 'N/A'}</p>
                <p className="text-xs text-slate-500">{invoiceTitle} • {dateStr}</p>
              </div>
              <div className="border-t border-dashed border-slate-400/50 pt-3 flex justify-between">
                <span className="text-slate-500">Customer:</span>
                <span className="font-bold">{bill.customer_name || 'Cash Customer'}</span>
              </div>
              <div className="border-y border-dashed border-slate-400/50 py-3 space-y-1.5">
                {items.map((it, idx) => (
                  <div key={idx} className="flex justify-between gap-2">
                    <span className="truncate">{it.name} ({it.qty} {it.unit || 'u'})</span>
                    <span className="font-bold tabular-nums">₹{it.price}</span>
                  </div>
                ))}
              </div>
              {Number(bill.gst_amount) > 0 && (
                <div className="flex justify-between text-xs text-slate-500">
                  <span>{igst > 0 ? 'IGST' : 'CGST+SGST'}</span>
                  <span>₹{bill.gst_amount}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-extrabold">
                <span>TOTAL ({stampLabel})</span>
                <span>₹{bill.total}</span>
              </div>
              {!bill.is_return && dueNow > 0 && qrSrc && (
                <div className="pt-2 text-center space-y-1">
                  <img src={qrSrc} alt="Scan to Pay QR" className="w-24 h-24 mx-auto rounded border border-slate-300 bg-white p-0.5 object-contain" />
                  <p className="text-[10px] text-slate-500">Scan QR to Pay ₹{dueNow}</p>
                </div>
              )}
              <p className="text-center text-xs text-slate-500">Thank you for shopping!</p>
            </div>
          )}
        </div>

        <div className={`px-5 py-3.5 border-t grid grid-cols-4 gap-2 ${isDarkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-slate-50'}`}>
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
          <button
            onClick={onClose}
            className={`flex items-center justify-center py-2.5 rounded-xl border text-xs font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 bg-white hover:bg-slate-100'}`}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
