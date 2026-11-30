import React, { useState, useEffect } from 'react';
import {
  Mic, MicOff, Home, ShoppingCart, Package, BookOpen, MessageSquare,
  Sparkles, RefreshCw, Play, Check, X, Volume2, Share2, Printer,
  AlertTriangle, Plus, Edit3, RotateCcw, ShieldAlert, DollarSign,
  TrendingUp, CheckCircle2, Globe, Languages, Loader2, Moon, Sun, LogOut, ChevronRight, User, Search, Settings
} from 'lucide-react';

const TRANSLATIONS = {
  hi: {
    title: "छोटू POS",
    subtitle: "किराना वॉयस AI • दुकान #01",
    speakTitle: "बोलो, छोटू काम करेगा!",
    speakDesc: '"20 की चीनी और 40 का नमक"',
    todaySales: "आज की बिक्री",
    totalUdhaar: "कुल बकाया",
    lowStock: "कम स्टॉक चेतावनी",
    homeTab: "होम",
    billingTab: "बिलिंग",
    stockTab: "स्टॉक",
    udhaarTab: "उधार",
    ordersTab: "ऑर्डर",
    suggestTab: "सुझाव",
    runDemo: "रन डेमो",
    confirmTitle: "मैंने ये समझा (पुष्टि)",
    haanBtn: "हाँ (पक्की करें)",
    nahiBtn: "नहीं (बदलाव)",
    undoBtn: "पूर्ववत करें",
    manualBtn: "मैनुअल एंट्री"
  },
  en: {
    title: "Chhotu POS",
    subtitle: "Kirana Voice AI • Shop #01",
    speakTitle: "Speak, Chhotu will execute!",
    speakDesc: '"20 ki chini aur 40 ka namak"',
    todaySales: "Today's Sales",
    totalUdhaar: "Total Udhaar",
    lowStock: "Low Stock Alerts",
    homeTab: "Home",
    billingTab: "Billing",
    stockTab: "Stock",
    udhaarTab: "Udhaar",
    ordersTab: "Orders",
    suggestTab: "Suggest",
    runDemo: "Run Demo",
    confirmTitle: "Maine ye samjha (Confirmation)",
    haanBtn: "Haan (Confirm)",
    nahiBtn: "Nahi (Change)",
    undoBtn: "Undo Action",
    manualBtn: "Manual Entry"
  }
};

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [authMode, setAuthMode] = useState('login');
  const [registeredUsers, setRegisteredUsers] = useState([
    {
      name: "Ramesh Kumar",
      shopName: "Ramesh Kirana Store",
      email: "ramesh@kirana.com",
      phone: "9876543210",
      password: "password123",
      gstin: "07AAAAA0000A1Z5"
    }
  ]);
  const [loginInput, setLoginInput] = useState({ identifier: '', password: '' });
  const [signupInput, setSignupInput] = useState({ name: '', shopName: '', email: '', phone: '', password: '', gstin: '' });
  const [authError, setAuthError] = useState('');
  const [currentUser, setCurrentUser] = useState(null);
  const [activeTab, setActiveTab] = useState('home');
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [currentLang, setCurrentLang] = useState('hi');
  const [uiLabels, setUiLabels] = useState(TRANSLATIONS['hi']);

  // Data state
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [bills, setBills] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Voice State
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [aiProcessing, setAiProcessing] = useState(false);
  const [confirmationPending, setConfirmationPending] = useState(null);
  const [lastAction, setLastAction] = useState(null);
  const [manualInputOpen, setManualInputOpen] = useState(false);
  const [manualText, setManualText] = useState('');

  useEffect(() => { fetchAllData(); }, []);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      const [pRes, cRes, lRes, bRes, oRes] = await Promise.all([
        fetch('/api/products').then(r => r.json()).catch(() => []),
        fetch('/api/customers').then(r => r.json()).catch(() => []),
        fetch('/api/ledger').then(r => r.json()).catch(() => []),
        fetch('/api/bills').then(r => r.json()).catch(() => []),
        fetch('/api/orders').then(r => r.json()).catch(() => [])
      ]);
      setProducts(pRes.length > 0 ? pRes : getMockProducts());
      setCustomers(cRes.length > 0 ? cRes : getMockCustomers());
      setLedger(lRes.length > 0 ? lRes : []);
      setBills(bRes.length > 0 ? bRes : []);
      setOrders(oRes.length > 0 ? oRes : getMockOrders());
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const getMockProducts = () => [
    { id: 1, name: 'Kurkure', hindi_name: 'कुरकुरे', price: 20, unit: 'packet', stock: 11 },
    { id: 2, name: 'Sugar', hindi_name: 'चीनी', price: 50, unit: 'kg', stock: 25 },
    { id: 3, name: 'Atta', hindi_name: 'आटा', price: 48, unit: 'kg', stock: 40 }
  ];
  const getMockCustomers = () => [{ id: 1, name: 'Ramesh', phone: '9876543210', balance: 350 }];
  const getMockOrders = () => [{ id: 1, customer_name: 'Ramesh', items: "[]", total: 380, status: 'Pending' }];

  const speak = (text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = currentLang === 'en' ? 'en-IN' : 'hi-IN';
      window.speechSynthesis.speak(utterance);
    }
  };

  const startListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setManualInputOpen(true); return; }
    const recognition = new SpeechRecognition();
    recognition.lang = currentLang === 'en' ? 'en-IN' : 'hi-IN';
    recognition.interimResults = true;
    recognition.onstart = () => { setIsListening(true); setTranscript(''); setInterimTranscript(''); };
    recognition.onresult = (event) => {
      let interim = ''; let final = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) final += event.results[i][0].transcript;
        else interim += event.results[i][0].transcript;
      }
      if (final) { setTranscript(final); processVoiceInput(final); }
      setInterimTranscript(interim);
    };
    recognition.onerror = () => { setIsListening(false); setManualInputOpen(true); };
    recognition.onend = () => setIsListening(false);
    recognition.start();
  };

  const processVoiceInput = async (rawText) => {
    setAiProcessing(true);
    try {
      const res = await fetch('/api/ai/parse-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText, catalog: products })
      });
      const aiResult = await res.json();
      setConfirmationPending({ ...aiResult, rawText });
      speak(aiResult.speakResponse || "Bana doon?");
    } catch (e) { setErrorMsg("AI parsing failed."); } finally { setAiProcessing(false); }
  };

  const handleConfirmHaan = async () => {
    if (!confirmationPending) return;
    const { intent, items, total, customerName } = confirmationPending;
    try {
      if (intent === 'billing') {
        await fetch('/api/bills', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer_name: customerName, items, total }) });
        setSuccessMsg(`Bill of ₹${total} generated.`);
      }
      fetchAllData();
    } catch (e) { setErrorMsg("Error."); }
    setConfirmationPending(null);
  };

  const handleLogin = (e) => {
    e.preventDefault();
    const found = registeredUsers.find(u => (u.phone === loginInput.identifier || u.email === loginInput.identifier) && u.password === loginInput.password);
    if (found) { setCurrentUser(found); setIsLoggedIn(true); } else { setAuthError('Invalid credentials.'); }
  };

  // UI STYLES - WISPR FLOW INSPIRED
  const theme = {
    canvas: "bg-[#FAFAFA]",
    container: "bg-[#FFFFFF] border-[#E5E7EB]",
    subtle: "bg-[#F8FAFC]",
    textPrimary: "text-[#111827]",
    textSecondary: "text-[#6B7280]",
    accent: "bg-[#111827] text-white",
    radius: "rounded-xl"
  };

  if (!isLoggedIn) {
    return (
      <div className={`min-h-screen ${theme.canvas} flex flex-col items-center justify-center p-6 font-sans antialiased`}>
        <div className={`w-full max-w-sm ${theme.container} border rounded-2xl p-8 shadow-sm space-y-8`}>
          <div className="space-y-2 text-center">
            <h1 className={`${theme.textPrimary} text-2xl font-semibold tracking-tight`}>Chhotu POS</h1>
            <p className={`${theme.textSecondary} text-sm`}>Sign in to manage your store</p>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Phone or Email</label>
              <input type="text" value={loginInput.identifier} onChange={(e)=>setLoginInput({...loginInput, identifier: e.target.value})} className={`w-full border ${theme.container} px-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-black`} required />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">Password</label>
              <input type="password" value={loginInput.password} onChange={(e)=>setLoginInput({...loginInput, password: e.target.value})} className={`w-full border ${theme.container} px-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-black`} required />
            </div>
            <button type="submit" className={`w-full ${theme.accent} py-2.5 rounded-lg font-medium text-sm hover:opacity-90 transition-opacity`}>Sign In</button>
          </form>
          <p className="text-[10px] text-center text-slate-400">Demo: 9876543210 / password123</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${theme.canvas} ${theme.textPrimary} font-sans flex flex-col items-center`}>
      <div className="w-full max-w-md min-h-screen bg-white shadow-[0_0_50px_rgba(0,0,0,0.02)] flex flex-col relative pb-20">

        {/* CLEAN HEADER */}
        <header className="px-6 py-6 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white/80 backdrop-blur-md z-30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center border border-slate-100">
              <User className="w-5 h-5 text-slate-400" />
            </div>
            <div>
              <h2 className="font-semibold text-sm leading-none">{currentUser?.shopName}</h2>
              <p className="text-[11px] text-slate-400 mt-1">{currentUser?.name}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={()=>fetchAllData()} className="p-2 rounded-full hover:bg-slate-50 text-slate-400"><RefreshCw className="w-4 h-4" /></button>
            <button onClick={()=>setIsLoggedIn(false)} className="p-2 rounded-full hover:bg-red-50 text-red-400"><LogOut className="w-4 h-4" /></button>
          </div>
        </header>

        <main className="flex-1 p-6 space-y-8 overflow-y-auto">

          {activeTab === 'home' && (
            <div className="space-y-8">
              {/* METRICS */}
              <div className="grid grid-cols-2 gap-4">
                <div className={`p-5 border border-slate-100 rounded-2xl ${theme.subtle}`}>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Today</span>
                  <p className="text-xl font-semibold mt-1">₹{bills.reduce((s,b)=>s+b.total, 0)}</p>
                </div>
                <div className={`p-5 border border-slate-100 rounded-2xl ${theme.subtle}`}>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Udhaar</span>
                  <p className="text-xl font-semibold mt-1 text-red-500">₹{customers.reduce((s,c)=>s+c.balance, 0)}</p>
                </div>
              </div>

              {/* MIC SECTION */}
              <div className="py-12 flex flex-col items-center space-y-6">
                <button
                  onClick={startListening}
                  className={`w-24 h-24 rounded-full flex items-center justify-center transition-all duration-500 ${isListening ? 'bg-black scale-110 shadow-2xl' : 'bg-slate-50 border border-slate-100 shadow-sm'}`}
                >
                  {isListening ? <MicOff className="w-8 h-8 text-white animate-pulse" /> : <Mic className="w-8 h-8 text-slate-400" />}
                </button>
                <div className="text-center space-y-2">
                  <h3 className="font-medium">{uiLabels.speakTitle}</h3>
                  <p className="text-xs text-slate-400 italic">"{uiLabels.speakDesc}"</p>
                </div>
                {(transcript || interimTranscript) && (
                  <div className={`px-6 py-4 rounded-2xl text-sm ${theme.subtle} border border-slate-100 max-w-[80%] text-center leading-relaxed`}>
                    {interimTranscript || transcript}
                  </div>
                )}
              </div>

              {/* CONFIRMATION */}
              {confirmationPending && (
                <div className="p-6 border border-slate-100 rounded-[24px] shadow-sm space-y-4 animate-in fade-in zoom-in duration-300">
                   <div className="flex items-center justify-between">
                     <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Confirm Bill</span>
                     <Sparkles className="w-4 h-4 text-amber-400" />
                   </div>
                   <div className="space-y-2">
                     {confirmationPending.items?.map((it, i) => (
                       <div key={i} className="flex justify-between text-sm">
                         <span className={theme.textSecondary}>{it.name} x{it.qty}</span>
                         <span className="font-medium">₹{it.price}</span>
                       </div>
                     ))}
                   </div>
                   <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
                     <span className="font-semibold text-lg">₹{confirmationPending.totalAmount}</span>
                     <div className="flex gap-2">
                       <button onClick={handleConfirmHaan} className="px-4 py-2 bg-black text-white rounded-lg text-xs font-medium">Create Bill</button>
                       <button onClick={()=>setConfirmationPending(null)} className="px-4 py-2 border border-slate-100 rounded-lg text-xs font-medium text-slate-400">Cancel</button>
                     </div>
                   </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'billing' && (
            <div className="space-y-4">
              <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-widest">Inventory</h2>
              <div className="grid grid-cols-1 gap-2">
                {products.map(p => (
                  <button key={p.id} onClick={() => processVoiceInput(`1 ${p.name}`)} className="flex items-center justify-between p-4 border border-slate-50 rounded-xl hover:bg-slate-50 transition-colors">
                    <div className="text-left">
                      <p className="text-sm font-medium">{p.name}</p>
                      <p className="text-[11px] text-slate-400">₹{p.price}/{p.unit} • {p.stock} left</p>
                    </div>
                    <Plus className="w-4 h-4 text-slate-300" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'stock' && (
            <div className="space-y-6">
               <div className="flex justify-between items-center">
                 <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-widest">Stock</h2>
                 <button className="text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-black">Download PDF</button>
               </div>
               <div className="space-y-2">
                 {products.map(p => (
                   <div key={p.id} className="p-4 border border-slate-50 rounded-xl flex items-center justify-between">
                     <div className="flex items-center gap-3">
                       <div className="w-8 h-8 rounded-lg bg-slate-50 flex items-center justify-center text-xs">📦</div>
                       <div>
                         <p className="text-sm font-medium">{p.name}</p>
                         <p className="text-[10px] text-slate-400">₹{p.price}/{p.unit}</p>
                       </div>
                     </div>
                     <span className={`text-xs font-semibold ${p.stock < 10 ? 'text-red-500' : 'text-emerald-500'}`}>{p.stock} {p.unit}</span>
                   </div>
                 ))}
               </div>
            </div>
          )}

          {activeTab === 'udhaar' && (
            <div className="space-y-6">
              <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-widest">Ledger</h2>
              <div className="space-y-2">
                {customers.map(c => (
                  <div key={c.id} className="p-4 border border-slate-50 rounded-xl flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">{c.name}</p>
                      <p className="text-[10px] text-slate-400">{c.phone}</p>
                    </div>
                    <p className="text-sm font-semibold text-red-500">₹{c.balance}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>

        {/* MINIMAL NAV */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white/80 backdrop-blur-lg border-t border-slate-100 px-8 py-4 flex justify-between items-center z-40">
          <button onClick={()=>setActiveTab('home')} className={`p-2 transition-all ${activeTab === 'home' ? 'text-black' : 'text-slate-300'}`}><Home className="w-5 h-5" /></button>
          <button onClick={()=>setActiveTab('billing')} className={`p-2 transition-all ${activeTab === 'billing' ? 'text-black' : 'text-slate-300'}`}><ShoppingCart className="w-5 h-5" /></button>
          <button onClick={()=>setActiveTab('stock')} className={`p-2 transition-all ${activeTab === 'stock' ? 'text-black' : 'text-slate-300'}`}><Package className="w-5 h-5" /></button>
          <button onClick={()=>setActiveTab('udhaar')} className={`p-2 transition-all ${activeTab === 'udhaar' ? 'text-black' : 'text-slate-300'}`}><BookOpen className="w-5 h-5" /></button>
        </nav>

      </div>
    </div>
  );
}
