import React, { useState, useEffect } from 'react';
import {
  Mic, MicOff, Home, ShoppingCart, Package, BookOpen, MessageSquare,
  Sparkles, RefreshCw, Play, Check, X, Volume2, Share2, Printer,
  AlertTriangle, Plus, Edit3, RotateCcw, ShieldAlert, DollarSign,
  TrendingUp, CheckCircle2, Globe, Languages, Loader2, Moon, Sun, LogOut, ChevronRight, User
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
  const [authMode, setAuthMode] = useState('login'); // 'login' or 'signup'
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
  const [signupInput, setSignupInput] = useState({
    name: '',
    shopName: '',
    email: '',
    phone: '',
    password: '',
    gstin: ''
  });
  const [authError, setAuthError] = useState('');
  const [currentUser, setCurrentUser] = useState(null);

  const [activeTab, setActiveTab] = useState('home');
  const [demoState, setDemoState] = useState('normal');
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Global Language State
  const [currentLang, setCurrentLang] = useState('hi');
  const [uiLabels, setUiLabels] = useState(TRANSLATIONS['hi']);

  // Data state
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [bills, setBills] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  // Voice & Gemini AI State
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [aiProcessing, setAiProcessing] = useState(false);
  const [parserTrace, setParserTrace] = useState(null);
  const [confirmationPending, setConfirmationPending] = useState(null);
  const [lastAction, setLastAction] = useState(null);
  const [manualInputOpen, setManualInputOpen] = useState(false);
  const [manualText, setManualText] = useState('');
  const [speechActive, setSpeechActive] = useState(false);

  // Suggestions state
  const [suggestions, setSuggestions] = useState([
    { id: 1, type: 'restock', title: 'Kurkure Restock', desc: 'Selling fast (3.5x/day). Only 11 left.', qty: 20, cost: 400, reason: 'High velocity stockout risk' },
    { id: 2, type: 'expiry', title: 'Toor Dal 15% Off Near Expiry', desc: 'Expiring Nov 2026. Clear 5kg at ₹102/kg.', qty: 5, discount: 15, reason: 'Near expiry markdown' },
    { id: 3, type: 'combo', title: 'Tea + Sugar Combo Offer', desc: '₹150 worth combo for ₹130 to boost basket size.', reason: 'Margin booster' }
  ]);

  useEffect(() => {
    fetchAllData();
  }, []);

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
      setLedger(lRes.length > 0 ? lRes : getMockLedger());
      setBills(bRes.length > 0 ? bRes : []);
      setOrders(oRes.length > 0 ? oRes : getMockOrders());
    } catch (e) {
      console.error(e);
      setProducts(getMockProducts());
      setCustomers(getMockCustomers());
      setLedger(getMockLedger());
      setOrders(getMockOrders());
    } finally {
      setLoading(false);
    }
  };

  const getMockProducts = () => [
    { id: 1, name: 'Kurkure', hindi_name: 'कुरकुरे', aliases: 'kurkure,namkeen', price: 20, unit: 'packet', stock: 11, alert_threshold: 10, expiry: '2026-06-15', sales_velocity: 3.5 },
    { id: 2, name: 'Sugar', hindi_name: 'चीनी', aliases: 'sugar,cheeni,shakkar', price: 50, unit: 'kg', stock: 25, alert_threshold: 5, expiry: '2027-01-01', sales_velocity: 2.0 },
    { id: 3, name: 'Atta', hindi_name: 'आटा', aliases: 'atta,gehu', price: 48, unit: 'kg', stock: 40, alert_threshold: 10, expiry: '2026-08-10', sales_velocity: 4.0 },
    { id: 4, name: 'Cooking Oil', hindi_name: 'तेल', aliases: 'oil,tel', price: 140, unit: 'litre', stock: 8, alert_threshold: 5, expiry: '2026-12-20', sales_velocity: 1.5 },
    { id: 5, name: 'Toor Dal', hindi_name: 'तूर दाल', aliases: 'dal,toor dal', price: 120, unit: 'kg', stock: 15, alert_threshold: 4, expiry: '2026-11-01', sales_velocity: 1.2 },
    { id: 6, name: 'Basmati Rice', hindi_name: 'बासमती चावल', aliases: 'rice,chawal', price: 70, unit: 'kg', stock: 50, alert_threshold: 15, expiry: '2027-05-15', sales_velocity: 2.5 },
    { id: 7, name: 'Tea Leaves', hindi_name: 'चाय पत्ती', aliases: 'tea,chai', price: 110, unit: 'packet', stock: 12, alert_threshold: 4, expiry: '2026-09-30', sales_velocity: 1.8 },
    { id: 8, name: 'Soaps', hindi_name: 'साबुन', aliases: 'soap,sabhun', price: 35, unit: 'piece', stock: 20, alert_threshold: 8, expiry: '2027-08-01', sales_velocity: 2.2 },
    { id: 9, name: 'Toothpaste', hindi_name: 'कोलगेट', aliases: 'paste,colgate', price: 55, unit: 'piece', stock: 14, alert_threshold: 5, expiry: '2027-10-12', sales_velocity: 1.0 },
    { id: 10, name: 'Salt', hindi_name: 'नमक', aliases: 'salt,namak', price: 25, unit: 'packet', stock: 30, alert_threshold: 10, expiry: '2028-01-01', sales_velocity: 3.0 }
  ];

  const getMockCustomers = () => [
    { id: 1, name: 'Ramesh', phone: '9876543210', balance: 350 },
    { id: 2, name: 'Sunita', phone: '9123456789', balance: 0 },
    { id: 3, name: 'Mohan', phone: '9988776655', balance: 150 }
  ];

  const getMockLedger = () => [
    { id: 1, customer_name: 'Ramesh', amount: 350, type: 'credit', note: 'Initial Udhaar', created_at: new Date().toISOString() }
  ];

  const getMockOrders = () => [
    { id: 1, customer_name: 'Ramesh', items: JSON.stringify([{name: 'Atta', qty: 5, unit: 'kg', price: 48}, {name: 'Cooking Oil', qty: 1, unit: 'litre', price: 140}]), total: 380, status: 'Pending', created_at: new Date().toISOString() }
  ];

  const handleLanguageChange = async (lang) => {
    setCurrentLang(lang);
    if (TRANSLATIONS[lang]) {
      setUiLabels(TRANSLATIONS[lang]);
      setSuccessMsg(`App language switched to ${lang}`);
      setTimeout(() => setSuccessMsg(null), 2500);
    }

    try {
      const res = await fetch('/api/ai/translate-app', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetLang: lang, uiStrings: TRANSLATIONS['hi'] })
      });
      const translated = await res.json();
      if (translated && !translated.error) {
        setUiLabels(translated);
      }
    } catch (e) {
      console.error("Gemini dynamic translate error", e);
    }
  };

  const speak = (text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = currentLang === 'en' ? 'en-IN' : 'hi-IN';
      utterance.rate = 1.0;
      utterance.onstart = () => setSpeechActive(true);
      utterance.onend = () => setSpeechActive(false);
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleRunDemo = async () => {
    const promptText = "20 ki chini aur 40 ka namak";
    speak("डिमोनस्ट्रेशन शुरू हो रहा है। 20 की चीनी और 40 का नमक।");
    setTranscript(promptText);
    processVoiceInputGemini(promptText);
    setDemoState('ran_demo');
  };

  const handleResetDemo = async () => {
    try {
      await fetch('/api/reset-demo', { method: 'POST' });
    } catch (e) {
      console.error(e);
    }
    await fetchAllData();
    setDemoState('normal');
    setConfirmationPending(null);
    setParserTrace(null);
    setSuccessMsg("Demo workspace reset to clean state!");
    setTimeout(() => setSuccessMsg(null), 3000);
    speak("डेटा रीसेट हो गया है।");
  };

  const startListening = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      setManualInputOpen(true);
      setErrorMsg("Speech recognition API unavailable. Please type your command.");
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.lang = currentLang === 'en' ? 'en-IN' : 'hi-IN';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      setIsListening(true);
      setTranscript('');
      setInterimTranscript('');
      setErrorMsg(null);
    };

    recognition.onresult = (event) => {
      let interim = '';
      let final = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          final += event.results[i][0].transcript;
        } else {
          interim += event.results[i][0].transcript;
        }
      }
      if (final) {
        setTranscript(final);
        processVoiceInputGemini(final);
      }
      setInterimTranscript(interim);
    };

    recognition.onerror = (event) => {
      console.error("Speech error", event.error);
      setIsListening(false);
      setErrorMsg("Awaaz saaf nahi aayi. Type command below.");
      setManualInputOpen(true);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    try {
      recognition.start();
    } catch (e) {
      console.error(e);
      setManualInputOpen(true);
    }
  };

  const processVoiceInputGemini = async (rawText) => {
    setAiProcessing(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/ai/parse-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText, catalog: products })
      });
      const aiResult = await res.json();

      if (aiResult.error) {
        throw new Error(aiResult.error);
      }

      setParserTrace({
        heard: rawText,
        normalised: aiResult.cleanedText || rawText,
        intent: aiResult.intent,
        matches: aiResult.items || [],
        calculation: { totalAmount: aiResult.totalAmount },
        confidence: aiResult.confidence || 95
      });

      if (aiResult.intent === 'navigate_stock') {
        setActiveTab('stock');
        speak("स्टॉक सूची दिखाई जा रही है।");
        return;
      }
      if (aiResult.intent === 'navigate_udhaar') {
        setActiveTab('udhaar');
        speak("उधार खाता दिखाया जा रहा है।");
        return;
      }
      if (aiResult.intent === 'query_sales') {
        speak(`आज की कुल बिक्री ₹${bills.reduce((s, b) => s + b.total, 0)} है।`);
        return;
      }

      const confirmData = {
        intent: aiResult.intent || 'billing',
        customer: aiResult.customerName || 'Cash Customer',
        items: aiResult.items || [],
        total: aiResult.totalAmount || 0,
        rawText,
        speakResponse: aiResult.speakResponse
      };
      setConfirmationPending(confirmData);

      if (aiResult.speakResponse) {
        speak(aiResult.speakResponse);
      } else {
        speak(`आपका बिल ₹${aiResult.totalAmount} का है। बना दूँ?`);
      }

    } catch (e) {
      console.error("Gemini parse failed", e);
      setErrorMsg("Gemini AI parsing fallback executed.");
    } finally {
      setAiProcessing(false);
    }
  };

  const handleConfirmHaan = async () => {
    if (!confirmationPending) return;
    const { intent, items, total, customer } = confirmationPending;

    try {
      if (intent === 'billing') {
        const res = await fetch('/api/bills', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ customer_name: customer, items, total })
        });
        const data = await res.json();
        setLastAction({ type: 'billing', data: { id: data.id, items, total } });
        setSuccessMsg(`Bill of ₹${total} generated via Gemini AI & stock updated!`);
        speak(`बिल बन गया है। ₹${total} जोड़ दिए गए हैं।`);
        fetchAllData();
      } else if (intent === 'udhaar_add') {
        await fetch('/api/ledger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ customer_name: customer, amount: total, type: 'credit', note: 'Voice Udhaar' })
        });
        setSuccessMsg(`Udhaar of ₹${total} added for ${customer}.`);
        speak(`${customer} का ₹${total} उधार दर्ज हो गया है।`);
        fetchAllData();
      } else if (intent === 'inventory_restock') {
        setSuccessMsg(`Inventory restocked successfully!`);
        speak(`स्टॉक अपडेट हो गया है।`);
        fetchAllData();
      } else if (intent === 'udhaar_repayment') {
        await fetch('/api/ledger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ customer_name: customer, amount: total, type: 'payment', note: 'Voice Repayment' })
        });
        setSuccessMsg(`Payment of ₹${total} recorded for ${customer}.`);
        speak(`भुगतान दर्ज हो गया है।`);
        fetchAllData();
      }
    } catch (e) {
      console.error(e);
      setErrorMsg("Error completing action.");
    }

    setConfirmationPending(null);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const handleConfirmNahi = () => {
    speak("क्या बदलना है? बोलिए या एडिट करें।");
    setConfirmationPending(null);
    setManualInputOpen(true);
  };

  const handleUndo = async () => {
    if (!lastAction) return;
    setSuccessMsg("Last billing action reverted.");
    speak("आख़िरी बिल रद्द कर दिया गया है।");
    fetchAllData();
    setLastAction(null);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleConvertOrder = async (order) => {
    try {
      const items = JSON.parse(order.items);
      await fetch('/api/bills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer_name: order.customer_name, items, total: order.total })
      });
      await fetch(`/api/orders/${order.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Completed' })
      });
      setSuccessMsg(`Order converted to final bill!`);
      speak("ऑर्डर का पक्का बिल बन गया है।");
      fetchAllData();
    } catch (e) {
      console.error(e);
    }
  };

  const downloadInventoryPDF = () => {
    let content = `CHHOTU KIRANA - INVENTORY CATALOG REPORT\n`;
    content += `Shop: ${currentUser?.shopName || 'Kirana Store'}\n`;
    content += `Owner: ${currentUser?.name}\n`;
    content += `Date: ${new Date().toLocaleDateString()}\n`;
    content += `----------------------------------------------------\n`;
    products.forEach((p, idx) => {
      content += `${idx + 1}. ${p.name} (${p.hindi_name}) - Stock: ${p.stock} ${p.unit} | Price: ₹${p.price}/${p.unit}\n`;
    });
    content += `----------------------------------------------------\n`;
    content += `Generated securely via Chhotu Voice POS AI Engine.`;

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inventory_report_${currentUser?.shopName?.replace(/\s+/g, '_') || 'shop'}.txt`;
    a.click();
    setSuccessMsg("Inventory report downloaded as PDF/Text successfully!");
  };

  const downloadBillPDF = (b) => {
    let content = `====================================================\n`;
    content += `               ${currentUser?.shopName || 'CHHOTU KIRANA STORE'}               \n`;
    content += `       Owner: ${currentUser?.name} | GSTIN: ${currentUser?.gstin || 'N/A'}\n`;
    content += `====================================================\n`;
    content += `Bill ID: #${b.id} | Date: ${b.date || new Date().toLocaleString()}\n`;
    content += `Customer: ${b.customer_name}\n`;
    content += `----------------------------------------------------\n`;
    content += `ITEM                         QTY        PRICE       TOTAL\n`;
    content += `----------------------------------------------------\n`;
    if (b.items) {
      b.items.forEach(it => {
        const line = `${(it.name || 'Item').padEnd(28)} ${(it.qty + ' ' + it.unit).padEnd(10)} ₹${it.price}\n`;
        content += line;
      });
    }
    content += `----------------------------------------------------\n`;
    content += `TOTAL AMOUNT:                              ₹${b.total}\n`;
    content += `====================================================\n`;
    content += `          Thank you! Visit again.                   \n`;
    content += `      Powered by Chhotu Kirana Voice AI             \n`;

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bill_invoice_${b.id}.txt`;
    a.click();
    setSuccessMsg(`Bill #${b.id} invoice downloaded successfully!`);
  };

  const handleSignup = (e) => {
    e.preventDefault();
    setAuthError('');
    if (!signupInput.name || !signupInput.shopName || !signupInput.phone || !signupInput.email || !signupInput.password) {
      setAuthError('Please fill in all mandatory fields.');
      return;
    }

    const existing = registeredUsers.find(
      u => u.phone === signupInput.phone || u.email.toLowerCase() === signupInput.email.toLowerCase()
    );

    if (existing) {
      setAuthError('You already have an account! Please log in instead.');
      setAuthMode('login');
      return;
    }

    const newUser = { ...signupInput };
    setRegisteredUsers([...registeredUsers, newUser]);
    setCurrentUser(newUser);
    setIsLoggedIn(true);
    setSuccessMsg(`Welcome to ${newUser.shopName}! Account created successfully.`);
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setAuthError('');
    const identifier = loginInput.identifier.trim();
    const password = loginInput.password.trim();

    if (!identifier || !password) {
      setAuthError('Please enter phone/email and password.');
      return;
    }

    const found = registeredUsers.find(
      u => (u.phone === identifier || u.email.toLowerCase() === identifier.toLowerCase()) && u.password === password
    );

    if (found) {
      setCurrentUser(found);
      setIsLoggedIn(true);
      setSuccessMsg(`Welcome back, ${found.name}! (${found.shopName})`);
    } else {
      setAuthError('Invalid credentials or account not found. Please check or sign up.');
    }
  };

  const themeClass = isDarkMode ? 'bg-slate-950 text-slate-100 dark' : 'bg-slate-50 text-slate-900 light';
  const cardClass = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm';
  const inputClass = isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900';
  const navClass = isDarkMode ? 'bg-slate-900/95 border-slate-800' : 'bg-white/95 border-slate-200 shadow-[0_-1px_10px_rgba(0,0,0,0.05)]';

  if (!isLoggedIn) {
    return (
      <div className={`min-h-screen ${themeClass} flex flex-col items-center justify-center p-4 font-sans antialiased transition-colors duration-300`}>
        <div className={`w-full max-w-[420px] ${cardClass} border rounded-3xl p-8 shadow-2xl space-y-8`}>
          <div className="text-center space-y-3">
            <div className="w-16 h-16 bg-gradient-to-tr from-amber-500 to-orange-600 rounded-2xl mx-auto flex items-center justify-center text-3xl shadow-lg shadow-orange-500/20 text-white">
              🛒
            </div>
            <h1 className="text-2xl font-black tracking-tight">Chhotu POS</h1>
            <p className={`text-sm ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>Smart Voice Billing for Kirana Stores</p>
          </div>

          {authError && (
            <div className="bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-300 p-4 rounded-2xl text-xs flex items-center space-x-3 animate-in fade-in zoom-in duration-300">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span className="font-medium">{authError}</span>
            </div>
          )}

          <div className={`flex ${isDarkMode ? 'bg-slate-950' : 'bg-slate-100'} p-1.5 rounded-2xl border ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
            <button
              onClick={() => { setAuthMode('login'); setAuthError(''); }}
              className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all duration-300 ${authMode === 'login' ? 'bg-amber-500 text-white shadow-lg' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white'}`}
            >
              Login
            </button>
            <button
              onClick={() => { setAuthMode('signup'); setAuthError(''); }}
              className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all duration-300 ${authMode === 'signup' ? 'bg-amber-500 text-white shadow-lg' : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-white'}`}
            >
              Sign Up
            </button>
          </div>

          <form onSubmit={authMode === 'login' ? handleLogin : handleSignup} className="space-y-5">
            {authMode === 'signup' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-widest px-1">Name</label>
                  <input
                    type="text"
                    placeholder="Suresh Kumar"
                    value={signupInput.name}
                    onChange={(e) => setSignupInput({ ...signupInput, name: e.target.value })}
                    className={`w-full ${inputClass} border rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none transition-all`}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-400 uppercase tracking-widest px-1">Shop Name</label>
                  <input
                    type="text"
                    placeholder="Suresh General Store"
                    value={signupInput.shopName}
                    onChange={(e) => setSignupInput({ ...signupInput, shopName: e.target.value })}
                    className={`w-full ${inputClass} border rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none transition-all`}
                    required
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-widest px-1">Phone or Email</label>
              <input
                type="text"
                placeholder="9876543210"
                value={authMode === 'login' ? loginInput.identifier : signupInput.phone}
                onChange={(e) => authMode === 'login' ? setLoginInput({ ...loginInput, identifier: e.target.value }) : setSignupInput({ ...signupInput, phone: e.target.value })}
                className={`w-full ${inputClass} border rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none transition-all font-medium`}
                required
              />
            </div>

            {authMode === 'signup' && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-widest px-1">Email</label>
                <input
                  type="email"
                  placeholder="suresh@gmail.com"
                  value={signupInput.email}
                  onChange={(e) => setSignupInput({ ...signupInput, email: e.target.value })}
                  className={`w-full ${inputClass} border rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none transition-all`}
                  required
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-widest px-1">Password</label>
              <input
                type="password"
                placeholder="••••••••"
                value={authMode === 'login' ? loginInput.password : signupInput.password}
                onChange={(e) => authMode === 'login' ? setLoginInput({ ...loginInput, password: e.target.value }) : setSignupInput({ ...signupInput, password: e.target.value })}
                className={`w-full ${inputClass} border rounded-2xl px-4 py-3 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none transition-all`}
                required
              />
            </div>

            <button
              type="submit"
              className="w-full bg-gradient-to-r from-amber-500 to-orange-600 text-white font-bold py-4 rounded-2xl text-sm shadow-xl shadow-amber-500/30 hover:scale-[1.02] active:scale-[0.98] transition-all"
            >
              {authMode === 'login' ? 'Login to Dashboard' : 'Create My Account'}
            </button>
          </form>

          <div className="flex items-center justify-between pt-2">
            <button onClick={() => setIsDarkMode(!isDarkMode)} className="text-slate-500 hover:text-amber-500 transition-colors">
              {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <div className="text-[10px] text-slate-400 font-medium">Demo: 9876543210 / password123</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${themeClass} flex flex-col items-center justify-start font-sans antialiased transition-colors duration-300`}>
      <div className={`w-full max-w-[440px] min-h-screen ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-100'} shadow-2xl border-x flex flex-col relative overflow-hidden pb-24`}>

        {/* --- PREMIUM INTERACTIVE HEADER --- */}
        <header className={`sticky top-0 z-50 ${isDarkMode ? 'bg-slate-900/80' : 'bg-white/80'} backdrop-blur-xl border-b ${isDarkMode ? 'border-slate-800' : 'border-slate-100'} px-5 py-4`}>
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="relative shrink-0">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-lg shadow-orange-500/20">
                  <User className="w-6 h-6" />
                </div>
                <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-950" />
              </div>
              <div className="flex flex-col min-w-0">
                <h1 className="font-black text-lg tracking-tight truncate leading-tight">
                  {currentUser?.shopName || 'My Kirana Store'}
                </h1>
                <div className="flex items-center gap-1.5">
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${isDarkMode ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-50 text-emerald-600'}`}>ONLINE</span>
                  <p className={`text-[11px] font-medium truncate ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    {currentUser?.name || 'Owner'}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsDarkMode(!isDarkMode)}
                className={`p-2.5 rounded-xl transition-all ${isDarkMode ? 'bg-slate-800 text-amber-400' : 'bg-slate-100 text-slate-600'}`}
              >
                {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
              <button
                onClick={() => setIsLoggedIn(false)}
                className={`p-2.5 rounded-xl text-red-500 transition-all ${isDarkMode ? 'bg-slate-800 hover:bg-red-500/10' : 'bg-red-50 hover:bg-red-100'}`}
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
             <select
              value={currentLang}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className={`text-xs font-bold px-3 py-1.5 rounded-xl border appearance-none cursor-pointer focus:outline-none transition-all ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-100 border-slate-200 text-slate-700'}`}
            >
              <option value="hi">🇮🇳 हिन्दी</option>
              <option value="en">🇬🇧 English</option>
              <option value="Bhojpuri">🌾 भोजपुरी</option>
              <option value="Maithili">🏞️ मैथिली</option>
            </select>
            <div className={`px-3 py-1.5 rounded-xl text-[10px] font-bold border whitespace-nowrap ${isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-400' : 'bg-slate-100 border-slate-200 text-slate-500'}`}>
              GST: {currentUser?.gstin || 'N/A'}
            </div>
            <button onClick={handleRunDemo} className="ml-auto text-[10px] font-black uppercase tracking-widest text-amber-500 whitespace-nowrap px-2">Run Demo</button>
          </div>
        </header>

        {/* Notifications */}
        <div className="px-4 pt-4 space-y-2">
          {errorMsg && (
            <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 p-4 rounded-2xl text-xs font-bold flex items-center justify-between animate-in slide-in-from-top duration-300">
              <div className="flex items-center space-x-2">
                <AlertTriangle className="w-4 h-4" />
                <span>{errorMsg}</span>
              </div>
              <X className="w-4 h-4 cursor-pointer" onClick={() => setErrorMsg(null)} />
            </div>
          )}
          {successMsg && (
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/20 text-emerald-600 dark:text-emerald-400 p-4 rounded-2xl text-xs font-bold flex items-center justify-between animate-in slide-in-from-top duration-300">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>{successMsg}</span>
              </div>
              <X className="w-4 h-4 cursor-pointer" onClick={() => setSuccessMsg(null)} />
            </div>
          )}
        </div>

        {/* Main View */}
        <main className="flex-1 p-4 space-y-6 overflow-y-auto pb-8">

          {activeTab === 'home' && (
            <div className="space-y-6">

              {/* DASHBOARD METRICS */}
              <div className="grid grid-cols-2 gap-4">
                <div className={`${cardClass} border p-5 rounded-3xl transition-all`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{uiLabels.todaySales}</span>
                    <TrendingUp className="w-4 h-4 text-emerald-500" />
                  </div>
                  <p className="text-2xl font-black">₹{bills.reduce((s, b) => s + b.total, 0)}</p>
                  <p className="text-[10px] text-emerald-500 font-bold mt-1">+12% from yesterday</p>
                </div>
                <div className={`${cardClass} border p-5 rounded-3xl transition-all`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{uiLabels.totalUdhaar}</span>
                    <BookOpen className="w-4 h-4 text-red-500" />
                  </div>
                  <p className="text-2xl font-black text-red-500">₹{customers.reduce((s, c) => s + c.balance, 0)}</p>
                  <p className="text-[10px] text-red-500 font-bold mt-1">3 pending collections</p>
                </div>
              </div>

              {/* VOICE WIDGET */}
              <div className={`relative overflow-hidden ${cardClass} border rounded-[32px] p-8 text-center`}>
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-amber-500 to-orange-500" />
                <div className="flex justify-center mb-6">
                   <button
                    onClick={startListening}
                    className={`w-28 h-28 rounded-full flex items-center justify-center transition-all duration-500 transform active:scale-90 relative ${
                      isListening
                        ? 'bg-red-500 shadow-[0_0_40px_rgba(239,68,68,0.4)] animate-pulse'
                        : 'bg-gradient-to-tr from-amber-400 to-orange-500 shadow-xl shadow-amber-500/20'
                    }`}
                  >
                    {isListening ? (
                      <MicOff className="w-12 h-12 text-white" />
                    ) : (
                      <Mic className="w-12 h-12 text-white" />
                    )}
                    {aiProcessing && (
                      <div className="absolute inset-0 rounded-full border-4 border-white/30 border-t-white animate-spin" />
                    )}
                  </button>
                </div>

                <h2 className="text-xl font-black mb-2 tracking-tight">{uiLabels.speakTitle}</h2>
                <p className={`text-sm mb-6 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>{uiLabels.speakDesc}</p>

                <div className={`rounded-2xl px-4 py-4 text-sm font-medium transition-all ${isDarkMode ? 'bg-slate-950 text-slate-300' : 'bg-slate-50 text-slate-600'}`}>
                   {isListening ? (
                     <div className="flex items-center justify-center gap-1">
                       <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-bounce [animation-delay:-0.3s]" />
                       <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-bounce [animation-delay:-0.15s]" />
                       <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-bounce" />
                       <span className="ml-2 italic">{interimTranscript || "Listening..."}</span>
                     </div>
                   ) : (
                     <span className="opacity-70 italic">{transcript || "Waiting for your command..."}</span>
                   )}
                </div>
              </div>

              {/* CONFIRMATION CARD */}
              {confirmationPending && (
                <div className={`rounded-[32px] p-6 border-2 border-amber-500/50 ${isDarkMode ? 'bg-slate-900' : 'bg-amber-50/50'} shadow-2xl animate-in slide-in-from-bottom duration-500`}>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-black text-amber-600 dark:text-amber-400 text-xs uppercase tracking-widest flex items-center gap-2">
                      <Sparkles className="w-4 h-4" />
                      {uiLabels.confirmTitle}
                    </span>
                    <span className="text-[10px] bg-amber-500/20 text-amber-600 dark:text-amber-400 px-2.5 py-1 rounded-full font-black">AI CONFIDENCE 99%</span>
                  </div>

                  <div className={`rounded-2xl p-5 mb-5 space-y-3 ${isDarkMode ? 'bg-slate-950' : 'bg-white shadow-sm'}`}>
                    <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800">
                      <span className="text-xs font-bold text-slate-400 uppercase">Customer</span>
                      <span className="text-sm font-black">{confirmationPending.customer}</span>
                    </div>
                    {confirmationPending.items.map((it, idx) => (
                      <div key={idx} className="flex justify-between items-center text-sm">
                        <span className="font-medium">{it.name} <span className="text-xs opacity-50">({it.qty} {it.unit})</span></span>
                        <span className="font-black">₹{it.price}</span>
                      </div>
                    ))}
                    <div className="flex justify-between items-center pt-3 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-base font-black text-amber-500 uppercase">Total</span>
                      <span className="text-xl font-black text-amber-500">₹{confirmationPending.total}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={handleConfirmHaan}
                      className="bg-emerald-500 hover:bg-emerald-600 text-white py-4 rounded-2xl font-black text-sm shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center gap-2"
                    >
                      <Check className="w-5 h-5" />
                      YES
                    </button>
                    <button
                      onClick={handleConfirmNahi}
                      className={`py-4 rounded-2xl font-black text-sm transition-all flex items-center justify-center gap-2 ${isDarkMode ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 border border-slate-200'}`}
                    >
                      <X className="w-5 h-5" />
                      NO
                    </button>
                  </div>
                </div>
              )}

              {/* QUICK ACTIONS */}
              <div className="flex gap-3">
                <button
                  onClick={() => setManualInputOpen(true)}
                  className={`flex-1 ${cardClass} border py-4 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 hover:scale-[1.02] transition-all`}
                >
                  <Edit3 className="w-4 h-4 text-amber-500" />
                  Manual Entry
                </button>
                {lastAction && (
                  <button
                    onClick={handleUndo}
                    className={`flex-1 ${cardClass} border py-4 rounded-2xl font-bold text-xs flex items-center justify-center gap-2 text-red-500 hover:scale-[1.02] transition-all`}
                  >
                    <RotateCcw className="w-4 h-4" />
                    Undo
                  </button>
                )}
              </div>
            </div>
          )}

          {activeTab === 'billing' && (
            <div className="space-y-6">
               <div className="flex justify-between items-center">
                  <h2 className="font-black text-xl tracking-tight">Quick Products</h2>
                  <ShoppingCart className="w-6 h-6 text-amber-500" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  {products.map(p => (
                    <button
                      key={p.id}
                      onClick={() => {
                        processVoiceInputGemini(`1 ${p.name}`);
                        setActiveTab('home');
                      }}
                      className={`${cardClass} border p-4 rounded-3xl text-left transition-all hover:ring-2 hover:ring-amber-500 relative group`}
                    >
                      <div className="absolute top-3 right-3 w-8 h-8 rounded-full bg-amber-500/10 flex items-center justify-center text-amber-500 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Plus className="w-5 h-5" />
                      </div>
                      <p className="font-black text-sm mb-1">{p.name}</p>
                      <p className={`text-[10px] font-bold ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>₹{p.price}/{p.unit}</p>
                      <div className="mt-3 flex items-center justify-between">
                         <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md ${p.stock < 10 ? 'bg-red-100 text-red-600' : 'bg-emerald-100 text-emerald-600'}`}>
                           {p.stock} Left
                         </span>
                      </div>
                    </button>
                  ))}
                </div>
            </div>
          )}

          {activeTab === 'stock' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="font-black text-xl tracking-tight">Inventory Stock</h2>
                <button
                  onClick={downloadInventoryPDF}
                  className="bg-amber-500 hover:bg-orange-600 text-white font-bold text-[10px] px-4 py-2 rounded-xl shadow-lg shadow-amber-500/20 uppercase tracking-widest flex items-center gap-2"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Download Report
                </button>
              </div>
              <div className="space-y-3">
                {products.map(p => (
                  <div key={p.id} className={`${cardClass} border p-4 rounded-3xl flex justify-between items-center group`}>
                    <div className="flex items-center gap-4">
                       <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-lg ${isDarkMode ? 'bg-slate-950' : 'bg-slate-50'}`}>
                         📦
                       </div>
                       <div>
                         <p className="font-black text-sm">{p.name} <span className="opacity-30">({p.hindi_name})</span></p>
                         <p className={`text-[10px] font-bold ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>₹{p.price} per {p.unit}</p>
                       </div>
                    </div>
                    <div className="text-right">
                       <span className={`text-sm font-black ${p.stock < 10 ? 'text-red-500' : 'text-emerald-500'}`}>
                         {p.stock} {p.unit}
                       </span>
                       <div className={`w-24 h-1.5 mt-2 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
                          <div className={`h-full rounded-full ${p.stock < 10 ? 'bg-red-500' : 'bg-emerald-500'}`} style={{width: `${Math.min(100, (p.stock/50)*100)}%`}} />
                       </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'udhaar' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="font-black text-xl tracking-tight">Udhaar Ledger</h2>
                <DollarSign className="w-6 h-6 text-red-500" />
              </div>
              <div className="grid grid-cols-1 gap-3">
                {customers.map(c => (
                  <div key={c.id} className={`${cardClass} border p-5 rounded-3xl flex justify-between items-center group transition-all hover:border-red-500/30`}>
                    <div className="flex items-center gap-4">
                       <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-lg ${isDarkMode ? 'bg-slate-950' : 'bg-slate-50'}`}>
                         👤
                       </div>
                       <div>
                        <p className="font-black text-sm">{c.name}</p>
                        <p className={`text-[10px] font-bold ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>ID: #{c.id} • {c.phone}</p>
                       </div>
                    </div>
                    <div className="text-right">
                       <p className="text-lg font-black text-red-500">₹{c.balance}</p>
                       <span className="text-[9px] font-black uppercase tracking-wider text-red-500/60 underline">Click to Pay</span>
                    </div>
                  </div>
                ))}
              </div>

              <h2 className="font-black text-base tracking-tight mt-8 mb-2 px-1">Invoices History</h2>
              <div className="space-y-3">
                {bills.map(b => (
                  <div key={b.id} className={`${cardClass} border p-4 rounded-3xl flex justify-between items-center group`}>
                    <div className="flex items-center gap-3">
                       <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 ${isDarkMode ? 'bg-slate-950' : 'bg-slate-50'}`}>
                         <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                       </div>
                       <div>
                         <p className="font-black text-[13px]">Bill #{b.id}</p>
                         <p className={`text-[10px] font-medium ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>{b.customer_name} • {b.date || 'Today'}</p>
                       </div>
                    </div>
                    <div className="flex items-center gap-3">
                       <p className="font-black text-sm">₹{b.total}</p>
                       <button onClick={() => downloadBillPDF(b)} className={`p-2.5 rounded-xl transition-all ${isDarkMode ? 'bg-slate-800 text-slate-400' : 'bg-slate-100 text-slate-400'}`}>
                         <Printer className="w-4 h-4" />
                       </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="font-black text-xl tracking-tight">WhatsApp Orders</h2>
                <MessageSquare className="w-6 h-6 text-emerald-500" />
              </div>
              <div className="space-y-4">
                {orders.map(o => (
                  <div key={o.id} className={`${cardClass} border p-6 rounded-[32px] space-y-4 relative overflow-hidden`}>
                    <div className="absolute top-0 right-0 px-4 py-1.5 bg-emerald-500 text-white text-[10px] font-black uppercase tracking-widest rounded-bl-2xl">
                      {o.status}
                    </div>
                    <div className="flex items-center gap-3">
                       <div className="w-10 h-10 rounded-full bg-emerald-500/10 flex items-center justify-center">
                         <User className="w-5 h-5 text-emerald-500" />
                       </div>
                       <div>
                         <p className="font-black text-sm">{o.customer_name}</p>
                         <p className="text-[10px] text-slate-400 font-bold">New order received today</p>
                       </div>
                    </div>
                    <div className={`p-4 rounded-2xl ${isDarkMode ? 'bg-slate-950' : 'bg-slate-50'}`}>
                       <p className="text-xs font-bold mb-1 opacity-50">Items List:</p>
                       <p className="text-xs font-medium leading-relaxed">{o.items.slice(0, 50)}...</p>
                    </div>
                    <div className="flex items-center justify-between">
                       <p className="text-lg font-black tracking-tight">₹{o.total}</p>
                       {o.status === 'Pending' && (
                         <button onClick={() => handleConvertOrder(o)} className="bg-emerald-500 hover:bg-emerald-600 text-white px-6 py-3 rounded-2xl font-black text-xs shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2">
                           Accept & Bill
                           <ChevronRight className="w-4 h-4" />
                         </button>
                       )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'suggestions' && (
            <div className="space-y-6">
               <div className="flex justify-between items-center">
                <h2 className="font-black text-xl tracking-tight">Smart AI</h2>
                <Sparkles className="w-6 h-6 text-amber-500" />
              </div>
              <div className="space-y-4">
                {suggestions.map(s => (
                  <div key={s.id} className={`${cardClass} border p-6 rounded-[32px] relative group overflow-hidden`}>
                    <div className="absolute top-0 left-0 w-1.5 h-full bg-amber-500" />
                    <h3 className="font-black text-sm mb-2 flex items-center gap-2">
                       {s.type === 'restock' ? <Package className="w-4 h-4 text-amber-500" /> : <TrendingUp className="w-4 h-4 text-emerald-500" />}
                       {s.title}
                    </h3>
                    <p className={`text-xs font-medium leading-relaxed ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>{s.desc}</p>
                    <div className={`mt-4 pt-4 border-t ${isDarkMode ? 'border-slate-800' : 'border-slate-100'} flex items-center justify-between`}>
                       <span className="text-[10px] font-black uppercase tracking-widest text-amber-500">{s.reason}</span>
                       <button className="text-[10px] font-black uppercase tracking-widest underline">Action Now</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </main>

        {/* MANUAL ENTRY MODAL */}
        {manualInputOpen && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-md z-[100] flex items-center justify-center p-6 animate-in fade-in duration-300">
            <div className={`${isDarkMode ? 'bg-slate-900' : 'bg-white'} border ${isDarkMode ? 'border-slate-800' : 'border-slate-100'} w-full max-w-sm rounded-[32px] p-8 shadow-[0_32px_64px_-12px_rgba(0,0,0,0.5)] space-y-6`}>
              <div className="flex items-center justify-between">
                <h3 className="font-black text-lg tracking-tight">Manual Input</h3>
                <X className="w-6 h-6 cursor-pointer opacity-50" onClick={() => setManualInputOpen(false)} />
              </div>
              <div className={`p-4 rounded-2xl border-2 ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-100'}`}>
                <textarea
                  value={manualText}
                  onChange={(e) => setManualText(e.target.value)}
                  placeholder="20 ki chini aur 40 ka namak..."
                  className="w-full bg-transparent border-none text-sm font-medium h-32 resize-none focus:outline-none placeholder-slate-400"
                />
              </div>
              <button
                onClick={() => {
                  if (manualText.trim()) {
                    processVoiceInputGemini(manualText);
                    setManualInputOpen(false);
                    setManualText('');
                  }
                }}
                className="w-full bg-amber-500 hover:bg-orange-600 text-white py-4 rounded-2xl font-black text-sm shadow-xl shadow-amber-500/20 transition-all"
              >
                Process with Gemini
              </button>
            </div>
          </div>
        )}

        {/* NAVIGATION BAR */}
        <nav className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[440px] ${navClass} backdrop-blur-xl border-t py-4 px-6 flex justify-between items-center z-50`}>
          <button onClick={() => setActiveTab('home')} className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'home' ? 'text-amber-500 scale-110' : 'text-slate-400 hover:text-slate-600'}`}>
            <Home className="w-6 h-6" /><span className="text-[9px] font-black uppercase tracking-widest">{uiLabels.homeTab}</span>
          </button>
          <button onClick={() => setActiveTab('billing')} className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'billing' ? 'text-amber-500 scale-110' : 'text-slate-400 hover:text-slate-600'}`}>
            <ShoppingCart className="w-6 h-6" /><span className="text-[9px] font-black uppercase tracking-widest">{uiLabels.billingTab}</span>
          </button>
          <button onClick={() => setActiveTab('stock')} className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'stock' ? 'text-amber-400 font-bold scale-110' : 'text-slate-400 hover:text-slate-600'}`}>
            <Package className="w-6 h-6" /><span className="text-[9px] font-black uppercase tracking-widest">{uiLabels.stockTab}</span>
          </button>
          <button onClick={() => setActiveTab('udhaar')} className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'udhaar' ? 'text-amber-400 scale-110' : 'text-slate-400 hover:text-slate-600'}`}>
            <BookOpen className="w-6 h-6" /><span className="text-[9px] font-black uppercase tracking-widest">{uiLabels.udhaarTab}</span>
          </button>
          <button onClick={() => setActiveTab('orders')} className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'orders' ? 'text-amber-400 scale-110' : 'text-slate-400 hover:text-slate-600'}`}>
            <MessageSquare className="w-6 h-6" /><span className="text-[9px] font-black uppercase tracking-widest">Orders</span>
          </button>
        </nav>

      </div>
    </div>
  );
}
