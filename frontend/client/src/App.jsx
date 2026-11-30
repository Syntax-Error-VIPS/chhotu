import React, { useState, useEffect } from 'react';
import {
  Mic, MicOff, Home, ShoppingCart, Package, BookOpen, MessageSquare,
  Sparkles, RefreshCw, Play, Check, X, Volume2, Share2, Printer,
  AlertTriangle, Plus, Minus, Trash2, Edit3, RotateCcw, ShieldAlert, DollarSign,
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

  // Multi-item Order Cart State
  const [cart, setCart] = useState([]);
  const [inventorySearch, setInventorySearch] = useState('');
  const [orderCustomer, setOrderCustomer] = useState('Cash Customer');
  const [placingOrder, setPlacingOrder] = useState(false);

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

  const parseBillItems = (rawItems) => {
    if (Array.isArray(rawItems)) return rawItems;
    if (typeof rawItems === 'string') {
      try {
        const parsed = JSON.parse(rawItems);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    return [];
  };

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
      setProducts(Array.isArray(pRes) && pRes.length > 0 ? pRes : getMockProducts());
      setCustomers(Array.isArray(cRes) && cRes.length > 0 ? cRes : getMockCustomers());
      setLedger(Array.isArray(lRes) && lRes.length > 0 ? lRes : []);
      setBills(
        Array.isArray(bRes) && bRes.length > 0
          ? bRes.map(b => ({ ...b, items: parseBillItems(b.items) }))
          : []
      );
      setOrders(Array.isArray(oRes) && oRes.length > 0 ? oRes : getMockOrders());
    } catch (e) { console.error(e); } finally { setLoading(false); }
  };

  const getMockProducts = () => [
    { id: 1, name: 'Kurkure', hindi_name: 'कुरकुरे', price: 20, unit: 'packet', stock: 11 },
    { id: 2, name: 'Sugar', hindi_name: 'चीनी / शक्कर', price: 50, unit: 'kg', stock: 25 },
    { id: 3, name: 'Atta', hindi_name: 'आटा', price: 48, unit: 'kg', stock: 40 },
    { id: 4, name: 'Cooking Oil', hindi_name: 'तेल', price: 140, unit: 'litre', stock: 8 },
    { id: 5, name: 'Toor Dal', hindi_name: 'तूर दाल', price: 120, unit: 'kg', stock: 15 },
    { id: 6, name: 'Basmati Rice', hindi_name: 'बासमती चावल', price: 70, unit: 'kg', stock: 50 },
    { id: 7, name: 'Tea Leaves', hindi_name: 'चाय पत्ती', price: 110, unit: 'packet', stock: 12 },
    { id: 8, name: 'Soaps', hindi_name: 'साबुन', price: 35, unit: 'piece', stock: 20 },
    { id: 9, name: 'Toothpaste', hindi_name: 'कोलगेट / मंजन', price: 55, unit: 'piece', stock: 14 },
    { id: 10, name: 'Salt', hindi_name: 'नमक', price: 25, unit: 'packet', stock: 30 },
    { id: 11, name: 'Milk', hindi_name: 'दूध', price: 32, unit: 'packet', stock: 18 },
    { id: 12, name: 'Bread', hindi_name: 'ब्रेड', price: 40, unit: 'packet', stock: 9 },
    { id: 13, name: 'Butter', hindi_name: 'मक्खन', price: 56, unit: 'packet', stock: 12 },
    { id: 14, name: 'Parle-G', hindi_name: 'पारले-जी बिस्कुट', price: 10, unit: 'packet', stock: 45 },
    { id: 15, name: 'Maggi', hindi_name: 'मैगी', price: 14, unit: 'packet', stock: 36 },
    { id: 16, name: 'Detergent', hindi_name: 'सर्फ / डिटर्जेंट', price: 65, unit: 'packet', stock: 16 },
    { id: 17, name: 'Shampoo', hindi_name: 'शैम्पू', price: 120, unit: 'bottle', stock: 10 },
    { id: 18, name: 'Mustard Oil', hindi_name: 'सरसों का तेल', price: 165, unit: 'litre', stock: 14 },
    { id: 19, name: 'Moong Dal', hindi_name: 'मूंग दाल', price: 115, unit: 'kg', stock: 20 },
    { id: 20, name: 'Besan', hindi_name: 'बेसन', price: 85, unit: 'kg', stock: 18 }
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

  const applyOrderLocally = (customerName, orderItems, totalAmount) => {
    const newBill = {
      id: Date.now(),
      customer_name: customerName || 'Cash Customer',
      items: orderItems,
      total: totalAmount,
      date: new Date().toISOString()
    };
    setBills(prev => [newBill, ...prev]);
    setProducts(prev => prev.map(prod => {
      const ordered = orderItems.find(it => it.name === prod.name);
      if (!ordered) return prod;
      return { ...prod, stock: Math.max(0, Number((prod.stock - ordered.qty).toFixed(2))) };
    }));
  };

  const addToCart = (product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        if (existing.qty >= product.stock) return prev;
        return prev.map(item =>
          item.id === product.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      if (product.stock <= 0) return prev;
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const updateCartQty = (productId, delta) => {
    setCart(prev =>
      prev
        .map(item => {
          if (item.id !== productId) return item;
          const nextQty = item.qty + delta;
          if (nextQty > item.stock) return item;
          return { ...item, qty: nextQty };
        })
        .filter(item => item.qty > 0)
    );
  };

  const removeFromCart = (productId) => {
    setCart(prev => prev.filter(item => item.id !== productId));
  };

  const handlePlaceCartOrder = async () => {
    if (cart.length === 0 || placingOrder) return;
    setPlacingOrder(true);
    setErrorMsg(null);
    const orderItems = cart.map(item => ({
      name: item.name,
      qty: item.qty,
      unit: item.unit,
      price: Number((item.price * item.qty).toFixed(2))
    }));
    const totalAmount = Number(orderItems.reduce((sum, it) => sum + it.price, 0).toFixed(2));
    const customerName = orderCustomer || 'Cash Customer';

    try {
      await fetch('/api/bills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer_name: customerName, items: orderItems, total: totalAmount })
      });
    } catch (e) {
      console.error('Bill API fallback:', e);
    } finally {
      applyOrderLocally(customerName, orderItems, totalAmount);
      setSuccessMsg(`Order placed (${orderItems.length} ${orderItems.length === 1 ? 'item' : 'items'}) • ₹${totalAmount}`);
      speak(`${orderItems.length} आइटम का ₹${totalAmount} का बिल बन गया है।`);
      setCart([]);
      setOrderCustomer('Cash Customer');
      setPlacingOrder(false);
      setTimeout(() => setSuccessMsg(null), 3500);
    }
  };

  const handleConfirmHaan = async () => {
    if (!confirmationPending) return;
    const { intent, items, total, customerName, totalAmount } = confirmationPending;
    const finalTotal = total || totalAmount;
    try {
      if (intent === 'billing') {
        await fetch('/api/bills', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer_name: customerName, items, total: finalTotal }) });
        applyOrderLocally(customerName, items || [], finalTotal);
        setSuccessMsg(`Bill of ₹${finalTotal} generated.`);
      } else if (intent === 'udhaar_add') {
        await fetch('/api/ledger', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customer_name: customerName, amount: finalTotal, type: 'credit', note: 'Voice entry' }) });
        setSuccessMsg(`Udhaar of ₹${finalTotal} added.`);
        fetchAllData();
      }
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
    const billItems = parseBillItems(b.items);
    let content = `INVOICE - ${currentUser?.shopName || 'Chhotu POS'}\n`;
    content += `GSTIN: ${currentUser?.gstin || 'N/A'}\n`;
    content += `Bill ID: #${b.id}\n`;
    content += `Customer: ${b.customer_name || 'Cash Customer'}\n`;
    content += `Date: ${(b.date || b.created_at || new Date().toISOString()).slice(0, 19).replace('T', ' ')}\n`;
    content += `----------------------------------------\nItems:\n`;
    billItems.forEach((it, idx) => {
      content += `${idx + 1}. ${it.name} (${it.qty} ${it.unit || 'unit'}): ₹${it.price}\n`;
    });
    content += `----------------------------------------\nTotal: ₹${b.total}\n`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bill_${b.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    setSuccessMsg(`Downloaded Bill #${b.id}`);
    setTimeout(() => setSuccessMsg(null), 2500);
  };

  const downloadAllBills = () => {
    if (bills.length === 0) return;
    let content = `ORDERED BILLS SUMMARY - ${currentUser?.shopName || 'Chhotu POS'}\nExported: ${new Date().toLocaleString()}\n\n`;
    bills.forEach((b) => {
      const billItems = parseBillItems(b.items);
      content += `=== Bill #${b.id} | ${b.customer_name || 'Cash Customer'} | ₹${b.total} | ${(b.date || b.created_at || '').slice(0, 10)} ===\n`;
      billItems.forEach(it => {
        content += `  - ${it.name} (${it.qty} ${it.unit || 'unit'}): ₹${it.price}\n`;
      });
      content += `\n`;
    });
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ordered_bills.txt';
    a.click();
    URL.revokeObjectURL(url);
    setSuccessMsg(`Downloaded ${bills.length} ordered bills.`);
    setTimeout(() => setSuccessMsg(null), 2500);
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

          {activeTab === 'billing' && (() => {
            const q = inventorySearch.trim().toLowerCase();
            const filteredProducts = products.filter(p =>
              !q ||
              p.name?.toLowerCase().includes(q) ||
              p.hindi_name?.toLowerCase().includes(q)
            );
            const cartCount = cart.reduce((sum, it) => sum + it.qty, 0);
            const cartTotal = cart.reduce((sum, it) => sum + it.price * it.qty, 0);

            return (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    Inventory List ({products.length} items)
                  </h2>
                  {cart.length > 0 && (
                    <button
                      onClick={() => setCart([])}
                      className="text-[10px] font-bold uppercase tracking-widest text-red-400 hover:text-red-600 transition-colors"
                    >
                      Clear Cart ({cartCount})
                    </button>
                  )}
                </div>

                {/* Search inventory */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-300 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={inventorySearch}
                    onChange={(e) => setInventorySearch(e.target.value)}
                    placeholder="Search items (e.g. Sugar, चीनी, Dal)..."
                    className="w-full pl-10 pr-9 py-2.5 text-sm border border-slate-100 bg-slate-50 rounded-xl focus:outline-none focus:bg-white focus:border-slate-300 transition-all"
                  />
                  {inventorySearch && (
                    <button
                      onClick={() => setInventorySearch('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 hover:text-slate-600"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Multi-item Order Cart Summary */}
                {cart.length > 0 && (
                  <div className="p-5 border border-slate-200 bg-slate-50/70 rounded-2xl space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                        <ShoppingCart className="w-3.5 h-3.5" />
                        Order Cart • {cart.length} {cart.length === 1 ? 'item' : 'items'} ({cartCount} qty)
                      </span>
                      <span className="text-sm font-bold tabular-nums">₹{cartTotal}</span>
                    </div>

                    <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                      {cart.map(item => (
                        <div key={item.id} className="flex items-center justify-between bg-white px-3 py-2 rounded-xl border border-slate-100 text-xs">
                          <div className="min-w-0 pr-2">
                            <p className="font-semibold truncate">{item.name}</p>
                            <p className="text-[10px] text-slate-400">₹{item.price} × {item.qty} {item.unit}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-bold tabular-nums">₹{item.price * item.qty}</span>
                            <button
                              onClick={() => updateCartQty(item.id, -1)}
                              className="w-6 h-6 rounded-lg bg-slate-50 hover:bg-slate-100 flex items-center justify-center text-slate-600"
                              aria-label={`Decrease ${item.name}`}
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-4 text-center font-bold tabular-nums">{item.qty}</span>
                            <button
                              onClick={() => updateCartQty(item.id, 1)}
                              disabled={item.qty >= item.stock}
                              className="w-6 h-6 rounded-lg bg-slate-50 hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center text-slate-600"
                              aria-label={`Increase ${item.name}`}
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => removeFromCart(item.id)}
                              className="p-1 text-slate-300 hover:text-red-500 transition-colors"
                              aria-label={`Remove ${item.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <select
                        value={orderCustomer}
                        onChange={(e) => setOrderCustomer(e.target.value)}
                        className="flex-1 text-xs font-medium px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none"
                      >
                        <option value="Cash Customer">Cash Customer</option>
                        {customers.map(c => (
                          <option key={c.id} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                      <button
                        onClick={handlePlaceCartOrder}
                        disabled={placingOrder}
                        className="px-5 py-2.5 bg-black text-white rounded-xl text-xs font-bold hover:opacity-90 active:scale-[0.98] disabled:opacity-50 transition-all whitespace-nowrap"
                      >
                        {placingOrder ? 'Placing...' : `Place Order • ₹${cartTotal}`}
                      </button>
                    </div>
                  </div>
                )}

                {/* Inventory Items */}
                <div className="grid grid-cols-1 gap-3">
                  {filteredProducts.map(p => {
                    const inCart = cart.find(it => it.id === p.id);
                    const outOfStock = p.stock <= 0;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between p-4 border rounded-2xl transition-all ${
                          inCart ? 'border-black bg-slate-50/50' : 'border-slate-100 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="text-left min-w-0 pr-3">
                          <p className="text-sm font-semibold truncate">
                            {p.name}{' '}
                            {p.hindi_name && (
                              <span className="text-[11px] font-normal text-slate-400">({p.hindi_name})</span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-400 font-medium">
                            ₹{p.price}/{p.unit} •{' '}
                            <span className={p.stock < 10 ? 'text-red-500 font-semibold' : ''}>{p.stock} left</span>
                          </p>
                        </div>

                        {inCart ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => updateCartQty(p.id, -1)}
                              className="w-8 h-8 rounded-full border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-all"
                              aria-label={`Remove one ${p.name}`}
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-6 text-center text-xs font-bold tabular-nums">{inCart.qty}</span>
                            <button
                              onClick={() => updateCartQty(p.id, 1)}
                              disabled={inCart.qty >= p.stock}
                              className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition-all"
                              aria-label={`Add one more ${p.name}`}
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => addToCart(p)}
                            disabled={outOfStock}
                            className="w-8 h-8 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 hover:text-black hover:bg-slate-100 disabled:opacity-40 transition-all shrink-0"
                            aria-label={`Add ${p.name} to order`}
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  {filteredProducts.length === 0 && (
                    <p className="text-center text-xs text-slate-400 py-8">No items match "{inventorySearch}"</p>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTab === 'stock' && (
            <div className="space-y-8">
               <div className="flex justify-between items-center">
                 <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Current Stock ({products.length} items)</h2>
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
                         <p className="text-sm font-semibold">
                           {p.name}{' '}
                           {p.hindi_name && <span className="text-[11px] font-normal text-slate-400">({p.hindi_name})</span>}
                         </p>
                         <p className="text-[10px] text-slate-400 font-medium">₹{p.price} per {p.unit}</p>
                       </div>
                     </div>
                     <span className={`text-xs font-bold tabular-nums ${p.stock < 10 ? 'text-red-500' : 'text-emerald-500'}`}>{p.stock} {p.unit}</span>
                   </div>
                 ))}
               </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  Ordered Bills ({bills.length})
                </h2>
                {bills.length > 0 && (
                  <button
                    onClick={downloadAllBills}
                    className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-500 hover:text-black transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download All
                  </button>
                )}
              </div>

              {bills.length === 0 ? (
                <div className="p-8 border border-dashed border-slate-200 rounded-2xl text-center space-y-3 bg-slate-50/40">
                  <FileText className="w-7 h-7 text-slate-300 mx-auto" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-slate-700">No ordered bills yet</p>
                    <p className="text-xs text-slate-400">Place an order from Inventory or Voice AI to generate downloadable bills.</p>
                  </div>
                  <button
                    onClick={() => setActiveTab('billing')}
                    className="px-4 py-2 bg-black text-white rounded-xl text-xs font-bold hover:opacity-90 transition-all"
                  >
                    Create Order
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {bills.map(b => {
                    const billItems = parseBillItems(b.items);
                    return (
                      <div key={b.id} className="p-5 border border-slate-100 bg-white rounded-2xl space-y-3 hover:border-slate-200 transition-colors">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-semibold">Bill #{b.id}</p>
                            <p className="text-[11px] text-slate-400 font-medium">
                              {b.customer_name || 'Cash Customer'} • {(b.date || b.created_at)?.slice(0, 10) || 'Today'}
                            </p>
                          </div>
                          <span className="text-sm font-bold tabular-nums text-black">₹{b.total}</span>
                        </div>

                        {billItems.length > 0 && (
                          <div className="pt-2 border-t border-slate-50 space-y-1">
                            {billItems.map((it, idx) => (
                              <div key={idx} className="flex justify-between text-xs text-slate-500">
                                <span>{it.name} <span className="text-[10px] text-slate-400">({it.qty} {it.unit || 'unit'})</span></span>
                                <span className="font-medium tabular-nums">₹{it.price}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="pt-2 flex justify-end">
                          <button
                            onClick={() => downloadBillPDF(b)}
                            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-black hover:text-white text-slate-700 text-xs font-semibold transition-all"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Download Bill
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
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
                        <p className="text-[10px] text-slate-400 font-medium">{b.customer_name} • {(b.date || b.created_at)?.slice(0,10)}</p>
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
        <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white/90 backdrop-blur-xl border-t border-slate-100 px-5 py-3 flex justify-between items-center z-40">
          <button onClick={()=>setActiveTab('home')} className={`flex flex-col items-center gap-1 p-1 transition-all ${activeTab === 'home' ? 'text-black' : 'text-slate-300 hover:text-slate-400'}`}>
            <Home className="w-5 h-5" />
            <span className="text-[9px] font-bold">{uiLabels.homeTab}</span>
          </button>
          <button onClick={()=>setActiveTab('billing')} className={`relative flex flex-col items-center gap-1 p-1 transition-all ${activeTab === 'billing' ? 'text-black' : 'text-slate-300 hover:text-slate-400'}`}>
            <ShoppingCart className="w-5 h-5" />
            <span className="text-[9px] font-bold">{uiLabels.billingTab}</span>
            {cart.length > 0 && (
              <span className="absolute -top-0.5 right-0 min-w-[16px] h-4 px-1 rounded-full bg-black text-white text-[9px] font-bold flex items-center justify-center">
                {cart.reduce((s, it) => s + it.qty, 0)}
              </span>
            )}
          </button>
          <button onClick={()=>setActiveTab('stock')} className={`flex flex-col items-center gap-1 p-1 transition-all ${activeTab === 'stock' ? 'text-black' : 'text-slate-300 hover:text-slate-400'}`}>
            <Package className="w-5 h-5" />
            <span className="text-[9px] font-bold">{uiLabels.stockTab}</span>
          </button>
          <button onClick={()=>setActiveTab('orders')} className={`relative flex flex-col items-center gap-1 p-1 transition-all ${activeTab === 'orders' ? 'text-black' : 'text-slate-300 hover:text-slate-400'}`}>
            <FileText className="w-5 h-5" />
            <span className="text-[9px] font-bold">{uiLabels.ordersTab}</span>
            {bills.length > 0 && (
              <span className="absolute -top-0.5 right-0 min-w-[16px] h-4 px-1 rounded-full bg-slate-800 text-white text-[9px] font-bold flex items-center justify-center">
                {bills.length}
              </span>
            )}
          </button>
          <button onClick={()=>setActiveTab('udhaar')} className={`flex flex-col items-center gap-1 p-1 transition-all ${activeTab === 'udhaar' ? 'text-black' : 'text-slate-300 hover:text-slate-400'}`}>
            <BookOpen className="w-5 h-5" />
            <span className="text-[9px] font-bold">{uiLabels.udhaarTab}</span>
          </button>
        </nav>

      </div>
    </div>
  );
}
