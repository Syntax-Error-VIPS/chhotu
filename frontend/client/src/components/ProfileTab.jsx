import React, { useState, useEffect } from 'react';
import {
  User, Store, Volume2, VolumeX, Moon, Sun, Download, Upload,
  Share2, ExternalLink, LogOut, Check, FileSpreadsheet, ShieldCheck, Copy, Wallet, Users, History
} from 'lucide-react';

const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export default function ProfileTab({
  isDarkMode,
  setIsDarkMode,
  isMuted,
  setIsMuted,
  currentLang,
  onChangeLang,
  uiLabels = {},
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
    upiId: currentUser?.upiId || '',
    logoUrl: currentUser?.logoUrl || ''
  });
  const [formError, setFormError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);

  useEffect(() => {
    setForm({
      name: currentUser?.name || '',
      phone: currentUser?.phone || '',
      email: currentUser?.email || '',
      shopName: currentUser?.shopName || '',
      address: currentUser?.address || '',
      gstin: currentUser?.gstin || '',
      upiId: currentUser?.upiId || '',
      logoUrl: currentUser?.logoUrl || ''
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
    || form.logoUrl !== (currentUser?.logoUrl || '')
  );

  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const scale = Math.min(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        setForm(prev => ({ ...prev, logoUrl: canvas.toDataURL('image/jpeg', 0.85) }));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const orderLink = `${window.location.origin}/shop/${encodeURIComponent(shopId)}`;

  const handleSave = (e) => {
    e.preventDefault();
    setFormError('');
    const digits = form.phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setFormError('Phone number must be at least 10 digits.');
      return;
    }
    const cleanGstin = form.gstin.trim().toUpperCase();
    if (cleanGstin && !GSTIN_PATTERN.test(cleanGstin)) {
      setFormError('GSTIN must be 15 alphanumeric characters (e.g. 22AAAAA0000A1Z5).');
      return;
    }
    onUpdateProfile({ ...form, gstin: cleanGstin });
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
    <div className="space-y-5">
      <div className="ui-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-brand-700 text-white flex items-center justify-center text-base font-extrabold shrink-0">
            {(currentUser?.name || 'C')[0].toUpperCase()}
          </div>
          <div>
            <h2 className="text-base font-bold">{currentUser?.name}</h2>
            <p className="text-xs text-slate-500">{currentUser?.shopName} • Shop ID: <span className="font-mono">{shopId}</span></p>
            <span className="inline-flex items-center gap-1 mt-0.5 text-[11px] font-semibold text-emerald-600">
              <ShieldCheck className="w-3.5 h-3.5" /> Role: <span className="uppercase">{currentUser?.role || 'owner'}</span>
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onOpenOpsModal?.('shift')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold"
          >
            <Wallet className="w-3.5 h-3.5 text-brand-700 dark:text-teal-400" />
            {uiLabels.cashDrawer || 'Cash Shift'}
          </button>
          <button
            type="button"
            onClick={() => onOpenOpsModal?.('staff')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold"
          >
            <Users className="w-3.5 h-3.5 text-brand-700 dark:text-teal-400" />
            {uiLabels.staffPin || 'Staff & PIN'}
          </button>
          <button
            type="button"
            onClick={() => onOpenOpsModal?.('audit')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold"
          >
            <History className="w-3.5 h-3.5 text-brand-700 dark:text-teal-400" />
            {uiLabels.auditLog || 'Audit Log'}
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600/10 text-red-600 hover:bg-red-600 hover:text-white text-xs font-semibold transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            {uiLabels.signOut || 'Sign Out'}
          </button>
          {onLogoutAllDevices && (
            confirmLogoutAll ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => { setConfirmLogoutAll(false); onLogoutAllDevices(); }}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700"
                >
                  Confirm Revoke All?
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmLogoutAll(false)}
                  className="px-2.5 py-1.5 rounded-lg border border-hairline text-xs font-medium"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmLogoutAll(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/30 text-red-500 hover:bg-red-600 hover:text-white text-xs font-semibold transition-colors"
                title="Revoke sessions on all devices"
              >
                Sign Out All
              </button>
            )
          )}
        </div>
      </div>

      <div className="lg:grid lg:grid-cols-12 lg:gap-5 space-y-5 lg:space-y-0">
        <form onSubmit={handleSave} className="lg:col-span-7 ui-surface p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-hairline pb-3">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <User className="w-4 h-4 text-brand-700 dark:text-teal-400" />
              Store Profile &amp; Tax Settings
            </h3>
            {isDirty && (
              <span className="px-2.5 py-0.5 rounded-full bg-amber-500/12 text-amber-600 text-[11px] font-semibold">
                Unsaved changes
              </span>
            )}
          </div>

          {formError && (
            <p className="text-xs font-medium text-red-500">{formError}</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">Full Name</label>
              <input type="text" autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="ui-input" required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">Phone Number</label>
              <input type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="ui-input numeral" required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">Email</label>
              <input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="ui-input" required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">Shop Name</label>
              <input type="text" autoComplete="organization" value={form.shopName} onChange={(e) => setForm({ ...form, shopName: e.target.value })} className="ui-input" required />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">UPI ID (for QR Receipts)</label>
              <input type="text" value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} placeholder="yourshop@upi" className="ui-input font-mono" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1">GSTIN</label>
              <input type="text" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} placeholder="15-char GSTIN (optional)" className="ui-input font-mono uppercase" />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-500 block mb-1">Shop Address</label>
            <input type="text" autoComplete="street-address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Market / Street / City" className="ui-input" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-3">
              {form.logoUrl && (
                <img src={form.logoUrl} alt="Shop Logo Preview" className="w-9 h-9 rounded-lg object-cover border border-hairline bg-white" />
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {form.logoUrl ? 'Change Shop Logo' : 'Upload Shop Logo'}
                <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </label>
              {form.logoUrl && (
                <button type="button" onClick={() => setForm(prev => ({ ...prev, logoUrl: '' }))} className="text-xs text-red-500 hover:underline">
                  Remove
                </button>
              )}
            </div>
            <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-700 text-white text-xs font-semibold hover:bg-brand-800 transition-colors">
              <Check className="w-4 h-4" />
              {uiLabels.save || 'Save'} Store Profile
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 space-y-4">
          <div className="ui-surface p-4 sm:p-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Preferences</h3>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Voice Audio Feedback</span>
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold ${isMuted ? 'bg-slate-500/12 text-slate-500' : 'bg-emerald-500/12 text-emerald-600'}`}
              >
                {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                {isMuted ? 'Muted' : 'Active'}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Appearance</span>
              <button
                type="button"
                onClick={() => setIsDarkMode(!isDarkMode)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold border border-hairline bg-canvas`}
              >
                {isDarkMode ? <Moon className="w-3.5 h-3.5 text-teal-400" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
                {isDarkMode ? 'Dark' : 'Light'}
              </button>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">Language</span>
              <select
                value={currentLang}
                onChange={(e) => onChangeLang(e.target.value)}
                className="ui-input !w-auto !py-1.5 font-semibold"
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
            <p className="text-[11px] text-slate-500 pt-1">
              Shortcuts: <span className="font-mono font-semibold">Ctrl+K</span> Quick Jump • <span className="font-mono font-semibold">Space</span> Mic • <span className="font-mono font-semibold">/</span> Search
            </p>
          </div>

          <div className="ui-surface p-4 sm:p-5 space-y-3">
            <h3 className="text-xs font-bold text-brand-700 dark:text-teal-400 uppercase tracking-wider flex items-center gap-1.5">
              <Store className="w-4 h-4" />
              Day-End Galla Closing
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg border border-hairline bg-canvas">
                <p className="text-[11px] text-slate-500">Today&apos;s Sales</p>
                <p className="font-bold numeral">₹{dayEndSummary.salesTotal}</p>
              </div>
              <div className="p-2.5 rounded-lg border border-hairline bg-canvas">
                <p className="text-[11px] text-slate-500">Est. Profit</p>
                <p className="font-bold text-emerald-600 numeral">₹{dayEndSummary.estProfit}</p>
              </div>
              <div className="p-2.5 rounded-lg border border-hairline bg-canvas">
                <p className="text-[11px] text-slate-500">Udhaar Collected</p>
                <p className="font-bold text-emerald-600 numeral">₹{dayEndSummary.collectedToday}</p>
              </div>
              <div className="p-2.5 rounded-lg border border-hairline bg-canvas">
                <p className="text-[11px] text-slate-500">Reorder SKUs</p>
                <p className="font-bold text-red-600 numeral">{lowStockItems.length}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button type="button" onClick={onShareDayEndWhatsApp} className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700">
                <Share2 className="w-3.5 h-3.5" />
                {uiLabels.whatsApp || 'WhatsApp'}
              </button>
              <button type="button" onClick={onDownloadDayEndPdf} className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-brand-700 text-white text-xs font-semibold hover:bg-brand-800">
                <Download className="w-3.5 h-3.5" />
                Galla PDF
              </button>
            </div>
          </div>

          <div className="ui-surface p-4 sm:p-5 space-y-2.5">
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
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold"
              >
                <Copy className="w-3.5 h-3.5" />
                {copiedLink ? 'Copied!' : 'Copy Link'}
              </button>
              <button
                type="button"
                onClick={onOpenCustomerOrderView}
                className="flex items-center justify-center gap-1.5 py-2 rounded-lg bg-brand-700 text-white text-xs font-semibold hover:bg-brand-800"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Store
              </button>
            </div>
          </div>

          <div className="ui-surface p-4 sm:p-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              GST Filing (GSTR-1), CA Exports &amp; Backups
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={onExportGstr1Csv} className="py-2 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold">GSTR-1 CSV</button>
              <button type="button" onClick={onExportBillsCsv} className="py-2 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold">Bills CSV</button>
              <button type="button" onClick={onExportInventoryCsv} className="py-2 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold">Stock CSV</button>
              <button type="button" onClick={onExportLedgerCsv} className="py-2 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold">Udhaar CSV</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={onExportBackupJson} className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold">
                <Download className="w-3.5 h-3.5" />
                JSON Backup
              </button>
              <label className="flex items-center justify-center gap-1.5 py-2 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold cursor-pointer">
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
