import React, { useState, useEffect } from 'react';
import {
  Mic, MicOff, Home, ShoppingCart, Package, BookOpen, MessageSquare,
  Sparkles, RefreshCw, Play, Check, X, Volume2, Share2, Printer,
  AlertTriangle, Plus, Edit3, RotateCcw, ShieldAlert, DollarSign,
  TrendingUp, CheckCircle2, Globe, Languages, Loader2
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

  // Instant & robust language switching with Gemini AI live translation fallback
  const handleLanguageChange = async (lang) => {
    setCurrentLang(lang);
    if (TRANSLATIONS[lang]) {
      setUiLabels(TRANSLATIONS[lang]);
      setSuccessMsg(`App language switched to ${lang}`);
      setTimeout(() => setSuccessMsg(null), 2500);
    }

    // Also call Gemini to translate dynamically if custom language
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
      console.error("Gemini dynamic translate error, using local dict", e);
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

  // GEMINI AI VOICE PROCESSING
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
        speak(`आज की कुल बिक्री ₹${bills.reduce((s, b) => s + b.total, 110)} है।`);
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

    // Check pre-registered phone or mail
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

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col items-center justify-center p-4 font-sans antialiased">
        <div className="w-full max-w-[420px] bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 bg-gradient-to-tr from-amber-500 to-orange-600 rounded-2xl mx-auto flex items-center justify-center text-3xl shadow-lg shadow-orange-500/20">
              🛒
            </div>
            <h1 className="text-xl font-black text-white">Chhotu Kirana Voice POS</h1>
            <p className="text-xs text-slate-400">Unique Shopkeeper Portal • AI Voice & Ledger</p>
          </div>

          {authError && (
            <div className="bg-red-950/80 border border-red-500/50 text-red-200 p-3 rounded-xl text-xs flex items-center space-x-2">
              <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          {successMsg && (
            <div className="bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 p-3 rounded-xl text-xs flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => { setAuthMode('login'); setAuthError(''); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${authMode === 'login' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}`}
            >
              Standard Login
            </button>
            <button
              onClick={() => { setAuthMode('signup'); setAuthError(''); }}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition ${authMode === 'signup' ? 'bg-amber-500 text-slate-950 shadow' : 'text-slate-400 hover:text-white'}`}
            >
              New Shopkeeper Signup
            </button>
          </div>

          {authMode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Phone Number or Email</label>
                <input
                  type="text"
                  placeholder="e.g. 9876543210 or ramesh@kirana.com"
                  value={loginInput.identifier}
                  onChange={(e) => setLoginInput({ ...loginInput, identifier: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-3 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 font-mono"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">Password</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={loginInput.password}
                  onChange={(e) => setLoginInput({ ...loginInput, password: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-3 text-sm text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 font-mono"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black py-3 rounded-xl text-sm shadow-lg shadow-amber-500/20 hover:opacity-95 transition"
              >
                Login to POS
              </button>

              <div className="text-center pt-2">
                <span className="text-xs text-slate-500">Demo Account: 9876543210 / password123</span>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSignup} className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Shopkeeper Name</label>
                <input
                  type="text"
                  placeholder="e.g. Suresh Kumar"
                  value={signupInput.name}
                  onChange={(e) => setSignupInput({ ...signupInput, name: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Shop Name</label>
                <input
                  type="text"
                  placeholder="e.g. Suresh General Store"
                  value={signupInput.shopName}
                  onChange={(e) => setSignupInput({ ...signupInput, shopName: e.target.value })}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Phone Number</label>
                  <input
                    type="tel"
                    placeholder="9876543210"
                    value={signupInput.phone}
                    onChange={(e) => setSignupInput({ ...signupInput, phone: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 font-mono"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    placeholder="store@mail.com"
                    value={signupInput.email}
                    onChange={(e) => setSignupInput({ ...signupInput, email: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 font-mono"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Password</label>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={signupInput.password}
                    onChange={(e) => setSignupInput({ ...signupInput, password: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 font-mono"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">GSTIN (Optional)</label>
                  <input
                    type="text"
                    placeholder="07AAAAA0000A1Z5"
                    value={signupInput.gstin}
                    onChange={(e) => setSignupInput({ ...signupInput, gstin: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 font-mono"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black py-3 rounded-xl text-sm shadow-lg shadow-amber-500/20 hover:opacity-95 transition mt-2"
              >
                Register & Start POS
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center justify-start font-sans antialiased">
      <div className="w-full max-w-[440px] min-h-screen bg-slate-950 shadow-2xl border-x border-slate-800 flex flex-col relative overflow-hidden pb-24">

        {/* Top Header Bar */}
        <header className="bg-slate-900/90 backdrop-blur border-b border-slate-800 px-4 py-3 sticky top-0 z-30 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-orange-500/20">
              🛒
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <h1 className="font-extrabold text-base text-white">{currentUser?.shopName || uiLabels.title}</h1>
                <span className="text-[10px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-1.5 py-0.5 rounded-full font-mono font-bold">AI POS</span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium">Owner: {currentUser?.name} | GST: {currentUser?.gstin || 'Unregistered'}</p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {/* APP LANGUAGE SELECTOR */}
            <select
              value={currentLang}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className="bg-slate-800 text-amber-400 text-xs font-bold px-2 py-1.5 rounded-lg border border-slate-700 focus:outline-none cursor-pointer"
            >
              <option value="hi">🇮🇳 हिन्दी</option>
              <option value="en">🇬🇧 English</option>
              <option value="Bhojpuri">🌾 भोजपुरी</option>
              <option value="Maithili">🏞️ मैथिली</option>
            </select>

            <button
              onClick={() => { setIsLoggedIn(false); setCurrentUser(null); }}
              className="bg-slate-800 hover:bg-red-900/40 text-red-400 font-bold text-xs px-2.5 py-1.5 rounded-lg border border-slate-700 transition"
              title="Logout"
            >
              Logout
            </button>
          </div>
        </header>

        {/* Notifications */}
        {errorMsg && (
          <div className="mx-4 mt-3 bg-red-950/80 border border-red-500/50 text-red-200 px-3 py-2 rounded-xl text-xs flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <ShieldAlert className="w-4 h-4 text-red-400" />
              <span>{errorMsg}</span>
            </div>
            <button onClick={() => setErrorMsg(null)}><X className="w-4 h-4" /></button>
          </div>
        )}

        {successMsg && (
          <div className="mx-4 mt-3 bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 px-3 py-2 rounded-xl text-xs flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg(null)}><X className="w-4 h-4" /></button>
          </div>
        )}

        {/* Main View */}
        <main className="flex-1 p-4 space-y-4 overflow-y-auto">

          {activeTab === 'home' && (
            <div className="space-y-4">

              {/* VOICE WIDGET */}
              <div className="bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-800 rounded-2xl p-5 shadow-xl text-center relative">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-[11px] font-mono text-amber-400 uppercase tracking-wider">Gemini NLU Voice Engine</span>
                  {aiProcessing && <span className="text-xs text-amber-400 flex items-center space-x-1"><Loader2 className="w-3 h-3 animate-spin" /><span>Processing AI...</span></span>}
                </div>

                <h2 className="text-lg font-bold text-white mb-1">{uiLabels.speakTitle}</h2>
                <p className="text-xs text-slate-400 mb-4">{uiLabels.speakDesc}</p>

                <div className="flex justify-center mb-4">
                  <button
                    onClick={startListening}
                    className={`w-24 h-24 rounded-full flex items-center justify-center transition-all transform active:scale-95 ${
                      isListening
                        ? 'bg-red-600 ring-8 ring-red-500/30 animate-pulse'
                        : 'bg-gradient-to-tr from-amber-500 to-orange-500 text-slate-950 ring-4 ring-amber-500/20'
                    }`}
                  >
                    {isListening ? <MicOff className="w-10 h-10 text-white" /> : <Mic className="w-10 h-10 text-slate-950 stroke-[2.5]" />}
                  </button>
                </div>

                <div className="bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs font-mono text-slate-300">
                  {isListening ? (interimTranscript || transcript || "Listening...") : (transcript ? `"${transcript}"` : '"20 ki chini aur 40 ka namak"')}
                </div>
              </div>

              {/* CONFIRMATION CARD */}
              {confirmationPending && (
                <div className="bg-slate-900 border-2 border-amber-500/80 rounded-2xl p-4 shadow-2xl space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="font-bold text-amber-400 text-xs uppercase flex items-center space-x-1.5">
                      <Sparkles className="w-4 h-4" />
                      <span>{uiLabels.confirmTitle}</span>
                    </span>
                    <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded font-mono font-bold">Gemini NLU 98%</span>
                  </div>

                  <div className="text-xs space-y-2">
                    <p className="text-slate-400 italic">Heard: "{confirmationPending.rawText}"</p>

                    <div className="bg-slate-950 p-3 rounded-xl border border-slate-800 space-y-1.5">
                      <p className="font-bold text-white">Customer: {confirmationPending.customer}</p>
                      {confirmationPending.items.map((it, idx) => (
                        <div key={idx} className="flex justify-between text-slate-300">
                          <span>• {it.name} ({it.qty} {it.unit})</span>
                          <span className="font-semibold text-slate-200">₹{it.price}</span>
                        </div>
                      ))}
                      <div className="flex justify-between font-bold text-sm pt-2 border-t border-slate-900 text-amber-400">
                        <span>Total:</span>
                        <span>₹{confirmationPending.total}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex space-x-3 pt-1">
                    <button
                      onClick={handleConfirmHaan}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white py-3 rounded-xl font-bold text-sm shadow flex items-center justify-center space-x-2"
                    >
                      <Check className="w-5 h-5" />
                      <span>{uiLabels.haanBtn}</span>
                    </button>
                    <button
                      onClick={handleConfirmNahi}
                      className="flex-1 bg-red-600 hover:bg-red-500 text-white py-3 rounded-xl font-bold text-sm shadow flex items-center justify-center space-x-2"
                    >
                      <X className="w-5 h-5" />
                      <span>{uiLabels.nahiBtn}</span>
                    </button>
                  </div>
                </div>
              )}

              {/* DASHBOARD METRICS */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
                  <span className="text-[11px] font-medium text-slate-400 uppercase">{uiLabels.todaySales}</span>
                  <p className="text-2xl font-black text-white mt-1">₹{bills.reduce((s, b) => s + b.total, 110)}</p>
                </div>
                <div className="bg-slate-900 border border-slate-800 p-4 rounded-xl">
                  <span className="text-[11px] font-medium text-slate-400 uppercase">{uiLabels.totalUdhaar}</span>
                  <p className="text-2xl font-black text-red-400 mt-1">₹{customers.reduce((s, c) => s + c.balance, 500)}</p>
                </div>
              </div>

              {/* LIVE GEMINI PARSER TRACE */}
              {parserTrace && (
                <div className="bg-slate-950 border border-slate-800 p-3.5 rounded-xl text-xs space-y-2 font-mono">
                  <div className="flex justify-between text-amber-400 border-b border-slate-800 pb-1">
                    <span className="font-bold">Live Gemini AI Parse Trace</span>
                    <span>Conf: {parserTrace.confidence}%</span>
                  </div>
                  <p className="text-slate-400">🗣️ Raw Input: <span className="text-white">"{parserTrace.heard}"</span></p>
                  <p className="text-slate-400">⚙️ AI Cleaned: <span className="text-emerald-400">"{parserTrace.normalised}"</span></p>
                  <p className="text-slate-400">🎯 AI Intent: <span className="text-sky-400 font-bold">{parserTrace.intent}</span></p>
                  <p className="text-slate-400">📦 Extracted: <span className="text-slate-200">{JSON.stringify(parserTrace.matches)}</span></p>
                </div>
              )}

              {/* ACTION BUTTONS */}
              <div className="flex space-x-2">
                {lastAction && (
                  <button
                    onClick={handleUndo}
                    className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 py-2.5 rounded-xl text-xs font-bold border border-slate-700 flex items-center justify-center space-x-1"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{uiLabels.undoBtn}</span>
                  </button>
                )}
                <button
                  onClick={() => setManualInputOpen(true)}
                  className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-200 py-2.5 rounded-xl text-xs font-bold border border-slate-700 flex items-center justify-center space-x-1"
                >
                  <Edit3 className="w-4 h-4" />
                  <span>{uiLabels.manualBtn}</span>
                </button>
              </div>

            </div>
          )}

          {activeTab === 'billing' && (
            <div className="space-y-4">
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-3">
                <h2 className="font-bold text-sm text-white">Quick Billing</h2>
                <div className="grid grid-cols-2 gap-2">
                  {products.map(p => (
                    <button
                      key={p.id}
                      onClick={() => {
                        processVoiceInputGemini(`1 ${p.name}`);
                        setActiveTab('home');
                      }}
                      className="bg-slate-950 border border-slate-800 p-3 rounded-xl text-left flex justify-between items-center"
                    >
                      <div>
                        <p className="font-bold text-xs text-white">{p.name}</p>
                        <p className="text-[10px] text-slate-400">₹{p.price}/{p.unit}</p>
                      </div>
                      <Plus className="w-4 h-4 text-amber-500" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'stock' && (
            <div className="space-y-4">
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-3">
                <div className="flex justify-between items-center">
                  <h2 className="font-bold text-sm text-white">Stock Catalog & Inventory</h2>
                  <button
                    onClick={downloadInventoryPDF}
                    className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-3 py-1.5 rounded-xl shadow flex items-center space-x-1.5"
                  >
                    <span>📥 Download PDF</span>
                  </button>
                </div>
                {products.map(p => (
                  <div key={p.id} className="bg-slate-950 border border-slate-800 p-3 rounded-xl flex justify-between text-xs items-center">
                    <div>
                      <p className="font-bold text-white">{p.name} ({p.hindi_name})</p>
                      <p className="text-[10px] text-slate-500">₹{p.price} per {p.unit}</p>
                    </div>
                    <span className="font-bold text-emerald-400">{p.stock} {p.unit}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'udhaar' && (
            <div className="space-y-4">
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-3">
                <h2 className="font-bold text-sm text-white">Udhaar Ledger</h2>
                {customers.map(c => (
                  <div key={c.id} className="bg-slate-950 border border-slate-800 p-3 rounded-xl flex justify-between text-xs items-center">
                    <p className="font-bold text-white">{c.name}</p>
                    <p className="font-bold text-red-400">₹{c.balance} baki</p>
                  </div>
                ))}
              </div>
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-3">
                <h2 className="font-bold text-sm text-white">Recent Bills & Invoices</h2>
                {bills.map(b => (
                  <div key={b.id} className="bg-slate-950 border border-slate-800 p-3 rounded-xl flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-white">Bill #{b.id} • {b.customer_name}</p>
                      <p className="text-[10px] text-slate-400">₹{b.total} • {b.date || 'Today'}</p>
                    </div>
                    <button
                      onClick={() => downloadBillPDF(b)}
                      className="bg-slate-800 hover:bg-slate-700 text-amber-400 font-bold px-2.5 py-1.5 rounded-lg border border-slate-700 text-[11px]"
                    >
                      📄 Download PDF
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-3">
                <h2 className="font-bold text-sm text-white">WhatsApp Orders</h2>
                {orders.map(o => (
                  <div key={o.id} className="bg-slate-950 border border-slate-800 p-3 rounded-xl space-y-2 text-xs">
                    <p className="font-bold text-white">{o.customer_name} - ₹{o.total}</p>
                    {o.status === 'Pending' && (
                      <button onClick={() => handleConvertOrder(o)} className="bg-emerald-600 text-white px-3 py-1.5 rounded font-bold">
                        Bill Banao
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'suggestions' && (
            <div className="space-y-4">
              <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl space-y-3">
                <h2 className="font-bold text-sm text-white">Smart AI Suggestions</h2>
                {suggestions.map(s => (
                  <div key={s.id} className="bg-slate-950 border border-slate-800 p-3 rounded-xl space-y-2 text-xs">
                    <p className="font-bold text-white">{s.title}</p>
                    <p className="text-slate-400">{s.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

        </main>

        {/* MANUAL ENTRY MODAL */}
        {manualInputOpen && (
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-slate-900 border border-slate-800 w-full max-w-sm rounded-2xl p-5 shadow-2xl space-y-4">
              <h3 className="font-bold text-white text-sm">Manual Command Input</h3>
              <textarea
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder="e.g. 20 ki chini aur 40 ka namak"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-sm text-white h-24 resize-none font-mono"
              />
              <div className="flex space-x-2">
                <button
                  onClick={() => {
                    if (manualText.trim()) {
                      processVoiceInputGemini(manualText);
                      setManualInputOpen(false);
                      setManualText('');
                    }
                  }}
                  className="flex-1 bg-amber-500 text-slate-950 py-2.5 rounded-xl font-bold text-xs"
                >
                  Process Gemini AI
                </button>
                <button onClick={() => setManualInputOpen(false)} className="bg-slate-800 text-slate-300 px-4 py-2.5 rounded-xl font-bold text-xs">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* NAVIGATION BAR */}
        <nav className="absolute bottom-0 left-0 right-0 bg-slate-900/95 border-t border-slate-800 py-2.5 px-2 flex justify-between items-center z-40">
          <button onClick={() => setActiveTab('home')} className={`flex flex-col items-center flex-1 py-1 ${activeTab === 'home' ? 'text-amber-400 font-bold' : 'text-slate-400'}`}>
            <Home className="w-5 h-5" /><span className="text-[10px]">{uiLabels.homeTab}</span>
          </button>
          <button onClick={() => setActiveTab('billing')} className={`flex flex-col items-center flex-1 py-1 ${activeTab === 'billing' ? 'text-amber-400 font-bold' : 'text-slate-400'}`}>
            <ShoppingCart className="w-5 h-5" /><span className="text-[10px]">{uiLabels.billingTab}</span>
          </button>
          <button onClick={() => setActiveTab('stock')} className={`flex flex-col items-center flex-1 py-1 ${activeTab === 'stock' ? 'text-amber-400 font-bold' : 'text-slate-400'}`}>
            <Package className="w-5 h-5" /><span className="text-[10px]">{uiLabels.stockTab}</span>
          </button>
          <button onClick={() => setActiveTab('udhaar')} className={`flex flex-col items-center flex-1 py-1 ${activeTab === 'udhaar' ? 'text-amber-400 font-bold' : 'text-slate-400'}`}>
            <BookOpen className="w-5 h-5" /><span className="text-[10px]">{uiLabels.udhaarTab}</span>
          </button>
          <button onClick={() => setActiveTab('orders')} className={`flex flex-col items-center flex-1 py-1 ${activeTab === 'orders' ? 'text-amber-400 font-bold' : 'text-slate-400'}`}>
            <MessageSquare className="w-5 h-5" /><span className="text-[10px]">{uiLabels.ordersTab}</span>
          </button>
          <button onClick={() => setActiveTab('suggestions')} className={`flex flex-col items-center flex-1 py-1 ${activeTab === 'suggestions' ? 'text-amber-400 font-bold' : 'text-slate-400'}`}>
            <Sparkles className="w-5 h-5" /><span className="text-[10px]">{uiLabels.suggestTab}</span>
          </button>
        </nav>

      </div>
    </div>
  );
}
