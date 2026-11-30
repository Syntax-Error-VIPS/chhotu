import React from 'react';
import { ShieldAlert, Moon, Sun } from 'lucide-react';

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
  onDemoLogin
}) {
  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900';
  const inputCls = isDarkMode
    ? 'w-full border border-slate-700 bg-slate-800 text-slate-100 px-4 py-2.5 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/50'
    : 'w-full border border-slate-200 bg-white text-slate-900 px-4 py-2.5 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500';
  const tabWrap = isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-100';
  const activeTabCls = isDarkMode ? 'bg-slate-900 text-white shadow-sm' : 'bg-white text-slate-900 shadow-sm';

  return (
    <div className={`min-h-screen ${isDarkMode ? 'bg-slate-950' : 'bg-gradient-to-br from-amber-50/50 via-[#FAFAFA] to-emerald-50/40'} flex flex-col items-center justify-center p-6 antialiased transition-colors duration-300`}>
      <div className={`w-full max-w-sm ${cardBg} border rounded-3xl p-8 shadow-xl shadow-slate-900/5 space-y-7`}>
        <div className="space-y-2 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center text-2xl shadow-md shadow-amber-500/20">
            🛒
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight pt-1">Chhotu</h1>
          <p className="text-slate-400 text-xs font-medium">
            {authMode === 'login' ? 'Kirana Voice AI • Sign in to your store' : 'Create your digital Kirana store'}
          </p>
        </div>

        <div className={`flex p-1 rounded-xl border ${tabWrap}`}>
          <button
            type="button"
            onClick={() => { setAuthMode('login'); setAuthError(''); }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${authMode === 'login' ? activeTabCls : 'text-slate-400'}`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => { setAuthMode('signup'); setAuthError(''); }}
            className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${authMode === 'signup' ? activeTabCls : 'text-slate-400'}`}
          >
            Register
          </button>
        </div>

        {authError && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-500 p-3 rounded-xl text-[11px] font-medium flex items-center gap-2">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            {authError}
          </div>
        )}

        <form onSubmit={authMode === 'login' ? onLogin : onSignup} className="space-y-3.5">
          {authMode === 'signup' && (
            <div className="space-y-3.5">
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
            </div>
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
          <button
            type="submit"
            className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 py-3 rounded-xl font-extrabold text-sm active:scale-[0.98] transition-all shadow-lg shadow-amber-500/20"
          >
            {authMode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
          {authMode === 'login' && onDemoLogin && (
            <button
              type="button"
              onClick={onDemoLogin}
              className={`w-full py-2.5 rounded-xl font-bold text-xs border transition-all ${isDarkMode ? 'border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400' : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-amber-500 hover:bg-amber-50'}`}
            >
              Instant Demo Store (One-Click)
            </button>
          )}
        </form>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="text-slate-400 hover:text-amber-500 transition-colors"
            aria-label="Toggle dark mode"
          >
            {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <p className="text-[10px] text-slate-400 font-medium">Demo: 9876543210 / password123</p>
        </div>
      </div>
    </div>
  );
}
