import React, { useState, useEffect } from 'react';
import {
  User, Store, Volume2, VolumeX, Moon, Sun, Download, Upload,
  Share2, ExternalLink, LogOut, Check, FileSpreadsheet, ShieldCheck, Copy, Wallet, Users, History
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
  onExportGstr1Csv,
  onExportInventoryCsv,
  onExportLedgerCsv,
  onExportBackupJson,
  onImportBackupJson,
  onOpenCustomerOrderView,
  onOpenOpsModal,
  onNotifyError,
  onLogout,
  onLogoutAllDevices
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

  const isDirty = (
    form.name !== (currentUser?.name || '')
    || form.phone !== (currentUser?.phone || '')
    || form.email !== (currentUser?.email || '')
    || form.shopName !== (currentUser?.shopName || '')
    || form.address !== (currentUser?.address || '')
    || form.gstin !== (currentUser?.gstin || '')
    || form.upiId !== (currentUser?.upiId || '')
  );

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const inputCls = isDarkMode
    ? 'w-full px-3.5 py-2.5 text-xs border border-slate-700 bg-slate-950 text-slate-100 rounded-xl focus:outline-none focus:border-teal-500'
    : 'w-full px-3.5 py-2.5 text-xs border border-slate-300 bg-white text-slate-900 rounded-xl focus:outline-none focus:border-teal-600';

  const orderLink = `${window.location.origin}/shop/${encodeURIComponent(shopId)}`;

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
        onNotifyError?.('Invalid JSON backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className={`p-5 border rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${cardBg}`}>
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-teal-700 text-white flex items-center justify-center text-lg font-extrabold shrink-0">
            {(currentUser?.name || 'C')[0].toUpperCase()}
          </div>
          <div>
            <h2 className="text-base font-bold">{currentUser?.name}</h2>
            <p className="text-xs text-slate-500">{currentUser?.shopName} • Shop ID: <span className="font-mono">{shopId}</span></p>
            <span className="inline-flex items-center gap-1 mt-1 text-xs font-semibold text-emerald-600">
              <ShieldCheck className="w-4 h-4" /> Role: <span className="uppercase">{currentUser?.role || 'owner'}</span>
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onOpenOpsModal?.('shift')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}
          >
            <Wallet className="w-4 h-4 text-teal-600" />
            Cash Shift
          </button>
          <button
            type="button"
            onClick={() => onOpenOpsModal?.('staff')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}
          >
            <Users className="w-4 h-4 text-teal-600" />
            Staff &amp; PIN
          </button>
          <button
            type="button"
            onClick={() => onOpenOpsModal?.('audit')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}
          >
            <History className="w-4 h-4 text-teal-600" />
            Audit Log
          </button>
          <button
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-600/10 text-red-600 hover:bg-red-600 hover:text-white text-xs font-bold transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
          {onLogoutAllDevices && (
            <button
              type="button"
              onClick={onLogoutAllDevices}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-red-500/30 text-red-500 hover:bg-red-600 hover:text-white text-xs font-bold transition-colors"
              title="Revoke sessions on all devices"
            >
              Sign Out All
            </button>
          )}
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-12 lg:gap-6 space-y-6 lg:space-y-0">
        <form onSubmit={handleSave} className={`lg:col-span-7 p-5 border rounded-2xl space-y-4 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <User className="w-4 h-4 text-teal-600" />
              Store Profile &amp; Tax Settings
            </h3>
            {isDirty && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 text-xs font-bold">
                Unsaved changes
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">Full Name</label>
              <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">Phone Number</label>
              <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">Email</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">Shop Name</label>
              <input type="text" value={form.shopName} onChange={(e) => setForm({ ...form, shopName: e.target.value })} className={inputCls} required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">UPI ID (for QR Receipts)</label>
              <input type="text" value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} placeholder="yourshop@upi" className={inputCls} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">GSTIN</label>
              <input type="text" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value })} placeholder="Optional" className={inputCls} />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1">Shop Address</label>
            <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Market / Street / City" className={inputCls} />
          </div>

          <div className="flex justify-end">
            <button type="submit" className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 transition-colors">
              <Check className="w-4 h-4" />
              Save Store Profile
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 space-y-5">
          <div className={`p-5 border rounded-2xl space-y-3 ${cardBg}`}>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Preferences</h3>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Voice Audio Feedback</span>
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold ${isMuted ? 'bg-slate-500/15 text-slate-500' : 'bg-emerald-500/15 text-emerald-600'}`}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                {isMuted ? 'Muted' : 'Active'}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Appearance</span>
              <button
                type="button"
                onClick={() => setIsDarkMode(!isDarkMode)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl font-bold ${isDarkMode ? 'bg-teal-500/15 text-teal-400' : 'bg-slate-100 text-slate-700'}`}
              >
                {isDarkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                {isDarkMode ? 'Dark' : 'Light'}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Language</span>
              <select
                value={currentLang}
                onChange={(e) => onChangeLang(e.target.value)}
                className={`px-3 py-2 rounded-xl border text-xs font-bold ${isDarkMode ? 'bg-slate-950 border-slate-700' : 'bg-slate-50 border-slate-300'}`}
              >
                <option value="hi">Hindi (HI)</option>
                <option value="en">English (EN)</option>
                <option value="mr">Marathi (MR)</option>
                <option value="gu">Gujarati (GU)</option>
                <option value="ta">Tamil (TA)</option>
                <option value="Bhojpuri">Bhojpuri (BH)</option>
                <option value="Maithili">Maithili (MA)</option>
              </select>
            </div>
            <p className="text-xs text-slate-500 pt-1">
              Shortcuts: <span className="font-mono font-semibold">Ctrl+K</span> Quick Jump • <span className="font-mono font-semibold">Space</span> Mic • <span className="font-mono font-semibold">/</span> Search
            </p>
          </div>

          <div className={`p-5 border rounded-2xl space-y-3 ${cardBg}`}>
            <h3 className="text-xs font-bold text-teal-600 uppercase tracking-wider flex items-center gap-1.5">
              <Store className="w-4 h-4" />
              Day-End Galla Closing
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className={`p-3 rounded-xl border ${cardBg}`}>
                <p className="text-xs text-slate-500">Today&apos;s Sales</p>
                <p className="font-extrabold tabular-nums">₹{dayEndSummary.salesTotal}</p>
              </div>
              <div className={`p-3 rounded-xl border ${cardBg}`}>
                <p className="text-xs text-slate-500">Est. Profit</p>
                <p className="font-extrabold text-emerald-600 tabular-nums">₹{dayEndSummary.estProfit}</p>
              </div>
              <div className={`p-3 rounded-xl border ${cardBg}`}>
                <p className="text-xs text-slate-500">Udhaar Collected</p>
                <p className="font-extrabold text-emerald-600 tabular-nums">₹{dayEndSummary.collectedToday}</p>
              </div>
              <div className={`p-3 rounded-xl border ${cardBg}`}>
                <p className="text-xs text-slate-500">Reorder SKUs</p>
                <p className="font-extrabold text-red-600 tabular-nums">{lowStockItems.length}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button type="button" onClick={onShareDayEndWhatsApp} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700">
                <Share2 className="w-3.5 h-3.5" />
                WhatsApp
              </button>
              <button type="button" onClick={onDownloadDayEndPdf} className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800">
                <Download className="w-3.5 h-3.5" />
                Galla PDF
              </button>
            </div>
          </div>

          <div className={`p-5 border rounded-2xl space-y-2.5 ${cardBg}`}>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Public Storefront Link</h3>
            <p className="text-xs text-slate-500 truncate font-mono">{orderLink}</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(orderLink).catch(() => {});
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedLink ? 'Copied!' : 'Copy Link'}
              </button>
              <button
                type="button"
                onClick={onOpenCustomerOrderView}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Store
              </button>
            </div>
          </div>

          <div className={`p-5 border rounded-2xl space-y-3 ${cardBg}`}>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              GST Filing (GSTR-1), CA Exports &amp; Backups
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={onExportGstr1Csv} className={`py-2 rounded-xl border text-xs font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}>GSTR-1 CSV</button>
              <button type="button" onClick={onExportBillsCsv} className={`py-2 rounded-xl border text-xs font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}>Bills CSV</button>
              <button type="button" onClick={onExportInventoryCsv} className={`py-2 rounded-xl border text-xs font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}>Stock CSV</button>
              <button type="button" onClick={onExportLedgerCsv} className={`py-2 rounded-xl border text-xs font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}>Udhaar CSV</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={onExportBackupJson} className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-bold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}>
                <Download className="w-3.5 h-3.5" />
                JSON Backup
              </button>
              <label className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl border text-xs font-bold cursor-pointer ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 hover:bg-slate-50'}`}>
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
