import React, { useState, useEffect } from 'react';
import { X, Printer, Download, Share2, QrCode, Usb, Copy, Check, CheckCircle2, FileText } from 'lucide-react';
import { parseBillItems } from '../utils/exportBill';
import { generateQrDataUrl } from '../utils/qrHelper';
import { BrandMark } from './PosVisuals';

export default function ReceiptModal({
  bill,
  currentUser,
  onClose,
  onDownloadPdf,
  onShareWhatsApp
}) {
  const [viewMode, setViewMode] = useState('modern'); // modern | thermal
  const [paperWidth, setPaperWidth] = useState('58'); // 58 | 80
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
        // Fall back to browser print
      }
    }
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tax Invoice Preview"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg ui-surface rounded-xl shadow-2xl overflow-hidden modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-hairline flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="text-xs font-bold uppercase tracking-wider">Invoice {invoiceTitle}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex p-0.5 rounded-lg bg-elevated border border-hairline text-xs">
              <button
                type="button"
                onClick={() => setViewMode('modern')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${viewMode === 'modern' ? 'bg-surface shadow-sm text-zinc-900 dark:text-zinc-100' : 'text-zinc-500'}`}
              >
                Invoice
              </button>
              <button
                type="button"
                onClick={() => setViewMode('thermal')}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${viewMode === 'thermal' ? 'bg-surface shadow-sm text-zinc-900 dark:text-zinc-100' : 'text-zinc-500'}`}
              >
                58mm Slip
              </button>
            </div>
            <button onClick={onClose} className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600" aria-label="Close receipt">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div id="thermal-receipt-printable" className="max-h-[68vh] overflow-y-auto">
          {viewMode === 'modern' ? (
            <div className="p-5 space-y-4">
              <div className={`rounded-xl p-4 text-white flex items-start justify-between gap-3 ${bill.is_return ? 'bg-red-700' : 'bg-brand-700'}`}>
                <div className="flex items-center gap-3 min-w-0">
                  <BrandMark size="sm" logoUrl={currentUser?.logoUrl || ''} />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold truncate">{shopName}</h3>
                    <p className="text-[11px] text-white/80 truncate">{currentUser?.address || 'Kirana Counter'} • {currentUser?.phone || 'N/A'}</p>
                    <p className="text-[11px] text-white/80 font-mono">GSTIN: {currentUser?.gstin || 'Unregistered'}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="inline-block px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold uppercase">
                    {bill.is_return ? 'Credit Note' : 'Tax Invoice'}
                  </span>
                  <p className="text-xs text-white/90 mt-1 numeral">{invoiceTitle}</p>
                  <p className="text-[11px] text-white/75 numeral">{dateStr.slice(0, 10)}</p>
                </div>
              </div>

              <div className="p-3 rounded-lg border border-hairline bg-elevated/50 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-semibold uppercase text-zinc-500 block">Billed To</span>
                  <p className="text-sm font-bold">{bill.customer_name || 'Cash Customer'}</p>
                  {bill.customer_phone && bill.customer_phone !== 'N/A' && (
                    <p className="text-[11px] text-zinc-500 font-mono">Ph: {bill.customer_phone}</p>
                  )}
                  {bill.buyer_gstin && <p className="text-[11px] text-zinc-500 font-mono">Buyer GSTIN: {bill.buyer_gstin}</p>}
                  {bill.upi_ref && <p className="text-[11px] text-emerald-600 font-mono">UPI UTR: {bill.upi_ref}</p>}
                </div>
                <span className={`px-2.5 py-1 rounded-md border text-[11px] font-bold tracking-wider uppercase ${stampTone}`}>
                  {stampLabel}
                </span>
              </div>

              <div className="border border-hairline rounded-lg overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-elevated/70 border-b border-hairline text-zinc-500 dark:text-zinc-400">
                      <th className="py-2 px-3 font-semibold">Item</th>
                      <th className="py-2 px-3 font-semibold text-center">Qty</th>
                      <th className="py-2 px-3 font-semibold text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {items.map((it, idx) => {
                      const qty = Number(it.qty || 1);
                      const rate = qty > 0 ? Number((Number(it.price || 0) / qty).toFixed(2)) : Number(it.price || 0);
                      return (
                        <tr key={idx}>
                          <td className="py-2 px-3">
                            <p className="font-medium">{it.name}</p>
                            <p className="text-[11px] text-zinc-500 numeral">
                              ₹{rate}/{it.unit || 'u'}{it.hsn_code ? ` • HSN ${it.hsn_code}` : ''}{Number(it.gst_rate) > 0 ? ` • ${it.gst_rate}% GST` : ''}
                            </p>
                          </td>
                          <td className="py-2 px-3 text-center numeral">{qty} {it.unit || 'u'}</td>
                          <td className="py-2 px-3 text-right font-semibold numeral">₹{it.price}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-stretch">
                {!bill.is_return && dueNow > 0 ? (
                  <div className="p-3 rounded-lg border border-hairline bg-elevated/40 text-center flex flex-col items-center justify-center space-y-2">
                    <p className="text-xs font-semibold text-brand-700 dark:text-teal-300 flex items-center gap-1 numeral">
                      <QrCode className="w-3.5 h-3.5" /> Pay ₹{dueNow} via UPI
                    </p>
                    {qrSrc ? (
                      <img
                        src={qrSrc}
                        alt={`UPI QR for ${upiId}`}
                        className="w-28 h-28 rounded-md border border-hairline bg-white p-1 object-contain"
                      />
                    ) : (
                      <div className="w-28 h-28 rounded-md border border-dashed border-hairline flex items-center justify-center text-[11px] text-zinc-400">
                        Generating QR...
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="font-mono text-[11px] truncate max-w-[140px]">{upiId}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(upiId).catch(() => {});
                          setCopiedUpi(true);
                          setTimeout(() => setCopiedUpi(false), 1800);
                        }}
                        className="p-1 text-zinc-400 hover:text-brand-600"
                        title="Copy UPI ID"
                      >
                        {copiedUpi ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg border border-hairline bg-elevated/40 flex flex-col justify-center items-center text-center text-xs text-zinc-500">
                    <FileText className="w-5 h-5 text-zinc-400 mb-1" />
                    <p className="font-medium">{bill.is_return ? 'Stock Restored via Return' : 'Recorded in Customer Khata'}</p>
                  </div>
                )}

                <div className="p-3.5 rounded-lg border border-hairline bg-elevated/40 flex flex-col justify-between space-y-2 text-xs">
                  <div className="space-y-1.5">
                    {bill.subtotal != null && (
                      <div className="flex justify-between text-zinc-500"><span>Subtotal</span><span className="numeral">₹{bill.subtotal}</span></div>
                    )}
                    {Number(bill.discount) > 0 && (
                      <div className="flex justify-between text-emerald-600 font-medium"><span>Discount</span><span className="numeral">-₹{bill.discount}</span></div>
                    )}
                    {igst > 0 ? (
                      <div className="flex justify-between text-zinc-500"><span>IGST</span><span className="numeral">₹{igst}</span></div>
                    ) : Number(bill.gst_amount) > 0 ? (
                      <>
                        <div className="flex justify-between text-zinc-500"><span>CGST</span><span className="numeral">₹{cgst || Number((Number(bill.gst_amount) / 2).toFixed(2))}</span></div>
                        <div className="flex justify-between text-zinc-500"><span>SGST</span><span className="numeral">₹{sgst || Number((Number(bill.gst_amount) - Number((Number(bill.gst_amount) / 2).toFixed(2))).toFixed(2))}</span></div>
                      </>
                    ) : null}
                    {bill.payment_mode === 'split' && (
                      <div className="pt-1 border-t border-hairline space-y-0.5 text-amber-600 font-medium numeral">
                        <div className="flex justify-between"><span>Paid Now</span><span>₹{bill.paid_amount ?? 0}</span></div>
                        <div className="flex justify-between"><span>To Udhaar</span><span>₹{bill.udhaar_amount ?? 0}</span></div>
                      </div>
                    )}
                  </div>
                  <div className="pt-2 border-t border-hairline flex justify-between items-center font-bold text-base">
                    <span>Total</span>
                    <span className="text-brand-700 dark:text-teal-300 numeral">₹{bill.total}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className={`p-5 font-mono text-xs space-y-3 bg-[#FFFDF8] dark:bg-zinc-950/70 mx-auto ${paperWidth === '58' ? 'max-w-[260px]' : 'max-w-[340px]'}`}>
              <div className="flex justify-center gap-1.5 print:hidden">
                {['58', '80'].map(w => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setPaperWidth(w)}
                    className={`px-2 py-0.5 rounded text-[10px] font-sans font-semibold border ${paperWidth === w ? 'bg-brand-700 text-white border-brand-700' : 'border-hairline text-zinc-500'}`}
                  >
                    {w}mm Roll
                  </button>
                ))}
              </div>
              <div className="text-center space-y-1">
                <p className="text-sm font-bold uppercase">{shopName}</p>
                {currentUser?.address && <p className="text-[11px] text-zinc-500">{currentUser.address}</p>}
                <p className="text-[11px] text-zinc-500">GSTIN: {currentUser?.gstin || 'N/A'} • Ph: {currentUser?.phone || 'N/A'}</p>
                <p className="text-[11px] text-zinc-500">{invoiceTitle} • {dateStr}</p>
              </div>
              <div className="border-t border-dashed border-zinc-400/50 pt-2 flex justify-between">
                <span className="text-zinc-500">Customer:</span>
                <span className="font-bold">{bill.customer_name || 'Cash'}</span>
              </div>
              <div className="border-y border-dashed border-zinc-400/50 py-2.5 space-y-1">
                {items.map((it, idx) => (
                  <div key={idx} className="flex justify-between gap-2">
                    <span className="truncate">{it.name} ({it.qty} {it.unit || 'u'})</span>
                    <span className="font-bold numeral">₹{it.price}</span>
                  </div>
                ))}
              </div>
              {Number(bill.gst_amount) > 0 && (
                <div className="flex justify-between text-[11px] text-zinc-500">
                  <span>{igst > 0 ? 'IGST' : 'CGST+SGST'}</span>
                  <span>₹{bill.gst_amount}</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold">
                <span>TOTAL ({stampLabel})</span>
                <span>₹{bill.total}</span>
              </div>
              {!bill.is_return && dueNow > 0 && qrSrc && (
                <div className="pt-2 text-center space-y-1">
                  <img src={qrSrc} alt="Scan to Pay QR" className="w-24 h-24 mx-auto rounded border border-zinc-300 bg-white p-0.5 object-contain" />
                  <p className="text-[10px] text-zinc-500">Scan QR to Pay ₹{dueNow}</p>
                </div>
              )}
              <p className="text-center text-[11px] text-zinc-500">Thank you for shopping!</p>
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-hairline bg-elevated/40 grid grid-cols-4 gap-2">
          <button
            onClick={handleEscPosPrint}
            className="h-9 flex items-center justify-center gap-1.5 rounded-lg border border-hairline bg-surface hover:bg-elevated text-xs font-medium"
          >
            {'serial' in navigator ? <Usb className="w-3.5 h-3.5" /> : <Printer className="w-3.5 h-3.5" />}
            Print
          </button>
          <button
            onClick={() => onShareWhatsApp(bill)}
            className="h-9 flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
          >
            <Share2 className="w-3.5 h-3.5" />
            WhatsApp
          </button>
          <button
            onClick={() => onDownloadPdf(bill)}
            className="h-9 flex items-center justify-center gap-1.5 rounded-lg bg-brand-700 text-white text-xs font-semibold hover:bg-brand-800"
          >
            <Download className="w-3.5 h-3.5" />
            PDF
          </button>
          <button
            onClick={onClose}
            className="h-9 flex items-center justify-center rounded-lg border border-hairline bg-surface hover:bg-elevated text-xs font-semibold"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
