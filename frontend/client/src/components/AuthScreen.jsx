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
  onSignup
}) {
  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900';
  const inputCls = isDarkMode
    ? 'w-full border border-slate-700 bg-slate-800 text-slate-100 px-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-white'
    : 'w-full border border-slate-200 bg-white text-slate-900 px-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-black';
  const tabWrap = isDarkMode ? 'bg-slate-800 border-slate-700' : 'bg-slate-50 border-slate-100';
  const activeTabCls = isDarkMode ? 'bg-slate-900 text-white shadow-sm' : 'bg-white text-black shadow-sm';

  return (
    <div className={`min-h-screen ${isDarkMode ? 'bg-slate-950' : 'bg-[#FAFAFA]'} flex flex-col items-center justify-center p-6 font-sans antialiased transition-colors duration-300`}>
      <div className={`w-full max-w-sm ${cardBg} border rounded-2xl p-8 shadow-sm space-y-8`}>
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">Chhotu POS</h1>
          <p className="text-slate-400 text-sm">
            {authMode === 'login' ? 'Sign in to manage your store' : 'Create your store account'}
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

        <form onSubmit={authMode === 'login' ? onLogin : onSignup} className="space-y-4">
          {authMode === 'signup' && (
            <div className="space-y-4">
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
              <input
                type="text"
                placeholder="GSTIN (optional)"
                value={signupInput.gstin}
                onChange={(e) => setSignupInput({ ...signupInput, gstin: e.target.value })}
                className={inputCls}
              />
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
            className={`w-full ${isDarkMode ? 'bg-white text-black' : 'bg-[#111827] text-white'} py-3 rounded-xl font-bold text-sm hover:opacity-90 active:scale-[0.98] transition-all shadow-lg`}
          >
            {authMode === 'login' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setIsDarkMode(!isDarkMode)}
            className="text-slate-400 hover:text-amber-400 transition-colors"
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
