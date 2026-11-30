import React, { useState, useEffect } from 'react';
import {
  User, Store, Volume2, VolumeX, Moon, Sun, Download, Upload,
  Share2, ExternalLink, LogOut, Check, FileSpreadsheet, ShieldCheck, Copy
} from 'lucide-react';

export default function ProfileTab({
  isDarkMode,
  setIsDarkMode,
  isMuted,
  setIsMuted,
  currentLang,
  onChangeLang,
  currentUser,
  shopId,
  dayEndSummary,
  lowStockItems,
  onUpdateProfile,
  onShareDayEndWhatsApp,
  onDownloadDayEndPdf,
  onExportBillsCsv,
  onExportInventoryCsv,
  onExportLedgerCsv,
  onExportBackupJson,
  onImportBackupJson,
  onOpenCustomerOrderView,
  onLogout
}) {
  const [form, setForm] = useState({
    name: currentUser?.name || '',
    phone: currentUser?.phone || '',
    email: currentUser?.email || '',
    shopName: currentUser?.shopName || '',
    address: currentUser?.address || '',
    gstin: currentUser?.gstin || '',
    upiId: currentUser?.upiId || ''
  });
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    setForm({
      name: currentUser?.name || '',
      phone: currentUser?.phone || '',
      email: currentUser?.email || '',
      shopName: currentUser?.shopName || '',
      address: currentUser?.address || '',
      gstin: currentUser?.gstin || '',
      upiId: currentUser?.upiId || ''
    });
  }, [currentUser]);

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100';
  const inputCls = isDarkMode
    ? 'w-full px-3 py-2 text-xs border border-slate-700 bg-slate-800 text-slate-100 rounded-xl focus:outline-none focus:border-amber-500'
    : 'w-full px-3 py-2 text-xs border border-slate-200 bg-white text-slate-900 rounded-xl focus:outline-none focus:border-amber-500';

  const orderLink = `${window.location.origin}/?order=${encodeURIComponent(shopId)}`;

  const handleSave = (e) => {
    e.preventDefault();
    onUpdateProfile(form);
  };

  const handleFileImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        onImportBackupJson(parsed);
      } catch {
        alert('Invalid JSON backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className={`p-5 border rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardBg}`}>
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center text-xl font-extrabold shadow-sm shrink-0">
            {(currentUser?.name || 'C')[0].toUpperCase()}
          </div>
          <div>
            <h2 className="text-base font-bold">{currentUser?.name}</h2>
            <p className="text-xs text-slate-400">{currentUser?.shopName} • ID: <span className="font-mono">{shopId}</span></p>
            <span className="inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-emerald-500">
              <ShieldCheck className="w-3.5 h-3.5" /> Verified Store Account
            </span>
          </div>
        </div>
        <button
          onClick={onLogout}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white text-xs font-bold transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>

      <div className="lg:grid lg:grid-cols-12 lg:gap-6 space-y-6 lg:space-y-0">
        <form onSubmit={handleSave} className={`lg:col-span-7 p-5 border rounded-2xl space-y-4 ${cardBg}`}>
          <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-amber-500" />
            Personal & Store Details
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Full Name</label>
              <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} required />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Phone Number</label>
              <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} required />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} required />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Shop Name</label>
              <input type="text" value={form.shopName} onChange={(e) => setForm({ ...form, shopName: e.target.value })} className={inputCls} required />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">UPI ID (for QR Receipts)</label>
              <input type="text" value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} placeholder="yourshop@upi" className={inputCls} />
            </div>
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">GSTIN</label>
              <input type="text" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} placeholder="Optional" className={inputCls} />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-slate-400 uppercase block mb-1">Shop Address</label>
            <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Market / Street / City" className={inputCls} />
          </div>

          <div className="flex justify-end">
            <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold hover:bg-amber-400 transition-colors">
              <Check className="w-3.5 h-3.5" />
              Save Profile
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 space-y-5">
          <div className={`p-5 border rounded-2xl space-y-3 ${cardBg}`}>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Preferences & Shortcuts</h3>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">Voice Audio Feedback</span>
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold ${isMuted ? 'bg-slate-500/15 text-slate-400' : 'bg-emerald-500/15 text-emerald-500'}`}
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                {isMuted ? 'Muted' : 'Active'}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">Appearance</span>
              <button
                type="button"
                onClick={() => setIsDarkMode(!isDarkMode)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold ${isDarkMode ? 'bg-amber-500/15 text-amber-400' : 'bg-slate-100 text-slate-700'}`}
              >
                {isDarkMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                {isDarkMode ? 'Dark' : 'Light'}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">Language</span>
              <select
                value={currentLang}
                onChange={(e) => onChangeLang(e.target.value)}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold ${isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-200'}`}
              >
                <option value="hi">🇮🇳 हिन्दी</option>
                <option value="en">🇬🇧 English</option>
                <option value="Bhojpuri">🌾 भोजपुरी</option>
                <option value="Maithili">🏞️ मैथिली</option>
              </select>
            </div>
            <p className="text-[10px] text-slate-400 pt-1">
              Shortcuts: <span className="font-mono">Space</span> Mic • <span className="font-mono">/</span> Search • <span className="font-mono">Enter</span> Confirm • <span className="font-mono">Esc</span> Close
            </p>
          </div>

          <div className={`p-5 border rounded-2xl space-y-3 ${cardBg}`}>
            <h3 className="text-[10px] font-bold text-amber-500 uppercase tracking-widest flex items-center gap-1.5">
              <Store className="w-3.5 h-3.5" />
              Day-End Galla Closing
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className={`p-2.5 rounded-xl border ${cardBg}`}>
                <p className="text-[10px] text-slate-400">Today's Sales</p>
                <p className="font-bold tabular-nums">₹{dayEndSummary.salesTotal}</p>
              </div>
              <div className={`p-2.5 rounded-xl border ${cardBg}`}>
                <p className="text-[10px] text-slate-400">Est. Profit</p>
                <p className="font-bold text-emerald-500 tabular-nums">₹{dayEndSummary.estProfit}</p>
              </div>
              <div className={`p-2.5 rounded-xl border ${cardBg}`}>
                <p className="text-[10px] text-slate-400">Udhaar Collected</p>
                <p className="font-bold text-emerald-500 tabular-nums">₹{dayEndSummary.collectedToday}</p>
              </div>
              <div className={`p-2.5 rounded-xl border ${cardBg}`}>
                <p className="text-[10px] text-slate-400">Reorder Items</p>
                <p className="font-bold text-red-500 tabular-nums">{lowStockItems.length}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button type="button" onClick={onShareDayEndWhatsApp} className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700">
                <Share2 className="w-3.5 h-3.5" />
                WhatsApp
              </button>
              <button type="button" onClick={onDownloadDayEndPdf} className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold hover:bg-amber-400">
                <Download className="w-3.5 h-3.5" />
                Galla PDF
              </button>
            </div>
          </div>

          <div className={`p-5 border rounded-2xl space-y-2.5 ${cardBg}`}>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Customer Self-Order Portal</h3>
            <p className="text-[11px] text-slate-400 truncate font-mono">{orderLink}</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(orderLink).catch(() => {});
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'}`}
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedLink ? 'Copied!' : 'Copy Link'}
              </button>
              <button
                type="button"
                onClick={onOpenCustomerOrderView}
                className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold ${isDarkMode ? 'bg-white text-black' : 'bg-slate-900 text-white'}`}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Preview Form
              </button>
            </div>
          </div>

          <div className={`p-5 border rounded-2xl space-y-3 ${cardBg}`}>
            <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
              Accountant (CA) CSV & Backup
            </h3>
            <div className="grid grid-cols-3 gap-2">
              <button type="button" onClick={onExportBillsCsv} className={`py-2 rounded-xl border text-[11px] font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'}`}>Bills CSV</button>
              <button type="button" onClick={onExportInventoryCsv} className={`py-2 rounded-xl border text-[11px] font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'}`}>Stock CSV</button>
              <button type="button" onClick={onExportLedgerCsv} className={`py-2 rounded-xl border text-[11px] font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'}`}>Udhaar CSV</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={onExportBackupJson} className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'}`}>
                <Download className="w-3.5 h-3.5" />
                JSON Backup
              </button>
              <label className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold cursor-pointer ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'}`}>
                <Upload className="w-3.5 h-3.5" />
                Restore JSON
                <input type="file" accept=".json,application/json" onChange={handleFileImport} className="hidden" />
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
