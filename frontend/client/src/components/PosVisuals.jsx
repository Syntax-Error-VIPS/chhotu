import React, { useEffect, useRef, useState } from 'react';
import { Camera, ScanBarcode, X } from 'lucide-react';
import { getItemMeta, localDateStr } from '../data/mockData';

export function BrandMark({ size = 'md' }) {
  const cls = size === 'lg' ? 'w-12 h-12 rounded-2xl' : size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';
  return (
    <div className={`${cls} bg-teal-700 text-white flex items-center justify-center shadow-sm shrink-0`}>
      <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 7h16l-1.5 11a2 2 0 0 1-2 1.7H7.5a2 2 0 0 1-2-1.7L4 7Z" />
        <path d="M8 7V5a4 4 0 0 1 8 0v2" />
        <path d="M9.5 12.5h5" />
      </svg>
    </div>
  );
}

export function SkuBadge({ name }) {
  const meta = getItemMeta(name);
  return (
    <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-xs font-bold tracking-tight shrink-0 ${meta.tone}`}>
      {meta.abbr}
    </div>
  );
}

export function SkeletonCardGrid({ isDarkMode, count = 4 }) {
  const box = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const bar = isDarkMode ? 'bg-slate-800' : 'bg-slate-200';
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse" aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className={`p-5 rounded-xl border ${box} space-y-3`}>
          <div className={`h-4 w-1/3 rounded ${bar}`} />
          <div className={`h-7 w-1/2 rounded ${bar}`} />
          <div className={`h-3 w-2/3 rounded ${bar}`} />
        </div>
      ))}
    </div>
  );
}

export function SalesAnalyticsChart({ bills, isDarkMode }) {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = localDateStr(d);
    const label = d.toLocaleDateString('en-IN', { weekday: 'short' });
    days.push({ key, label, cash: 0, udhaar: 0 });
  }

  bills.forEach((b) => {
    if (b.is_return) return;
    const rawDate = b.date || b.created_at;
    const key = rawDate ? localDateStr(rawDate) : localDateStr();
    const bucket = days.find((d) => d.key === key);
    if (!bucket) return;
    const total = Number(b.total || 0);
    const udhaarPart = b.payment_mode === 'udhaar'
      ? total
      : b.payment_mode === 'split'
        ? Number(b.udhaar_amount || 0)
        : 0;
    const cashPart = Math.max(0, total - udhaarPart);
    bucket.cash += cashPart;
    bucket.udhaar += udhaarPart;
  });

  const maxVal = Math.max(100, ...days.map((d) => d.cash + d.udhaar));
  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';

  return (
    <div className={`p-5 border rounded-xl space-y-4 ${cardBg}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold">7-Day Revenue Breakdown</h3>
          <p className="text-xs text-slate-500">Cash/UPI collections vs Udhaar credit</p>
        </div>
        <div className="flex items-center gap-4 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-teal-600" /> Cash / UPI
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> Udhaar
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2">
        {days.map((d) => {
          const cashH = Math.round((d.cash / maxVal) * 100);
          const udhaarH = Math.round((d.udhaar / maxVal) * 100);
          return (
            <div key={d.key} className="flex flex-col items-center gap-1.5 h-full justify-end">
              <div
                className={`w-full max-w-[34px] h-24 rounded-md flex flex-col justify-end overflow-hidden ${isDarkMode ? 'bg-slate-800/70' : 'bg-slate-100'}`}
                title={`${d.label}: Cash/UPI ₹${Math.round(d.cash)} • Udhaar ₹${Math.round(d.udhaar)}`}
              >
                {udhaarH > 0 && <div className="w-full bg-amber-500 transition-all" style={{ height: `${udhaarH}%` }} />}
                {cashH > 0 && <div className="w-full bg-teal-600 transition-all" style={{ height: `${cashH}%` }} />}
              </div>
              <span className="text-xs font-medium text-slate-500">{d.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function BarcodeScannerModal({ open, isDarkMode, onClose, onDetected }) {
  const [manualCode, setManualCode] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    let stream = null;
    let cancelled = false;

    const startScan = async () => {
      if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Live camera BarcodeDetector is unavailable in this browser. Enter barcode below.');
        return;
      }
      try {
        setScanning(true);
        setCameraError('');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (cancelled) return;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const detector = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'code_128'] });
        const tick = async () => {
          if (cancelled || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              onDetected(codes[0].rawValue);
              onClose();
              return;
            }
          } catch {
            // Keep scanning on frame errors
          }
          if (!cancelled) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      } catch {
        setCameraError('Could not access camera. Check permissions or type the barcode below.');
      } finally {
        if (cancelled && stream) {
          stream.getTracks().forEach((t) => t.stop());
        }
      }
    };

    startScan();
    return () => {
      cancelled = true;
      setScanning(false);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [open, onClose, onDetected]);

  if (!open) return null;
  const surface = isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Barcode Scanner">
      <div className={`w-full max-w-md rounded-2xl border shadow-2xl overflow-hidden ${surface}`}>
        <div className={`px-5 py-4 border-b flex items-center justify-between ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="flex items-center gap-2 font-bold text-sm">
            <ScanBarcode className="w-4 h-4 text-teal-600" />
            <span>Scan or Enter Barcode</span>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-slate-600" aria-label="Close scanner">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className={`relative h-44 rounded-xl overflow-hidden border flex items-center justify-center ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
            <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />
            {(!scanning || cameraError) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center gap-2">
                <Camera className="w-7 h-7 text-slate-400" />
                <p className="text-xs text-slate-500">{cameraError || 'Starting camera...'}</p>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!manualCode.trim()) return;
              onDetected(manualCode.trim());
              setManualCode('');
              onClose();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Type barcode (e.g. 8901491101813)"
              className={`flex-1 px-3.5 py-2.5 text-sm border rounded-xl focus:outline-none focus:border-teal-600 ${isDarkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
              autoFocus
            />
            <button type="submit" className="px-4 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800">
              Lookup
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
