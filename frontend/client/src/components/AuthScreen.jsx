import React, { useState } from 'react';
import {
  ShieldAlert, Moon, Sun, Mic, Receipt, BookOpen, WifiOff, CheckCircle2, ArrowRight, X
} from 'lucide-react';
import { BrandMark } from './PosVisuals';

export default function AuthScreen({
  isDarkMode,
  setIsDarkMode,
  authMode,
  setAuthMode,
  authError,
  setAuthError,
  loginInput,
  setLoginInput,
  signupInput,
  setSignupInput,
  onLogin,
  onSignup,
  onDemoLogin,
  onRequestOtp,
  onResetPassword
}) {
  const [legalDoc, setLegalDoc] = useState(null); // null | 'privacy' | 'terms'
  const [resetIdentifier, setResetIdentifier] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [otpSentInfo, setOtpSentInfo] = useState(null);

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900';
  const inputCls = isDarkMode
    ? 'w-full border border-slate-700 bg-slate-950 text-slate-100 px-3.5 py-2.5 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500/40 focus:border-teal-500'
    : 'w-full border border-slate-300 bg-white text-slate-900 px-3.5 py-2.5 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-700';
  const tabWrap = isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200';
  const activeTabCls = isDarkMode ? 'bg-slate-800 text-white shadow-sm' : 'bg-white text-slate-900 shadow-sm';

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
    <div className={`min-h-screen ${isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'} flex flex-col justify-between antialiased`}>
      {/* Public Top Navigation */}
      <header className={`border-b px-6 py-4 ${isDarkMode ? 'border-slate-800 bg-slate-950/90' : 'border-slate-200 bg-white/90'} backdrop-blur-md`}>
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <BrandMark />
            <div>
              <span className="text-base font-extrabold tracking-tight block leading-none">Chhotu POS</span>
              <span className="text-xs text-slate-500">Kirana Retail OS</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onDemoLogin}
              className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800"
            >
              Try Demo Store
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsDarkMode(!isDarkMode)}
              className={`p-2 rounded-xl border ${isDarkMode ? 'border-slate-800 text-slate-300' : 'border-slate-200 text-slate-600'}`}
              aria-label="Toggle theme"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Split Hero + Auth Card */}
      <main className="max-w-6xl w-full mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-600/10 text-teal-700 dark:text-teal-400 text-xs font-bold">
            Built for Indian Retail &amp; Kirana Counters
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
            Voice-First Billing, GST Invoices &amp; Khata Ledger in One Counter App.
          </h1>
          <p className="text-sm sm:text-base text-slate-500 max-w-xl leading-relaxed">
            Speak bills in Hindi, Hinglish, Marathi, Gujarati, Tamil, or English. Track stock margins, collect via dynamic UPI QR or split cash + udhaar, and sync automatically offline.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {[
              { icon: Mic, title: 'Multilingual Voice Register', desc: 'Parses quantities, prices, and unavailable items without dummy charges.' },
              { icon: Receipt, title: 'GST Slabs, Split Pay & QR', desc: 'Cash, UPI QR, Udhaar credit, thermal receipts, and WhatsApp share.' },
              { icon: BookOpen, title: 'Customer Khata & Purchases', desc: 'Overdue alerts, CSV catalog import, and wholesaler purchase stock-in.' },
              { icon: WifiOff, title: 'Offline-Ready PWA Sync', desc: 'Keep billing when internet drops; queued writes sync when back online.' }
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className={`p-4 rounded-2xl border space-y-1.5 ${cardBg}`}>
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <Icon className="w-4 h-4 text-teal-600 shrink-0" />
                    <span>{feat.title}</span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className={`w-full max-w-md mx-auto ${cardBg} border rounded-2xl p-6 sm:p-7 shadow-lg shadow-slate-900/5 space-y-5`}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight">
                  {authMode === 'login' ? 'Sign In to Store' : authMode === 'signup' ? 'Create Store Account' : 'Reset Password'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {authMode === 'forgot' ? 'Verify your phone or email with OTP' : 'Manage billing, inventory & khata'}
                </p>
              </div>
              <BrandMark size="sm" />
            </div>

            {authMode !== 'forgot' && (
              <div className={`flex p-1 rounded-xl border ${tabWrap}`}>
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setAuthError(''); }}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${authMode === 'login' ? activeTabCls : 'text-slate-500'}`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('signup'); setAuthError(''); }}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${authMode === 'signup' ? activeTabCls : 'text-slate-500'}`}
                >
                  Register
                </button>
              </div>
            )}

            {authError && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-600 p-3 rounded-xl text-xs font-medium flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            {authMode === 'forgot' ? (
              <form onSubmit={handleOtpSubmit} className="space-y-3.5">
                <input
                  type="text"
                  placeholder="Registered Phone or Email"
                  value={resetIdentifier}
                  onChange={(e) => setResetIdentifier(e.target.value)}
                  className={inputCls}
                  required
                />
                {otpSentInfo && (
                  <>
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Demo OTP: <strong className="font-mono">{otpSentInfo.demoOtp}</strong></span>
                    </div>
                    <input
                      type="text"
                      placeholder="Enter 6-digit OTP"
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      className={inputCls}
                      required
                    />
                    <input
                      type="password"
                      placeholder="New Password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={inputCls}
                      required
                    />
                  </>
                )}
                <button type="submit" className="w-full bg-teal-700 hover:bg-teal-800 text-white py-3 rounded-xl font-bold text-sm">
                  {otpSentInfo ? 'Verify & Update Password' : 'Send Verification OTP'}
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setOtpSentInfo(null); setAuthError(''); }}
                  className="w-full text-xs font-semibold text-slate-500 hover:text-teal-600"
                >
                  Back to Sign In
                </button>
              </form>
            ) : (
              <form onSubmit={authMode === 'login' ? onLogin : onSignup} className="space-y-3">
                {authMode === 'signup' && (
                  <>
                    <input
                      type="text"
                      placeholder="Shopkeeper Name"
                      value={signupInput.name}
                      onChange={(e) => setSignupInput({ ...signupInput, name: e.target.value })}
                      className={inputCls}
                      required
                    />
                    <input
                      type="text"
                      placeholder="Shop Name"
                      value={signupInput.shopName}
                      onChange={(e) => setSignupInput({ ...signupInput, shopName: e.target.value })}
                      className={inputCls}
                      required
                    />
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        placeholder="GSTIN (optional)"
                        value={signupInput.gstin}
                        onChange={(e) => setSignupInput({ ...signupInput, gstin: e.target.value })}
                        className={inputCls}
                      />
                      <input
                        type="text"
                        placeholder="UPI ID (optional)"
                        value={signupInput.upiId || ''}
                        onChange={(e) => setSignupInput({ ...signupInput, upiId: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                  </>
                )}
                <input
                  type="text"
                  placeholder={authMode === 'login' ? 'Phone or Email' : 'Phone Number'}
                  value={authMode === 'login' ? loginInput.identifier : signupInput.phone}
                  onChange={(e) => authMode === 'login'
                    ? setLoginInput({ ...loginInput, identifier: e.target.value })
                    : setSignupInput({ ...signupInput, phone: e.target.value })}
                  className={inputCls}
                  required
                />
                {authMode === 'signup' && (
                  <input
                    type="email"
                    placeholder="Email Address"
                    value={signupInput.email}
                    onChange={(e) => setSignupInput({ ...signupInput, email: e.target.value })}
                    className={inputCls}
                    required
                  />
                )}
                <input
                  type="password"
                  placeholder="Password"
                  value={authMode === 'login' ? loginInput.password : signupInput.password}
                  onChange={(e) => authMode === 'login'
                    ? setLoginInput({ ...loginInput, password: e.target.value })
                    : setSignupInput({ ...signupInput, password: e.target.value })}
                  className={inputCls}
                  required
                />

                {authMode === 'login' && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => { setAuthMode('forgot'); setAuthError(''); }}
                      className="text-xs font-semibold text-teal-600 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full bg-teal-700 hover:bg-teal-800 text-white py-3 rounded-xl font-bold text-sm transition-all"
                >
                  {authMode === 'login' ? 'Sign In' : 'Create Account'}
                </button>

                {authMode === 'login' && onDemoLogin && (
                  <button
                    type="button"
                    onClick={onDemoLogin}
                    className={`w-full py-2.5 rounded-xl font-semibold text-xs border transition-all ${isDarkMode ? 'border-slate-700 bg-slate-950 text-slate-200 hover:border-teal-500' : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-teal-600'}`}
                  >
                    Open Demo Store (9876543210)
                  </button>
                )}
              </form>
            )}
          </div>
        </div>
      </main>

      <footer className={`border-t px-6 py-4 text-xs text-slate-500 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>Chhotu POS • Built for Neighbourhood Retailers</span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => setLegalDoc('privacy')} className="hover:underline">Privacy Policy</button>
            <button type="button" onClick={() => setLegalDoc('terms')} className="hover:underline">Terms of Service</button>
          </div>
        </div>
      </footer>

      {legalDoc && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className={`w-full max-w-lg rounded-2xl border p-6 space-y-4 ${cardBg}`}>
            <div className="flex items-center justify-between border-b border-slate-500/15 pb-3">
              <h3 className="text-base font-bold">{legalDoc === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}</h3>
              <button onClick={() => setLegalDoc(null)} className="p-1 text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              {legalDoc === 'privacy'
                ? 'Store catalogs, GST invoices, and customer Udhaar ledgers are strictly scoped to your authenticated Shop ID. Local browser offline storage stays on your device until synced over HTTPS.'
                : 'Chhotu POS assists merchants with voice billing, inventory management, and Udhaar bookkeeping. Shopkeepers remain responsible for verifying tax slabs (GST/HSN), final invoice amounts, and statutory filings.'}
            </p>
            <div className="flex justify-end">
              <button onClick={() => setLegalDoc(null)} className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
