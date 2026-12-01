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

export function SkuBadge({ name, imageUrl = '' }) {
  const [imgErr, setImgErr] = useState(false);
  const meta = getItemMeta(name);
  if (imageUrl && !imgErr) {
    return (
      <img
        src={imageUrl}
        alt={name}
        onError={() => setImgErr(true)}
        className="w-9 h-9 rounded-lg object-cover border border-slate-500/20 shrink-0 bg-white"
      />
    );
  }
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
  const [rangeDays, setRangeDays] = useState(7);
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const days = [];
  for (let i = rangeDays - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = localDateStr(d);
    const label = rangeDays <= 7
      ? d.toLocaleDateString('en-IN', { weekday: 'short' })
      : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    days.push({ key, label, cash: 0, udhaar: 0, count: 0 });
  }

  let totalCash = 0;
  let totalUdhaar = 0;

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
    bucket.count += 1;
    totalCash += cashPart;
    totalUdhaar += udhaarPart;
  });

  const maxVal = Math.max(100, ...days.map((d) => d.cash + d.udhaar));
  const grandPeriod = totalCash + totalUdhaar;
  const cashPct = grandPeriod > 0 ? Math.round((totalCash / grandPeriod) * 100) : 100;
  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const activeBar = hoveredIdx != null ? days[hoveredIdx] : null;

  return (
    <div className={`p-5 border rounded-2xl space-y-4 ${cardBg}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold">{rangeDays}-Day Revenue Analytics</h3>
          <p className="text-xs text-slate-500">
            {activeBar
              ? `${activeBar.label}: Cash/UPI ₹${Math.round(activeBar.cash)} • Udhaar ₹${Math.round(activeBar.udhaar)} (${activeBar.count} bills)`
              : `Total ₹${Math.round(grandPeriod)} • ${cashPct}% Instant Cash/UPI vs ${100 - cashPct}% Credit`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className={`flex p-0.5 rounded-lg border text-xs ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'}`}>
            {[7, 14, 30].map(n => (
              <button
                key={n}
                type="button"
                onClick={() => { setRangeDays(n); setHoveredIdx(null); }}
                className={`px-2.5 py-1 rounded-md font-bold ${rangeDays === n ? 'bg-teal-700 text-white' : 'text-slate-500'}`}
              >
                {n}D
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Payment Mix Bar */}
      <div className={`w-full h-2 rounded-full overflow-hidden flex ${isDarkMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
        <div className="bg-teal-600 h-full transition-all" style={{ width: `${cashPct}%` }} />
        <div className="bg-amber-500 h-full transition-all" style={{ width: `${100 - cashPct}%` }} />
      </div>

      <div
        className="grid gap-1.5 items-end h-36 pt-6 relative"
        style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
      >
        {days.map((d, idx) => {
          const cashH = Math.round((d.cash / maxVal) * 100);
          const udhaarH = Math.round((d.udhaar / maxVal) * 100);
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={d.key}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => setHoveredIdx(isHovered ? null : idx)}
              className="flex flex-col items-center gap-1 h-full justify-end cursor-pointer relative group"
            >
              {isHovered && (
                <div className={`absolute -top-7 left-1/2 -translate-x-1/2 z-20 px-2 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shadow-md border ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-900 border-slate-800 text-white'}`}>
                  ₹{Math.round(d.cash + d.udhaar)}
                </div>
              )}
              <div
                className={`w-full max-w-[30px] h-24 rounded-md flex flex-col justify-end overflow-hidden transition-all ${
                  isHovered ? 'ring-2 ring-teal-500' : ''
                } ${isDarkMode ? 'bg-slate-800/70' : 'bg-slate-100'}`}
              >
                {udhaarH > 0 && <div className="w-full bg-amber-500 transition-all" style={{ height: `${udhaarH}%` }} />}
                {cashH > 0 && <div className="w-full bg-teal-600 transition-all" style={{ height: `${cashH}%` }} />}
              </div>
              {(rangeDays <= 7 || idx % 5 === 0 || idx === days.length - 1) ? (
                <span className="text-[11px] font-medium text-slate-500 truncate max-w-full">{d.label}</span>
              ) : (
                <span className="text-[11px] text-transparent select-none">.</span>
              )}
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
            // Continue scanning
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
              placeholder="Scan or type barcode (e.g. 8901491101813)"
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
