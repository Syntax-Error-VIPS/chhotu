import React, { useState } from 'react';
import {
  ShieldAlert, Moon, Sun, CheckCircle2, X, Eye, EyeOff, Globe
} from 'lucide-react';
import { BrandMark } from './PosVisuals';
import { TRANSLATIONS } from '../data/translations';

const GSTIN_RX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export default function AuthScreen({
  isDarkMode,
  setIsDarkMode,
  currentLang = 'hi',
  onChangeLang,
  authMode,
  setAuthMode,
  authError,
  setAuthError,
  loginInput,
  setLoginInput,
  signupInput,
  setSignupInput,
  rememberMe,
  setRememberMe,
  onLogin,
  onSignup,
  onRequestOtp,
  onResetPassword
}) {
  const [legalDoc, setLegalDoc] = useState(null); // null | 'privacy' | 'terms'
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpSentInfo, setOtpSentInfo] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const t = (TRANSLATIONS[currentLang] || TRANSLATIONS.en).auth || TRANSLATIONS.en.auth;

  const validateSignupField = (field, val) => {
    setFieldErrors(prev => {
      const next = { ...prev };
      if (field === 'phone') {
        const digits = String(val || '').replace(/\D/g, '');
        if (val && digits.length < 6) next.phone = 'Enter at least 6 digits (10 digits for WhatsApp)';
        else delete next.phone;
      }
      if (field === 'gstin') {
        const clean = String(val || '').trim().toUpperCase();
        if (clean && !GSTIN_RX.test(clean)) next.gstin = 'Format: 27ABCDE1234F1Z5';
        else delete next.gstin;
      }
      return next;
    });
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!otpSentInfo) {
      const res = await onRequestOtp?.(resetIdentifier);
      if (res) setOtpSentInfo(res);
    } else {
      const ok = await onResetPassword?.({ identifier: resetIdentifier, otp: otpInput, new_password: newPassword });
      if (ok) {
        setOtpSentInfo(null);
        setOtpInput('');
        setNewPassword('');
        setAuthMode('login');
      }
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-zinc-900 dark:text-zinc-100 flex flex-col justify-between antialiased">
      {/* Minimal Top Bar */}
      <header className="px-4 sm:px-8 py-4 border-b border-hairline bg-surface/80 backdrop-blur-md">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BrandMark size="sm" />
            <div className="flex items-baseline gap-2">
              <span className="text-sm font-bold tracking-tight">Chhotu</span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 hidden sm:inline">Retail POS &amp; Khata</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg border border-hairline bg-surface">
              <Globe className="w-3.5 h-3.5 text-brand-600 shrink-0" />
              <select
                value={currentLang}
                onChange={(e) => onChangeLang?.(e.target.value)}
                aria-label="Select Language"
                className="text-xs font-medium bg-transparent focus:outline-none cursor-pointer text-zinc-800 dark:text-zinc-100"
              >
                <option value="hi" className="bg-white dark:bg-zinc-900">Hindi (HI)</option>
                <option value="en" className="bg-white dark:bg-zinc-900">English (EN)</option>
                <option value="mr" className="bg-white dark:bg-zinc-900">Marathi (MR)</option>
                <option value="gu" className="bg-white dark:bg-zinc-900">Gujarati (GU)</option>
                <option value="ta" className="bg-white dark:bg-zinc-900">Tamil (TA)</option>
                <option value="Bhojpuri" className="bg-white dark:bg-zinc-900">Bhojpuri (BH)</option>
                <option value="Maithili" className="bg-white dark:bg-zinc-900">Maithili (MA)</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="w-9 h-9 rounded-lg border border-hairline bg-surface flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-elevated transition-colors"
              aria-label="Toggle theme"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Focused Centered Merchant Auth Container */}
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-[410px] space-y-6">
          <div className="text-center space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight">
              {authMode === 'login' ? t.loginHeading : authMode === 'signup' ? t.signupHeading : t.forgotHeading}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {authMode === 'forgot' ? t.forgotSub : t.loginSub}
            </p>
          </div>

          <div className="ui-surface rounded-xl p-6 shadow-sm space-y-4">
            {authMode !== 'forgot' && (
              <div className="grid grid-cols-2 p-1 rounded-lg bg-elevated border border-hairline">
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setAuthError(''); setFieldErrors({}); }}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-all ${
                    authMode === 'login'
                      ? 'bg-surface text-zinc-900 dark:text-zinc-100 shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
                  }`}
                >
                  {t.loginTab}
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('signup'); setAuthError(''); setFieldErrors({}); }}
                  className={`py-1.5 text-xs font-semibold rounded-md transition-all ${
                    authMode === 'signup'
                      ? 'bg-surface text-zinc-900 dark:text-zinc-100 shadow-sm'
                      : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
                  }`}
                >
                  {t.signupTab}
                </button>
              </div>
            )}

            {authError && (
              <div className="bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300 p-3 rounded-lg text-xs font-medium space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{authError}</span>
                </div>
                {authMode === 'login' && /invalid credentials/i.test(authError) && (
                  <p className="text-[11px] pl-6 text-zinc-600 dark:text-zinc-300">
                    New store? Switch to{' '}
                    <button
                      type="button"
                      onClick={() => { setAuthMode('signup'); setAuthError(''); }}
                      className="font-semibold text-brand-700 dark:text-teal-400 hover:underline"
                    >
                      {t.signupTab}
                    </button>
                    {' '}above to create your account.
                  </p>
                )}
              </div>
            )}

            {authMode === 'forgot' ? (
              <form onSubmit={handleOtpSubmit} className="space-y-3">
                <input
                  type="text"
                  autoComplete="username"
                  placeholder={t.identifierPh}
                  value={resetIdentifier}
                  onChange={(e) => setResetIdentifier(e.target.value)}
                  className="ui-input w-full"
                  required
                />
                {otpSentInfo && (
                  <>
                    <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        {otpSentInfo.message}
                        {otpSentInfo.devVerificationCode ? (
                          <> (Code: <strong className="font-mono">{otpSentInfo.devVerificationCode}</strong>)</>
                        ) : null}
                      </span>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="6-digit verification code"
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      className="ui-input w-full"
                      required
                    />
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        minLength={4}
                        placeholder="New password (min 4 chars)"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="ui-input w-full pr-10"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </>
                )}
                <button type="submit" className="w-full h-10 rounded-lg bg-brand-700 hover:bg-brand-800 text-white font-semibold text-xs transition-colors">
                  {otpSentInfo ? 'Verify & Update Password' : 'Send Verification Code'}
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setOtpSentInfo(null); setAuthError(''); }}
                  className="w-full text-xs font-medium text-zinc-500 hover:text-brand-600 py-1"
                >
                  Back to sign in
                </button>
              </form>
            ) : (
              <form onSubmit={authMode === 'login' ? onLogin : onSignup} className="space-y-3">
                {authMode === 'signup' && (
                  <>
                    <input
                      type="text"
                      autoComplete="name"
                      placeholder="Owner Full Name"
                      value={signupInput.name}
                      onChange={(e) => setSignupInput({ ...signupInput, name: e.target.value })}
                      className="ui-input w-full"
                      required
                    />
                    <input
                      type="text"
                      autoComplete="organization"
                      placeholder="Store / Business Name"
                      value={signupInput.shopName}
                      onChange={(e) => setSignupInput({ ...signupInput, shopName: e.target.value })}
                      className="ui-input w-full"
                      required
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <input
                          type="text"
                          placeholder="GSTIN (optional)"
                          value={signupInput.gstin}
                          onChange={(e) => {
                            const v = e.target.value.toUpperCase();
                            setSignupInput({ ...signupInput, gstin: v });
                            validateSignupField('gstin', v);
                          }}
                          className={`ui-input w-full ${fieldErrors.gstin ? 'border-red-500' : ''}`}
                        />
                        {fieldErrors.gstin && <p className="text-[11px] text-red-500 mt-1">{fieldErrors.gstin}</p>}
                      </div>
                      <input
                        type="text"
                        placeholder="UPI ID (optional)"
                        value={signupInput.upiId || ''}
                        onChange={(e) => setSignupInput({ ...signupInput, upiId: e.target.value })}
                        className="ui-input w-full"
                      />
                    </div>
                  </>
                )}

                <div>
                  <input
                    type={authMode === 'login' ? 'text' : 'tel'}
                    inputMode={authMode === 'signup' ? 'tel' : 'text'}
                    autoComplete={authMode === 'login' ? 'username' : 'tel'}
                    placeholder={authMode === 'login' ? t.identifierPh : 'Mobile Number'}
                    value={authMode === 'login' ? loginInput.identifier : signupInput.phone}
                    onChange={(e) => {
                      if (authMode === 'login') {
                        setLoginInput({ ...loginInput, identifier: e.target.value });
                      } else {
                        setSignupInput({ ...signupInput, phone: e.target.value });
                        validateSignupField('phone', e.target.value);
                      }
                    }}
                    className={`ui-input w-full ${authMode === 'signup' && fieldErrors.phone ? 'border-red-500' : ''}`}
                    required
                  />
                  {authMode === 'signup' && fieldErrors.phone && (
                    <p className="text-[11px] text-red-500 mt-1">{fieldErrors.phone}</p>
                  )}
                </div>

                {authMode === 'signup' && (
                  <input
                    type="email"
                    autoComplete="email"
                    placeholder="Business Email"
                    value={signupInput.email}
                    onChange={(e) => setSignupInput({ ...signupInput, email: e.target.value })}
                    className="ui-input w-full"
                    required
                  />
                )}

                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                    minLength={4}
                    placeholder={t.passwordPh}
                    value={authMode === 'login' ? loginInput.password : signupInput.password}
                    onChange={(e) => authMode === 'login'
                      ? setLoginInput({ ...loginInput, password: e.target.value })
                      : setSignupInput({ ...signupInput, password: e.target.value })}
                    className="ui-input w-full pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {authMode === 'login' ? (
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <label className="inline-flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(rememberMe)}
                        onChange={(e) => setRememberMe?.(e.target.checked)}
                        className="rounded border-zinc-300 dark:border-zinc-700 text-brand-700 focus:ring-brand-600"
                      />
                      <span>{t.rememberLabel}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => { setAuthMode('forgot'); setAuthError(''); }}
                      className="text-xs font-medium text-brand-700 dark:text-teal-400 hover:underline shrink-0"
                    >
                      {t.forgotBtn}
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{t.phoneHint}</p>
                )}

                <button
                  type="submit"
                  className="w-full h-10 bg-brand-700 hover:bg-brand-800 text-white rounded-lg font-semibold text-xs transition-colors"
                >
                  {authMode === 'login' ? t.signInBtn : t.createBtn}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-hairline px-6 py-3.5 text-xs text-zinc-500 dark:text-zinc-400">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>Chhotu Retail Platform</span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => setLegalDoc('privacy')} className="hover:text-zinc-800 dark:hover:text-zinc-200">Privacy</button>
            <button type="button" onClick={() => setLegalDoc('terms')} className="hover:text-zinc-800 dark:hover:text-zinc-200">Terms</button>
          </div>
        </div>
      </footer>

      {legalDoc && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLegalDoc(null)}
        >
          <div
            className="w-full max-w-md ui-surface rounded-xl p-5 space-y-3 shadow-xl modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-hairline pb-2.5">
              <h3 className="text-sm font-bold">{legalDoc === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}</h3>
              <button onClick={() => setLegalDoc(null)} className="p-1 text-zinc-400 hover:text-zinc-600"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
              {legalDoc === 'privacy'
                ? 'Store catalogs, GST invoices, and customer Udhaar ledgers are strictly scoped to your Shop ID. Local IndexedDB offline data stays on your counter device until synced securely over HTTPS.'
                : 'Chhotu provides invoicing, inventory tracking, shift reconciliation, and Udhaar bookkeeping tools. Store owners remain responsible for verifying applicable GST/HSN rates and statutory filings.'}
            </p>
            <div className="flex justify-end">
              <button onClick={() => setLegalDoc(null)} className="px-4 py-1.5 rounded-lg bg-brand-700 text-white text-xs font-semibold">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
