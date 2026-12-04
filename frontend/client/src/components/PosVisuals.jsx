import React, { useEffect, useRef, useState } from 'react';
import { Camera, ScanBarcode, X, Droplets, Cookie, Sparkles, Wheat } from 'lucide-react';
import { getItemMeta, localDateStr } from '../data/mockData';

export function BrandMark({ size = 'md', logoUrl = '' }) {
  const cls = size === 'lg' ? 'w-11 h-11 rounded-xl' : size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-9 h-9 rounded-lg';
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt="Store Logo"
        className={`${cls} object-cover border border-hairline bg-white shrink-0`}
      />
    );
  }
  return (
    <div className={`${cls} bg-brand-700 text-white flex items-center justify-center shrink-0 shadow-xs`}>
      <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M7 4.5h10a2 2 0 0 1 2 2v13l-2.3-1.4-2.35 1.4L12 18.1l-2.35 1.4L7.3 18.1 5 19.5v-13a2 2 0 0 1 2-2Z" />
        <path d="M9 9.5h6" />
        <path d="M9 13h4" />
      </svg>
    </div>
  );
}

const CATEGORY_ICON_MAP = {
  Oils: Droplets,
  'Dairy & Snacks': Cookie,
  'Personal Care': Sparkles,
  Staples: Wheat,
};

export function SkuBadge({ name, imageUrl = '', category = '' }) {
  const [imgErr, setImgErr] = useState(false);
  const meta = getItemMeta(name);
  const cat = category || meta.category;
  const Icon = CATEGORY_ICON_MAP[cat] || Wheat;

  if (imageUrl && !imgErr) {
    return (
      <img
        src={imageUrl}
        alt={name}
        onError={() => setImgErr(true)}
        className="w-9 h-9 rounded-lg object-cover border border-hairline shrink-0 bg-white"
      />
    );
  }
  return (
    <div
      className="w-9 h-9 rounded-lg border border-hairline bg-elevated flex items-center justify-center shrink-0 text-zinc-600 dark:text-zinc-300"
      title={name}
    >
      <Icon className="w-4 h-4 opacity-80" />
    </div>
  );
}

