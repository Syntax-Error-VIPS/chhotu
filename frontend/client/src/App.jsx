import React, { useState, useEffect } from 'react';
import {
  Mic, MicOff, Home, ShoppingCart, Package, BookOpen, MessageSquare,
  Sparkles, RefreshCw, Play, Check, X, Volume2, Share2, Printer,
  AlertTriangle, Plus, Edit3, RotateCcw, ShieldAlert, DollarSign,
  TrendingUp, CheckCircle2, Globe, Languages, Loader2, Moon, Sun, LogOut, ChevronRight, User, Search, Settings, FileText, Download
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
  },
  Bhojpuri: {
    title: "छोटू POS (भोजपुरी)",
    subtitle: "किराना वॉयस AI • दुकान #01",
    speakTitle: "बोलू, छोटू काम करी!",
    speakDesc: '"20 के चीनी अउर 40 के नून"',
    todaySales: "आज के बिक्री",
    totalUdhaar: "कुल बकिया",
    lowStock: "कम स्टॉक चेतावनी",
    homeTab: "होम",
    billingTab: "बिलिंग",
    stockTab: "स्टॉक",
    udhaarTab: "उधार",
    ordersTab: "ऑर्डर",
    suggestTab: "सुझाव",
    runDemo: "रन डेमो",
    confirmTitle: "हम ई बूझनी (पुष्टि)",
    haanBtn: "हूँ (ठीक बा)",
    nahiBtn: "ना (बदली)",
    undoBtn: "सुधार करी",
    manualBtn: "मैनुअल एंट्री"
  },
  Maithili: {
    title: "छोटू POS (मैथिली)",
    subtitle: "किराना वॉयस AI • दुकान #01",
    speakTitle: "बोलू, छोटू काज करत!",
    speakDesc: '"20 टकाक चीनी आ 40 टकाक नून"',
    todaySales: "आइर बिक्री",
    totalUdhaar: "कुल बाकी",
    lowStock: "कम स्टॉक चेतावनी",
    homeTab: "होम",
    billingTab: "बिलिंग",
    stockTab: "स्टॉक",
    udhaarTab: "उधार",
    ordersTab: "ऑर्डर",
    suggestTab: "सुझाव",
    runDemo: "रन डेमो",
    confirmTitle: "हम ई बुझलियै",
    haanBtn: "हाँ (ठीक छै)",
    nahiBtn: "ना (बदलू)",
    undoBtn: "वापस",
    manualBtn: "मैनुअल एंट्री"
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

  // Suggestions state
  const [suggestions, setSuggestions] = useState([
    { id: 1, type: 'restock', title: 'Kurkure Restock', desc: 'Selling fast (3.5x/day). Only 11 left.', qty: 20, cost: 400, reason: 'High velocity stockout risk' },
    { id: 2, type: 'expiry', title: 'Toor Dal 15% Off Near Expiry', desc: 'Expiring Nov 2026. Clear 5kg at ₹102/kg.', qty: 5, discount: 15, reason: 'Near expiry markdown' },
    { id: 3, type: 'combo', title: 'Tea + Sugar Combo Offer', desc: '₹150 worth combo for ₹130 to boost basket size.', reason: 'Margin booster' }
  ]);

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

  const handleLanguageChange = async (lang) => {
    setCurrentLang(lang);
    if (TRANSLATIONS[lang]) {
      setUiLabels(TRANSLATIONS[lang]);
      setSuccessMsg(`App language switched to ${lang}`);
      setTimeout(() => setSuccessMsg(null), 2500);
    }
  };

  const speak = (text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = currentLang === 'en' ? 'en-IN' : 'hi-IN';
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleRunDemo = async () => {
    const promptText = "20 ki chini aur 40 ka namak";
    speak("डिमोनस्ट्रेशन शुरू हो रहा है। 20 की चीनी और 40 का नमक।");
    setTranscript(promptText);
    processVoiceInput(promptText);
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
    } catch (e) {
      console.error(e);
      setErrorMsg("AI parsing failed. Check console or API key.");
    } finally { setAiProcessing(false); }
  };

  const handleConfirmHaan = async () => {
    if (!confirmationPending) return;
    const { intent, items, total, customerName, totalAmount } = confirmationPending;
    const finalTotal = total || totalAmount;
    try {
      if (intent === 'billing') {
        await fetch('/api/bills', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer_name: customerName, items, total: finalTotal }) });
        setSuccessMsg(`Bill of ₹${finalTotal} generated.`);
      } else if (intent === 'udhaar_add') {
        await fetch('/api/ledger', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer_name: customerName, amount: finalTotal, type: 'credit', note: 'Voice entry' }) });
        setSuccessMsg(`Udhaar of ₹${finalTotal} added.`);
      }
      fetchAllData();
    } catch (e) { setErrorMsg("Error updating data."); }
    setConfirmationPending(null);
  };

  const downloadInventoryPDF = () => {
    let content = `INVENTORY REPORT - ${currentUser?.shopName}\nDate: ${new Date().toLocaleDateString()}\n\n`;
    products.forEach((p, i) => { content += `${i+1}. ${p.name}: ${p.stock} ${p.unit} (₹${p.price})\n`; });
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'inventory.txt'; a.click();
    setSuccessMsg("Inventory report downloaded.");
  };

  const downloadBillPDF = (b) => {
    let content = `INVOICE - ${currentUser?.shopName}\nBill ID: #${b.id}\nCustomer: ${b.customer_name}\nTotal: ₹${b.total}\n\nItems:\n`;
    b.items?.forEach(it => { content += `- ${it.name} (${it.qty} ${it.unit}): ₹${it.price}\n`; });
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `bill_${b.id}.txt`; a.click();
  };

  const handleSignup = (e) => {
    e.preventDefault();
    setAuthError('');
    if (!signupInput.name || !signupInput.shopName || !signupInput.phone || !signupInput.email || !signupInput.password) {
      setAuthError('Please fill in all mandatory fields.');
      return;
    }
    const newUser = { ...signupInput };
    setRegisteredUsers([...registeredUsers, newUser]);
    setCurrentUser(newUser);
    setIsLoggedIn(true);
    setSuccessMsg(`Welcome, ${newUser.name}!`);
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setAuthError('');
    const found = registeredUsers.find(u => (u.phone === loginInput.identifier || u.email === loginInput.identifier) && u.password === loginInput.password);
    if (found) {
      setCurrentUser(found);
      setIsLoggedIn(true);
    } else {
      setAuthError('Invalid credentials.');
    }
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
      <div className={`min-h-screen ${theme.canvas} flex flex-col items-center justify-center p-6 font-sans antialiased transition-colors duration-300`}>
        <div className={`w-full max-w-sm ${theme.container} border rounded-2xl p-8 shadow-sm space-y-8`}>
          <div className="space-y-2 text-center">
            <h1 className={`${theme.textPrimary} text-2xl font-semibold tracking-tight`}>Chhotu POS</h1>
            <p className={`${theme.textSecondary} text-sm`}>{authMode === 'login' ? 'Sign in to manage your store' : 'Create your store account'}</p>
          </div>

          <div className="flex bg-slate-50 p-1 rounded-xl border border-slate-100">
            <button onClick={() => {setAuthMode('login'); setAuthError('')}} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${authMode === 'login' ? 'bg-white text-black shadow-sm' : 'text-slate-400'}`}>Login</button>
            <button onClick={() => {setAuthMode('signup'); setAuthError('')}} className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${authMode === 'signup' ? 'bg-white text-black shadow-sm' : 'text-slate-400'}`}>Register</button>
          </div>

          {authError && <div className="bg-red-50 border border-red-100 text-red-600 p-3 rounded-xl text-[11px] font-medium flex items-center gap-2"><ShieldAlert className="w-3.5 h-3.5" />{authError}</div>}

          <form onSubmit={authMode === 'login' ? handleLogin : handleSignup} className="space-y-4">
            {authMode === 'signup' && (
              <div className="space-y-4">
                <input type="text" placeholder="Shopkeeper Name" value={signupInput.name} onChange={(e)=>setSignupInput({...signupInput, name: e.target.value})} className={`w-full border border-slate-200 bg-white px-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-black`} required />
                <input type="text" placeholder="Shop Name" value={signupInput.shopName} onChange={(e)=>setSignupInput({...signupInput, shopName: e.target.value})} className={`w-full border border-slate-200 bg-white px-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-black`} required />
              </div>
            )}
            <input type="text" placeholder={authMode === 'login' ? 'Phone or Email' : 'Phone Number'} value={authMode === 'login' ? loginInput.identifier : signupInput.phone} onChange={(e) => authMode === 'login' ? setLoginInput({...loginInput, identifier: e.target.value}) : setSignupInput({...signupInput, phone: e.target.value})} className={`w-full border border-slate-200 bg-white px-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-black`} required />
            {authMode === 'signup' && <input type="email" placeholder="Email Address" value={signupInput.email} onChange={(e)=>setSignupInput({...signupInput, email: e.target.value})} className={`w-full border border-slate-200 bg-white px-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-black`} required />}
            <input type="password" placeholder="Password" value={authMode === 'login' ? loginInput.password : signupInput.password} onChange={(e) => authMode === 'login' ? setLoginInput({...loginInput, password: e.target.value}) : setSignupInput({...signupInput, password: e.target.value})} className={`w-full border border-slate-200 bg-white px-4 py-2.5 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-black`} required />
            <button type="submit" className={`w-full ${theme.accent} py-3 rounded-xl font-bold text-sm hover:opacity-90 active:scale-[0.98] transition-all shadow-lg`}>{authMode === 'login' ? 'Sign In' : 'Create Account'}</button>
          </form>
          <div className="flex items-center justify-between">
            <button onClick={() => setIsDarkMode(!isDarkMode)} className="text-slate-400 hover:text-black transition-colors">{isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}</button>
            <p className="text-[10px] text-slate-400 font-medium">Demo: 9876543210 / password123</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${theme.canvas} ${theme.textPrimary} font-sans flex flex-col items-center transition-colors duration-300`}>
      <div className={`w-full max-w-md min-h-screen bg-white shadow-[0_0_50px_rgba(0,0,0,0.02)] border-x border-slate-100 flex flex-col relative pb-20`}>

        {/* --- CLEAN WISPR HEADER --- */}
        <header className="px-6 py-6 border-b border-slate-100 flex flex-col gap-4 sticky top-0 bg-white/80 backdrop-blur-md z-30">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center border border-slate-100">
                <User className="w-5 h-5 text-slate-400" />
              </div>
              <div>
                <h2 className="font-semibold text-sm leading-none">{currentUser?.shopName}</h2>
                <p className="text-[11px] text-slate-400 mt-1">{currentUser?.name}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 rounded-full hover:bg-slate-50 text-slate-400 transition-colors">
                {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <select value={currentLang} onChange={(e) => handleLanguageChange(e.target.value)} className="text-[10px] font-bold px-2 py-1 rounded-lg border border-slate-100 bg-slate-50 text-slate-600 appearance-none cursor-pointer focus:outline-none">
                <option value="hi">🇮🇳 HI</option><option value="en">🇬🇧 EN</option><option value="Bhojpuri">🌾 BH</option><option value="Maithili">🏞️ MA</option>
              </select>
              <button onClick={() => setIsLoggedIn(false)} className="p-2 rounded-full hover:bg-red-50 text-red-400 transition-colors">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button onClick={handleRunDemo} className="text-[9px] font-bold uppercase tracking-widest text-slate-400 border border-slate-100 px-3 py-1 rounded-full whitespace-nowrap hover:text-black hover:border-black transition-all">Run Demo</button>
            <div className="px-3 py-1 rounded-full border border-slate-100 bg-slate-50 text-[9px] font-bold text-slate-500 whitespace-nowrap uppercase tracking-widest">GST: {currentUser?.gstin || 'N/A'}</div>
            <button onClick={fetchAllData} className="ml-auto p-1 text-slate-300 hover:text-black transition-colors"><RefreshCw className="w-3.5 h-3.5" /></button>
          </div>
        </header>

        <main className="flex-1 p-6 space-y-8 overflow-y-auto">
          {errorMsg && <div className="bg-red-50 border border-red-100 text-red-600 p-3 rounded-xl text-[11px] font-medium flex items-center justify-between animate-in slide-in-from-top duration-300"><div className="flex items-center gap-2"><AlertTriangle className="w-3.5 h-3.5" />{errorMsg}</div><X className="w-3.5 h-3.5 cursor-pointer" onClick={() => setErrorMsg(null)} /></div>}
          {successMsg && <div className="bg-emerald-50 border border-emerald-100 text-emerald-600 p-3 rounded-xl text-[11px] font-medium flex items-center justify-between animate-in slide-in-from-top duration-300"><div className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5" />{successMsg}</div><X className="w-3.5 h-3.5 cursor-pointer" onClick={() => setSuccessMsg(null)} /></div>}

          {activeTab === 'home' && (
            <div className="space-y-10">
              {/* METRICS - CLEAN PANELS */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-5 border border-slate-100 rounded-2xl bg-white shadow-[0_2px_8px_rgba(0,0,0,0.02)]">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Today's Sales</span>
                  <p className="text-xl font-semibold mt-1 tabular-nums">₹{bills.reduce((s,b)=>s+b.total, 0)}</p>
                </div>
                <div className="p-5 border border-slate-100 rounded-2xl bg-white shadow-[0_2px_8px_rgba(0,0,0,0.02)]">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Udhaar</span>
                  <p className="text-xl font-semibold mt-1 text-red-500 tabular-nums">₹{customers.reduce((s,c)=>s+c.balance, 0)}</p>
                </div>
              </div>

              {/* MIC SECTION - WISPR FLOW STYLE */}
              <div className="py-12 flex flex-col items-center space-y-8">
                <button
                  onClick={startListening}
                  className={`w-24 h-24 rounded-full flex items-center justify-center transition-all duration-500 relative ${isListening ? 'bg-black scale-110 shadow-2xl' : 'bg-slate-50 border border-slate-100 shadow-sm hover:border-slate-200'}`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-8 h-8 text-white animate-pulse" />
                      <div className="absolute inset-0 rounded-full border-4 border-black animate-ping opacity-20" />
                    </>
                  ) : <Mic className="w-8 h-8 text-slate-400" />}
                </button>
                <div className="text-center space-y-2">
                  <h3 className="font-semibold text-slate-800">{uiLabels.speakTitle}</h3>
                  <p className="text-xs text-slate-400 italic">"{uiLabels.speakDesc}"</p>
                </div>
                {(transcript || interimTranscript) && (
                  <div className="px-6 py-4 rounded-2xl text-sm bg-slate-50 border border-slate-100 max-w-[90%] text-center leading-relaxed text-slate-600 font-medium">
                    {interimTranscript || transcript}
                  </div>
                )}
                {aiProcessing && <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 animate-pulse"><Loader2 className="w-3 h-3 animate-spin" /> ANALYZING VOICE...</div>}
              </div>

              {/* CONFIRMATION - CRISP PANEL */}
              {confirmationPending && (
                <div className="p-6 border border-slate-100 rounded-[24px] bg-white shadow-xl shadow-black/[0.02] space-y-6 animate-in fade-in zoom-in duration-300">
                   <div className="flex items-center justify-between">
                     <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Verify Transaction</span>
                     <Sparkles className="w-4 h-4 text-amber-400" />
                   </div>
                   <div className="space-y-3">
                     <div className="flex justify-between items-center pb-2 border-b border-slate-50">
                        <span className="text-xs font-bold text-slate-400 uppercase">Customer</span>
                        <span className="text-sm font-semibold">{confirmationPending.customerName || 'Cash Customer'}</span>
                     </div>
                     {confirmationPending.items?.map((it, i) => (
                       <div key={i} className="flex justify-between text-sm">
                         <span className="text-slate-500 font-medium">{it.name} <span className="text-[10px] opacity-60">x{it.qty}</span></span>
                         <span className="font-semibold tabular-nums">₹{it.price}</span>
                       </div>
                     ))}
                   </div>
                   <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                     <span className="font-bold text-lg tabular-nums text-black">₹{confirmationPending.totalAmount || confirmationPending.total || 0}</span>
                     <div className="flex gap-2">
                       <button onClick={handleConfirmHaan} className="px-6 py-2 bg-black text-white rounded-xl text-xs font-bold hover:opacity-90 active:scale-95 transition-all">Confirm</button>
                       <button onClick={()=>setConfirmationPending(null)} className="px-6 py-2 border border-slate-100 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-50 transition-all">Cancel</button>
                     </div>
                   </div>
                </div>
              )}

              {/* SUGGESTIONS - SUBTLE CARDS */}
              <div className="space-y-4 pt-4">
                <h2 className="text-[10px] font-bold uppercase tracking-widest text-slate-400">AI Insights</h2>
                <div className="space-y-3">
                  {suggestions.map(s => (
                    <div key={s.id} className="p-4 border border-slate-100 bg-white rounded-2xl relative overflow-hidden group hover:border-slate-200 transition-colors">
                      <div className="absolute left-0 top-0 w-1 h-full bg-slate-100 group-hover:bg-amber-400 transition-colors" />
                      <h4 className="text-xs font-semibold mb-1 flex items-center gap-2">
                        {s.type === 'restock' ? <Package className="w-3 h-3 text-slate-400" /> : <TrendingUp className="w-3 h-3 text-slate-400" />}
                        {s.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 leading-relaxed">{s.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'billing' && (
            <div className="space-y-6">
              <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Inventory List</h2>
              <div className="grid grid-cols-1 gap-3">
                {products.map(p => (
                  <button key={p.id} onClick={() => processVoiceInput(`1 ${p.name}`)} className="flex items-center justify-between p-5 border border-slate-100 bg-white rounded-2xl hover:border-slate-300 transition-all group">
                    <div className="text-left">
                      <p className="text-sm font-semibold">{p.name}</p>
                      <p className="text-[11px] text-slate-400 font-medium">₹{p.price}/{p.unit} • {p.stock} left</p>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-300 group-hover:text-black group-hover:bg-slate-100 transition-all">
                      <Plus className="w-4 h-4" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'stock' && (
            <div className="space-y-8">
               <div className="flex justify-between items-center">
                 <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Current Stock</h2>
                 <button onClick={downloadInventoryPDF} className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-black transition-colors">
                    <Download className="w-3 h-3" />
                    PDF Report
                 </button>
               </div>
               <div className="space-y-3">
                 {products.map(p => (
                   <div key={p.id} className="p-4 border border-slate-100 bg-white rounded-2xl flex items-center justify-between">
                     <div className="flex items-center gap-4">
                       <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-lg">📦</div>
                       <div>
                         <p className="text-sm font-semibold">{p.name}</p>
                         <p className="text-[10px] text-slate-400 font-medium">₹{p.price} per {p.unit}</p>
                       </div>
                     </div>
                     <span className={`text-xs font-bold tabular-nums ${p.stock < 10 ? 'text-red-500' : 'text-emerald-500'}`}>{p.stock} {p.unit}</span>
                   </div>
                 ))}
               </div>
            </div>
          )}

          {activeTab === 'udhaar' && (
            <div className="space-y-8">
              <div className="space-y-4">
                <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Active Ledger</h2>
                <div className="space-y-3">
                  {customers.map(c => (
                    <div key={c.id} className="p-5 border border-slate-100 bg-white rounded-2xl flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold">{c.name}</p>
                        <p className="text-[10px] text-slate-400 font-medium tabular-nums">{c.phone}</p>
                      </div>
                      <div className="text-right font-bold text-red-500 tabular-nums">₹{c.balance}</div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Recent Invoices</h2>
                <div className="space-y-3">
                  {bills.map(b => (
                    <div key={b.id} className="p-4 border border-slate-100 bg-white rounded-2xl flex items-center justify-between group">
                      <div>
                        <p className="text-xs font-bold">Invoice #{b.id}</p>
                        <p className="text-[10px] text-slate-400 font-medium">{b.customer_name} • {b.date?.slice(0,10)}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold tabular-nums text-slate-600">₹{b.total}</span>
                        <button onClick={() => downloadBillPDF(b)} className="p-2 text-slate-300 hover:text-black transition-colors">
                          <FileText className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* --- MINIMAL TAB BAR --- */}
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white/90 backdrop-blur-xl border-t border-slate-100 px-8 py-5 flex justify-between items-center z-40">
          <button onClick={()=>setActiveTab('home')} className={`p-1.5 transition-all ${activeTab === 'home' ? 'text-black' : 'text-slate-300 hover:text-slate-400'}`}><Home className="w-5 h-5" /></button>
          <button onClick={()=>setActiveTab('billing')} className={`p-1.5 transition-all ${activeTab === 'billing' ? 'text-black' : 'text-slate-300 hover:text-slate-400'}`}><ShoppingCart className="w-5 h-5" /></button>
          <button onClick={()=>setActiveTab('stock')} className={`p-1.5 transition-all ${activeTab === 'stock' ? 'text-black' : 'text-slate-300 hover:text-slate-400'}`}><Package className="w-5 h-5" /></button>
          <button onClick={()=>setActiveTab('udhaar')} className={`p-1.5 transition-all ${activeTab === 'udhaar' ? 'text-black' : 'text-slate-300 hover:text-slate-400'}`}><BookOpen className="w-5 h-5" /></button>
        </nav>

      </div>
    </div>
  );
}
