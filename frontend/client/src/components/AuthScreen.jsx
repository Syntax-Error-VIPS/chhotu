import React, { useState } from 'react';
import {
  ShieldAlert, Moon, Sun, CheckCircle2, X, Eye, EyeOff, Globe, Mic, QrCode, Check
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
  // Default login screen to crisp dark split theme matching Instagram Web visual layout
  const [darkAuth, setDarkAuth] = useState(() => (typeof window !== 'undefined' && window.localStorage.getItem('chhotu_pos_dark') !== null ? Boolean(isDarkMode) : true));
  const [legalDoc, setLegalDoc] = useState(null); // null | 'about' | 'privacy' | 'terms' | 'help'
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpSentInfo, setOtpSentInfo] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const langPack = TRANSLATIONS[currentLang] || TRANSLATIONS.en;
  const t = { ...(TRANSLATIONS.en.auth || {}), ...(langPack.auth || {}) };

  const toggleAuthTheme = () => {
    const next = !darkAuth;
    setDarkAuth(next);
    setIsDarkMode?.(next);
  };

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

  const leftBg = darkAuth ? 'bg-[#0c1014] text-white' : 'bg-[#f7f8fa] text-zinc-900';
  const rightBg = darkAuth ? 'bg-[#152127] text-white lg:border-l lg:border-white/[0.08]' : 'bg-white text-zinc-900 lg:border-l lg:border-zinc-200';
  const footerBg = darkAuth ? 'bg-[#0c1014] border-t border-white/[0.08] text-zinc-400' : 'bg-[#f7f8fa] border-t border-zinc-200 text-zinc-500';
  const inputCls = darkAuth
    ? 'w-full h-12 px-4 rounded-xl text-sm bg-white/[0.03] border border-white/15 text-white placeholder:text-zinc-400 focus:outline-none focus:border-teal-400 transition-colors'
    : 'w-full h-12 px-4 rounded-xl text-sm bg-zinc-50 border border-zinc-300 text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-brand-700 transition-colors';

  return (
    <div className={`min-h-screen flex flex-col antialiased ${darkAuth ? 'bg-[#0c1014]' : 'bg-[#f7f8fa]'}`}>
      {/* Full-Height 50/50 Split Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* Left Editorial Brand & Fanned Collage Pane */}
        <section className={`hidden md:flex lg:w-[54%] px-8 lg:px-14 pt-6 pb-10 flex-col justify-between relative overflow-hidden ${leftBg}`}>
          {/* Top-Left Brand Corner Icon */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#FF7A00] via-[#F43F5E] to-[#0D9488] p-[2px] shadow-md">
                <div className={`w-full h-full rounded-[10px] flex items-center justify-center ${darkAuth ? 'bg-[#0c1014]' : 'bg-white'}`}>
                  <BrandMark size="sm" />
                </div>
              </div>
              <span className="text-sm font-bold tracking-tight">Chhotu</span>
            </div>
          </div>

          {/* Center Hero Headline + 3-Card Story Collage */}
          <div className="my-auto py-8 flex flex-col items-center text-center max-w-xl mx-auto">
            <h1 className="text-3xl xl:text-[38px] font-bold tracking-tight leading-[1.18]">
              <span className="block">{t.heroLine1 || 'Run every retail counter moment'}</span>
              <span className="block bg-gradient-to-r from-[#FF7A00] via-[#F43F5E] to-[#14B8A6] bg-clip-text text-transparent">
                {t.heroAccent || 'with voice & QR.'}
              </span>
            </h1>

            {/* Fanned 3-Card POS Collage (matching Instagram showcase layout) */}
            <div className="mt-10 relative w-[340px] sm:w-[400px] h-[270px] sm:h-[300px] flex items-center justify-center select-none">
              {/* Left Tilted Card — Live Voice Billing Card */}
              <div
                className={`absolute left-2 sm:left-3 top-6 -rotate-[7deg] w-36 sm:w-44 h-52 sm:h-60 rounded-2xl border p-3.5 flex flex-col justify-between shadow-2xl ${
                  darkAuth ? 'bg-[#17212b] border-white/15' : 'bg-white border-zinc-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-700/20 text-teal-400 text-[10px] font-bold">
                    <Mic className="w-2.5 h-2.5" /> Voice POS
                  </span>
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                </div>
                <div className="space-y-2 text-left">
                  <p className="text-[11px] font-semibold leading-snug">&ldquo;Priya ke liye 2 kg Sugar &amp; 1L Oil&rdquo;</p>
                  <div className={`p-2 rounded-lg text-[10px] numeral space-y-1 ${darkAuth ? 'bg-white/5' : 'bg-zinc-100'}`}>
                    <div className="flex justify-between"><span>Sugar 2 kg</span><span className="font-bold">₹100</span></div>
                    <div className="flex justify-between"><span>Oil 1 ltr</span><span className="font-bold">₹140</span></div>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-current/10 text-[11px] font-bold numeral">
                  <span>Bill Ready</span>
                  <span className="text-emerald-400">₹240</span>
                </div>
              </div>

              {/* Right Tilted Card — UPI QR & Khata Card */}
              <div
                className={`absolute right-2 sm:right-3 top-6 rotate-[7deg] w-36 sm:w-44 h-52 sm:h-60 rounded-2xl border p-3.5 flex flex-col justify-between shadow-2xl ${
                  darkAuth ? 'bg-[#17212b] border-white/15' : 'bg-white border-zinc-200'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">UPI QR</span>
                  <QrCode className="w-3.5 h-3.5 text-sky-400" />
                </div>
                <div className="my-auto flex flex-col items-center gap-2">
                  <div className="w-20 h-20 rounded-xl bg-white p-1.5 border border-black/10 flex items-center justify-center overflow-hidden shadow">
                    <img src="/ramesh-upi-qr.jpg" alt="Merchant UPI QR" className="w-full h-full object-contain" />
                  </div>
                  <p className="text-[10px] text-zinc-400 font-mono">rameshkirana@upi</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-current/10 text-[11px] font-bold numeral">
                  <span>Instant Pay</span>
                  <span className="text-emerald-400">0% Fee</span>
                </div>
              </div>

              {/* Overlapping Green Check Pill on Right Edge (echoing Instagram star pill) */}
              <div className="absolute right-0 sm:-right-1 top-14 z-30 rotate-12 px-2.5 py-1.5 rounded-full bg-emerald-500 text-white shadow-xl flex items-center gap-1 text-[11px] font-bold border-2 border-[#0c1014]">
                <Check className="w-3.5 h-3.5 stroke-[3]" /> GST Ready
              </div>

              {/* Overlapping Coral Pill on Bottom-Left Edge (echoing Instagram heart) */}
              <div className="absolute left-0 sm:left-2 bottom-10 z-30 -rotate-12 w-10 h-10 rounded-full bg-gradient-to-tr from-[#F43F5E] to-[#FF7A00] text-white shadow-xl flex items-center justify-center text-sm font-extrabold border-2 border-[#0c1014]">
                ₹
              </div>

              {/* Center Foreground Card — Authentic Store Counter Photo */}
              <div
                className={`relative z-20 w-44 sm:w-52 h-64 sm:h-[296px] rounded-[24px] overflow-hidden border shadow-[0_26px_60px_rgba(0,0,0,0.65)] ${
                  darkAuth ? 'border-white/20 bg-zinc-900' : 'border-black/10 bg-white'
                }`}
              >
                <img
                  src="/kirana-hero.jpg"
                  alt="Indian retail storekeeper using POS counter"
                  className="w-full h-full object-cover object-top"
                />
                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[10px] font-semibold text-white flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> Counter #01 Live
                </div>
                <div className="absolute inset-x-3 bottom-3 flex items-center gap-2">
                  <div className="flex-1 h-8 rounded-full bg-white/15 backdrop-blur-md border border-white/20 px-3 flex items-center justify-between text-[11px] text-white font-medium numeral">
                    <span>Today</span>
                    <span className="font-bold text-emerald-300">₹18,450</span>
                  </div>
                  <div className="w-8 h-8 rounded-full bg-brand-700 text-white flex items-center justify-center shrink-0 shadow">
                    <Check className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="text-center text-[11px] opacity-50">
            Voice Billing • GST Invoices • Supplier Khata • Offline Sync
          </div>
        </section>

        {/* Right Clean Authentication Form Pane */}
        <section className={`flex-1 lg:w-[46%] flex flex-col justify-center px-6 sm:px-12 py-10 ${rightBg}`}>
          {/* Mobile Compact Logo */}
          <div className="md:hidden flex items-center justify-center gap-2.5 mb-8">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-[#FF7A00] via-[#F43F5E] to-[#0D9488] p-[2px]">
              <div className={`w-full h-full rounded-[10px] flex items-center justify-center ${darkAuth ? 'bg-[#152127]' : 'bg-white'}`}>
                <BrandMark size="sm" />
              </div>
            </div>
            <span className="text-base font-bold">Chhotu POS</span>
          </div>

          <div className="w-full max-w-[380px] mx-auto space-y-5">
            <div className="space-y-1">
              <h2 className="text-[16px] font-bold tracking-tight">
                {authMode === 'login' ? t.loginHeading : authMode === 'signup' ? t.signupHeading : t.forgotHeading}
              </h2>
              {authMode !== 'login' && (
                <p className={`text-xs ${darkAuth ? 'text-zinc-400' : 'text-zinc-500'}`}>
                  {authMode === 'forgot' ? t.forgotSub : t.loginSub}
                </p>
              )}
            </div>

            {authError && (
              <div className="bg-red-500/12 border border-red-500/30 text-red-400 px-3.5 py-2.5 rounded-xl text-xs font-medium space-y-1">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>{authError}</span>
                </div>
                {authMode === 'login' && /invalid credentials/i.test(authError) && (
                  <p className={`text-[11px] pl-6 ${darkAuth ? 'text-zinc-300' : 'text-zinc-600'}`}>
                    New store? Switch to{' '}
                    <button
                      type="button"
                      onClick={() => { setAuthMode('signup'); setAuthError(''); }}
                      className="font-semibold text-teal-400 hover:underline"
                    >
                      {t.signupTab}
                    </button>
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
                  className={inputCls}
                  required
                />
                {otpSentInfo && (
                  <>
                    <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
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
                      className={inputCls}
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
                        className={`${inputCls} pr-11`}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
                        aria-label="Toggle password visibility"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </>
                )}
                <button type="submit" className="w-full h-11 rounded-full bg-brand-700 hover:bg-brand-600 text-white font-semibold text-sm transition-colors">
                  {otpSentInfo ? 'Verify & Update Password' : 'Send Verification Code'}
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setOtpSentInfo(null); setAuthError(''); }}
                  className="w-full py-2 text-xs font-medium text-zinc-400 hover:text-teal-400"
                >
                  Back to log in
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
                      className={inputCls}
                      required
                    />
                    <input
                      type="text"
                      autoComplete="organization"
                      placeholder="Store / Business Name"
                      value={signupInput.shopName}
                      onChange={(e) => setSignupInput({ ...signupInput, shopName: e.target.value })}
                      className={inputCls}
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
                          className={`${inputCls} !h-11 ${fieldErrors.gstin ? '!border-red-500' : ''}`}
                        />
                        {fieldErrors.gstin && <p className="text-[11px] text-red-400 mt-1">{fieldErrors.gstin}</p>}
                      </div>
                      <input
                        type="text"
                        placeholder="UPI ID (optional)"
                        value={signupInput.upiId || ''}
                        onChange={(e) => setSignupInput({ ...signupInput, upiId: e.target.value })}
                        className={`${inputCls} !h-11`}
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
                    className={`${inputCls} ${authMode === 'signup' && fieldErrors.phone ? '!border-red-500' : ''}`}
                    required
                  />
                  {authMode === 'signup' && fieldErrors.phone && (
                    <p className="text-[11px] text-red-400 mt-1">{fieldErrors.phone}</p>
                  )}
                </div>

                {authMode === 'signup' && (
                  <input
                    type="email"
                    autoComplete="email"
                    placeholder="Business Email"
                    value={signupInput.email}
                    onChange={(e) => setSignupInput({ ...signupInput, email: e.target.value })}
                    className={inputCls}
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
                    className={`${inputCls} pr-11`}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                <button
                  type="submit"
                  className="w-full h-11 rounded-full bg-brand-700 hover:bg-brand-600 text-white font-semibold text-sm transition-colors shadow-sm"
                >
                  {authMode === 'login' ? t.signInBtn : t.createBtn}
                </button>

                {authMode === 'login' ? (
                  <div className="pt-1 flex flex-col items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => { setAuthMode('forgot'); setAuthError(''); }}
                      className={`text-xs font-medium hover:underline ${darkAuth ? 'text-zinc-200' : 'text-zinc-700'}`}
                    >
                      {t.forgotBtn}
                    </button>
                    <label className="inline-flex items-center gap-2 text-[11px] text-zinc-400 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(rememberMe)}
                        onChange={(e) => setRememberMe?.(e.target.checked)}
                        className="rounded border-white/20 bg-transparent text-brand-700 focus:ring-brand-600"
                      />
                      <span>{t.rememberLabel}</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setLoginInput?.({ identifier: '9876543210', password: 'password123' });
                        setAuthError?.('');
                      }}
                      title="Fill demo credentials"
                      className={`text-[10px] tracking-tight leading-none opacity-65 hover:opacity-100 transition-opacity ${
                        darkAuth ? 'text-zinc-500 hover:text-zinc-300' : 'text-zinc-400 hover:text-zinc-600'
                      }`}
                    >
                      Demo: <span className="numeral">9876543210</span> · password123
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-zinc-400 text-center">{t.phoneHint}</p>
                )}
              </form>
            )}

            {/* Lower Outlined Action + Attribution Mark */}
            <div className="pt-4 space-y-5">
              {authMode === 'login' ? (
                <button
                  type="button"
                  onClick={() => { setAuthMode('signup'); setAuthError(''); setFieldErrors({}); }}
                  className={`w-full h-11 rounded-full border text-sm font-medium transition-colors ${
                    darkAuth
                      ? 'border-[#38a397]/60 text-[#4fd1c5] hover:bg-white/[0.04]'
                      : 'border-brand-700 text-brand-700 hover:bg-brand-700/5'
                  }`}
                >
                  {t.signupTab}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setAuthError(''); setFieldErrors({}); }}
                  className={`w-full h-11 rounded-full border text-sm font-medium transition-colors ${
                    darkAuth
                      ? 'border-white/20 text-zinc-200 hover:bg-white/[0.04]'
                      : 'border-zinc-300 text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  Already have an account? {t.signInBtn}
                </button>
              )}

              <div className="flex items-center justify-center gap-2 text-xs font-semibold text-zinc-400">
                <BrandMark size="sm" />
                <span>Chhotu Retail</span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Compact Link & Locale Footer */}
      <footer className={`px-4 py-4 text-[11px] ${footerBg}`}>
        <div className="max-w-5xl mx-auto flex flex-col items-center gap-2.5">
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5">
            <button type="button" onClick={() => setLegalDoc('about')} className="hover:underline">About</button>
            <button type="button" onClick={() => setLegalDoc('help')} className="hover:underline">Help</button>
            <button type="button" onClick={() => setLegalDoc('privacy')} className="hover:underline">Privacy</button>
            <button type="button" onClick={() => setLegalDoc('terms')} className="hover:underline">Terms</button>
            <a href="/shop/shop_01" className="hover:underline">Storefront</a>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <label className="inline-flex items-center gap-1 cursor-pointer">
              <Globe className="w-3 h-3" />
              <select
                value={currentLang}
                onChange={(e) => onChangeLang?.(e.target.value)}
                aria-label="Select Language"
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="hi" className="bg-[#152127] text-white">Hindi</option>
                <option value="en" className="bg-[#152127] text-white">English</option>
                <option value="mr" className="bg-[#152127] text-white">Marathi</option>
                <option value="gu" className="bg-[#152127] text-white">Gujarati</option>
                <option value="ta" className="bg-[#152127] text-white">Tamil</option>
                <option value="Bhojpuri" className="bg-[#152127] text-white">Bhojpuri</option>
                <option value="Maithili" className="bg-[#152127] text-white">Maithili</option>
              </select>
            </label>
            <button
              type="button"
              onClick={toggleAuthTheme}
              className="inline-flex items-center gap-1 hover:underline"
              aria-label="Toggle login theme"
            >
              {darkAuth ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
              <span>{darkAuth ? 'Light mode' : 'Dark mode'}</span>
            </button>
            <span>© 2026 Chhotu POS</span>
          </div>
        </div>
      </footer>

      {legalDoc && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setLegalDoc(null)}
        >
          <div
            className={`w-full max-w-md rounded-2xl border p-5 space-y-3 shadow-2xl modal-enter ${
              darkAuth ? 'bg-[#152127] border-white/15 text-white' : 'bg-white border-zinc-200 text-zinc-900'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-current/10 pb-2.5">
              <h3 className="text-sm font-bold capitalize">
                {legalDoc === 'privacy' ? 'Privacy Policy' : legalDoc === 'terms' ? 'Terms of Service' : legalDoc === 'about' ? 'About Chhotu POS' : 'Merchant Help'}
              </h3>
              <button onClick={() => setLegalDoc(null)} className="p-1 text-zinc-400 hover:text-zinc-200"><X className="w-4 h-4" /></button>
            </div>
            <p className={`text-xs leading-relaxed ${darkAuth ? 'text-zinc-300' : 'text-zinc-600'}`}>
              {legalDoc === 'privacy'
                ? 'Store catalogs, GST invoices, and customer Udhaar ledgers are strictly isolated by Shop ID. Local IndexedDB offline data stays on your device until synced securely over HTTPS.'
                : legalDoc === 'about'
                  ? 'Chhotu POS is built for Indian retail & kirana stores: voice-assisted Hindi/Hinglish billing, GST/HSN invoicing, UPI QR collection, supplier payables, and offline-first sync.'
                  : legalDoc === 'help'
                    ? 'Need assistance? Use Forgot Password to reset via registered mobile/email OTP, or visit your online Storefront link to test public ordering.'
                    : 'Chhotu provides invoicing, inventory tracking, shift reconciliation, and Udhaar bookkeeping tools. Store owners remain responsible for verifying applicable GST/HSN rates and statutory filings.'}
            </p>
            <div className="flex justify-end">
              <button onClick={() => setLegalDoc(null)} className="px-4 py-1.5 rounded-full bg-brand-700 text-white text-xs font-semibold">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