export function SkeletonCardGrid({ variant = 'cards', count = 4 }) {
  if (variant === 'table') {
    return (
      <div className="ui-surface rounded-xl overflow-hidden animate-pulse" aria-busy="true">
        <div className="h-10 border-b border-hairline bg-elevated/60" />
        {Array.from({ length: count }).map((_, i) => (
          <div key={i} className="px-4 py-3 border-b border-hairline flex items-center justify-between gap-4 last:border-b-0">
            <div className="flex items-center gap-3 flex-1">
              <div className="w-8 h-8 rounded-lg bg-elevated shrink-0" />
              <div className="h-3.5 w-36 rounded bg-elevated" />
            </div>
            <div className="h-3.5 w-16 rounded bg-elevated" />
            <div className="h-3.5 w-24 rounded bg-elevated" />
          </div>
        ))}
      </div>
    );
  }
  if (variant === 'split') {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse" aria-busy="true">
        <div className="lg:col-span-7 grid grid-cols-2 gap-3">
          {Array.from({ length: count }).map((_, i) => (
            <div key={i} className="ui-surface p-4 rounded-xl h-20" />
          ))}
        </div>
        <div className="lg:col-span-5 ui-surface rounded-xl h-80" />
      </div>
    );
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 animate-pulse" aria-busy="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="ui-surface p-4 rounded-xl space-y-2.5">
          <div className="h-3 w-20 rounded bg-elevated" />
          <div className="h-6 w-28 rounded bg-elevated" />
          <div className="h-3 w-24 rounded bg-elevated" />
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
  const niceMax = Math.ceil(maxVal / 100) * 100;
  const grandPeriod = totalCash + totalUdhaar;
  const cashPct = grandPeriod > 0 ? Math.round((totalCash / grandPeriod) * 100) : 100;
  const activeBar = hoveredIdx != null ? days[hoveredIdx] : null;

  const svgW = 560;
  const svgH = 175;
  const padL = 44;
  const padR = 12;
  const padT = 14;
  const padB = 26;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const colStep = plotW / days.length;
  const barW = Math.min(26, Math.max(6, colStep * 0.56));
  const gridStroke = isDarkMode ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.07)';
  const axisText = isDarkMode ? '#71717A' : '#71717A';

  return (
    <div className="ui-surface p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{rangeDays}-day revenue</h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 numeral">
            {activeBar
              ? `${activeBar.label}: Cash/UPI ₹${Math.round(activeBar.cash)} · Credit ₹${Math.round(activeBar.udhaar)} (${activeBar.count} ${activeBar.count === 1 ? 'bill' : 'bills'})`
              : grandPeriod > 0
                ? `₹${Math.round(grandPeriod)} total · ${cashPct}% Cash/UPI · ${100 - cashPct}% Credit`
                : `No bills recorded in the last ${rangeDays} days`}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-3 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-brand-600" />Cash/UPI</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-amber-500" />Credit</span>
          </div>
          <div className="flex p-0.5 rounded-lg bg-elevated border border-hairline text-xs">
            {[7, 14, 30].map(n => (
              <button
                key={n}
                type="button"
                onClick={() => { setRangeDays(n); setHoveredIdx(null); }}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  rangeDays === n ? 'bg-surface text-zinc-900 dark:text-zinc-100 shadow-sm' : 'text-zinc-500 hover:text-zinc-700'
                }`}
              >
                {n}D
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive SVG Revenue Chart with Axis Gridlines */}
      <div className="w-full overflow-hidden">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-44 select-none" role="img" aria-label="Revenue trend chart">
          {[0, 0.5, 1].map((frac, idx) => {
            const y = padT + plotH * (1 - frac);
            const val = Math.round(niceMax * frac);
            return (
              <g key={idx}>
                <line x1={padL} y1={y} x2={svgW - padR} y2={y} stroke={gridStroke} strokeDasharray={frac === 0 ? undefined : '3 3'} />
                <text x={padL - 8} y={y + 3.5} textAnchor="end" fontSize="10" fill={axisText} className="numeral">
                  ₹{val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                </text>
              </g>
            );
          })}

          {days.map((d, idx) => {
            const xCenter = padL + colStep * (idx + 0.5);
            const xBar = xCenter - barW / 2;
            const cashH = (d.cash / niceMax) * plotH;
            const udhaarH = (d.udhaar / niceMax) * plotH;
            const totalH = cashH + udhaarH;
            const isHovered = hoveredIdx === idx;
            const showLabel = rangeDays <= 7 || idx % 5 === 0 || idx === days.length - 1;

            return (
              <g
                key={d.key}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => setHoveredIdx(isHovered ? null : idx)}
                className="cursor-pointer"
              >
                <rect
                  x={padL + colStep * idx + 1}
                  y={padT}
                  width={Math.max(4, colStep - 2)}
                  height={plotH}
                  rx="4"
                  fill={isHovered ? (isDarkMode ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.03)') : 'transparent'}
                />
                <rect
                  x={xBar}
                  y={padT + plotH - 1}
                  width={barW}
                  height={totalH > 0 ? 0 : 1}
                  rx="0.5"
                  fill={gridStroke}
                />
                {cashH > 0 && (
                  <rect
                    x={xBar}
                    y={padT + plotH - cashH}
                    width={barW}
                    height={cashH}
                    rx={udhaarH > 0 ? '0' : '3'}
                    fill="#0D9488"
                    opacity={hoveredIdx == null || isHovered ? 0.95 : 0.45}
                  />
                )}
                {udhaarH > 0 && (
                  <rect
                    x={xBar}
                    y={padT + plotH - totalH}
                    width={barW}
                    height={udhaarH}
                    rx="3"
                    fill="#F59E0B"
                    opacity={hoveredIdx == null || isHovered ? 0.95 : 0.45}
                  />
                )}
                {showLabel && (
                  <text x={xCenter} y={svgH - 6} textAnchor="middle" fontSize="10" fill={isHovered ? '#0F766E' : axisText} fontWeight={isHovered ? '600' : '400'}>
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function BarcodeScannerModal({ open, onClose, onDetected }) {
  const [manualCode, setManualCode] = useState('');
  const [cameraError, setCameraError] = useState('');
  const [scanning, setScanning] = useState(false);
  const videoRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    let stream = null;
    let cancelled = false;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);

    const startScan = async () => {
      if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
        setCameraError('Live camera BarcodeDetector is unavailable in this browser. Type code or connect a USB/HID barcode scanner below.');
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
      window.removeEventListener('keydown', onKey);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [open, onClose, onDetected]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Barcode Scanner"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md ui-surface rounded-xl shadow-2xl overflow-hidden modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 border-b border-hairline flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <ScanBarcode className="w-4 h-4 text-brand-600" />
            <span>Scan or Enter Barcode</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600" aria-label="Close scanner">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          <div className="relative h-44 rounded-lg overflow-hidden border border-hairline bg-elevated flex items-center justify-center">
            <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />
            {(!scanning || cameraError) && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center gap-2">
                <Camera className="w-6 h-6 text-zinc-400" />
                <p className="text-xs text-zinc-500 dark:text-zinc-400">{cameraError || 'Starting camera...'}</p>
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
              inputMode="numeric"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Scan or type barcode (e.g. 8901491101813)"
              className="ui-input flex-1"
              autoFocus
            />
            <button type="submit" className="px-4 h-[38px] rounded-lg bg-brand-700 text-white text-xs font-semibold hover:bg-brand-800">
              Lookup
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
