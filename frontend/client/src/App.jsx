import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Mic, MicOff, Home, ShoppingCart, Package, BookOpen,
  Sparkles, RefreshCw, X, AlertTriangle, Plus, Minus,
  RotateCcw, TrendingUp, CheckCircle2, Loader2, Moon, Sun,
  LogOut, FileText, User, Volume2, VolumeX, CloudOff
} from 'lucide-react';
import { TRANSLATIONS } from './data/translations';
import {
  DEFAULT_USER, deriveShopId, daysUntil,
  getMockProducts, getMockCustomers, getMockLedger, getMockOrders,
  loadStorage, saveStorage
} from './data/mockData';
import { parseVoiceLocally } from './utils/voiceParser';
import { getSyncQueue, enqueueSync, flushSyncQueue } from './utils/offlineSync';
import {
  parseBillItems, exportBillPdf, exportAllBillsPdf, exportInventoryPdf,
  exportDayEndPdf, exportBillsCsv, exportInventoryCsv, exportLedgerCsv,
  exportFullBackupJson, shareBillOnWhatsApp, shareUdhaarReminderOnWhatsApp,
  shareDayEndSummaryOnWhatsApp
} from './utils/exportBill';
import AuthScreen from './components/AuthScreen';
import BillingTab from './components/BillingTab';
import StockTab from './components/StockTab';
import OrdersTab from './components/OrdersTab';
import UdhaarTab from './components/UdhaarTab';
import ProfileTab from './components/ProfileTab';
import CustomerOrderView from './components/CustomerOrderView';
import ReceiptModal from './components/ReceiptModal';

const SAMPLE_VOICE_CHIPS = [
  "2 kg sugar",
  "20 ki chini aur 40 ka namak",
  "Ramesh ke 200 udhaar",
  "Ramesh ne 150 diye",
  "stock dikhao"
];

async function sha256Hex(text) {
  try {
    if (window.crypto?.subtle) {
      const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // Fallback below
  }
  return `plain:${text}`;
}

export default function App() {
  const [isDarkMode, setIsDarkMode] = useState(() => loadStorage('chhotu_pos_dark', false));
  const [isMuted, setIsMuted] = useState(() => loadStorage('chhotu_pos_muted', false));
  const [registeredUsers, setRegisteredUsers] = useState(() => loadStorage('chhotu_pos_users', [DEFAULT_USER]));
  const [currentUser, setCurrentUser] = useState(() => loadStorage('chhotu_pos_session', null));
  const [isLoggedIn, setIsLoggedIn] = useState(() => Boolean(loadStorage('chhotu_pos_session', null)));

  const [authMode, setAuthMode] = useState('login');
  const [loginInput, setLoginInput] = useState({ identifier: '', password: '' });
  const [signupInput, setSignupInput] = useState({ name: '', shopName: '', email: '', phone: '', password: '', gstin: '', upiId: '' });
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState('home');
  const [stockInitialFilter, setStockInitialFilter] = useState('All');
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [currentLang, setCurrentLang] = useState(() => loadStorage('chhotu_pos_lang', 'hi'));
  const uiLabels = TRANSLATIONS[currentLang] || TRANSLATIONS.hi;

  const urlOrderShopId = useMemo(() => new URLSearchParams(window.location.search).get('order'), []);
  const [customerOrderPreview, setCustomerOrderPreview] = useState(Boolean(urlOrderShopId));

  const shopId = useMemo(() => urlOrderShopId || deriveShopId(currentUser), [urlOrderShopId, currentUser]);
  const storageKey = (name) => `chhotu_pos_${shopId}_${name}`;

  // Store Data State
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [bills, setBills] = useState([]);
  const [orders, setOrders] = useState([]);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);

  // Cart, Discount, GST, Receipt & Udhaar Forms
  const [cart, setCart] = useState([]);
  const [inventorySearch, setInventorySearch] = useState('');
  const [orderCustomer, setOrderCustomer] = useState('Cash Customer');
  const [paymentMode, setPaymentMode] = useState('cash');
  const [discountInput, setDiscountInput] = useState('');
  const [discountMode, setDiscountMode] = useState('flat');
  const [gstRate, setGstRate] = useState(0);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [udhaarForm, setUdhaarForm] = useState({ customerName: '', amount: '', type: 'credit', note: '' });
  const [previewBill, setPreviewBill] = useState(null);

  // Voice & Undo State
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [aiProcessing, setAiProcessing] = useState(false);
  const [confirmationPending, setConfirmationPending] = useState(null);
  const [lastAction, setLastAction] = useState(null);
  const [manualInputOpen, setManualInputOpen] = useState(false);
  const [manualText, setManualText] = useState('');
  const recognitionRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => { saveStorage('chhotu_pos_dark', isDarkMode); }, [isDarkMode]);
  useEffect(() => { saveStorage('chhotu_pos_muted', isMuted); }, [isMuted]);
  useEffect(() => { saveStorage('chhotu_pos_lang', currentLang); }, [currentLang]);
  useEffect(() => { saveStorage('chhotu_pos_users', registeredUsers); }, [registeredUsers]);
  useEffect(() => { saveStorage('chhotu_pos_session', isLoggedIn ? currentUser : null); }, [isLoggedIn, currentUser]);

  useEffect(() => {
    if (!isLoggedIn && !urlOrderShopId) return;
    const cachedProducts = loadStorage(storageKey('products'), null);
    const cachedCustomers = loadStorage(storageKey('customers'), null);
    const cachedLedger = loadStorage(storageKey('ledger'), null);
    const cachedBills = loadStorage(storageKey('bills'), null);
    const cachedOrders = loadStorage(storageKey('orders'), null);

    setProducts(Array.isArray(cachedProducts) && cachedProducts.length > 0 ? cachedProducts : getMockProducts());
    setCustomers(Array.isArray(cachedCustomers) && cachedCustomers.length > 0 ? cachedCustomers : getMockCustomers());
    setLedger(Array.isArray(cachedLedger) ? cachedLedger : getMockLedger());
    setBills(Array.isArray(cachedBills) ? cachedBills : []);
    setOrders(Array.isArray(cachedOrders) ? cachedOrders : getMockOrders());
    setPendingSyncCount(getSyncQueue(shopId).length);
    setCart([]);
    setLastAction(null);
    setConfirmationPending(null);

    fetchAllData(!cachedProducts);
  }, [isLoggedIn, shopId, urlOrderShopId]);

  useEffect(() => { if (isLoggedIn && products.length > 0) saveStorage(storageKey('products'), products); }, [products, isLoggedIn, shopId]);
  useEffect(() => { if (isLoggedIn && customers.length > 0) saveStorage(storageKey('customers'), customers); }, [customers, isLoggedIn, shopId]);
  useEffect(() => { if (isLoggedIn) saveStorage(storageKey('ledger'), ledger); }, [ledger, isLoggedIn, shopId]);
  useEffect(() => { if (isLoggedIn) saveStorage(storageKey('bills'), bills); }, [bills, isLoggedIn, shopId]);
  useEffect(() => { if (isLoggedIn) saveStorage(storageKey('orders'), orders); }, [orders, isLoggedIn, shopId]);

  // Auto-flush offline sync queue when browser returns online
  useEffect(() => {
    const handleOnline = async () => {
      const { flushed, remaining } = await flushSyncQueue(shopId);
      setPendingSyncCount(remaining.length);
      if (flushed > 0) notifySuccess(`Synced ${flushed} offline action(s) to server.`);
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [shopId]);

  // Global keyboard shortcuts (Space = mic, / = search, Enter = confirm pending)
  useEffect(() => {
    if (!isLoggedIn || customerOrderPreview) return;
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName?.toLowerCase();
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (e.key === '/' && !typing) {
        e.preventDefault();
        setActiveTab('billing');
        setTimeout(() => searchInputRef.current?.focus(), 60);
      } else if (e.code === 'Space' && !typing && activeTab === 'home' && !previewBill) {
        e.preventDefault();
        startListening();
      } else if (e.key === 'Enter' && !typing && confirmationPending) {
        e.preventDefault();
        handleConfirmHaan();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const fetchAllData = async (allowMockFallback = true) => {
    try {
      const qs = `?shop_id=${encodeURIComponent(shopId)}`;
      const [pRes, cRes, lRes, bRes, oRes] = await Promise.all([
        fetch(`/api/products${qs}`).then(r => r.json()).catch(() => []),
        fetch(`/api/customers${qs}`).then(r => r.json()).catch(() => []),
        fetch(`/api/ledger${qs}`).then(r => r.json()).catch(() => []),
        fetch(`/api/bills${qs}`).then(r => r.json()).catch(() => []),
        fetch(`/api/orders${qs}`).then(r => r.json()).catch(() => [])
      ]);
      if (Array.isArray(pRes) && pRes.length > 0 && allowMockFallback) setProducts(pRes);
      if (Array.isArray(cRes) && cRes.length > 0) setCustomers(cRes);
      if (Array.isArray(lRes) && lRes.length > 0) setLedger(lRes);
      if (Array.isArray(bRes) && bRes.length > 0) {
        setBills(bRes.map(b => ({ ...b, items: parseBillItems(b.items) })));
      }
      if (Array.isArray(oRes) && oRes.length > 0) setOrders(oRes);
    } catch (e) {
      console.error(e);
    }
  };

  const apiWriteOrQueue = async (url, method, body) => {
    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      const nextQueue = enqueueSync(shopId, { url, method, body });
      setPendingSyncCount(nextQueue.length);
      return null;
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const lowStockItems = useMemo(() => products.filter(p => Number(p.stock) < 10), [products]);
  const lowStockCount = lowStockItems.length;

  const dayEndSummary = useMemo(() => {
    const todaysBills = bills.filter(b => (b.date || b.created_at || todayStr).slice(0, 10) === todayStr);
    const salesTotal = Number(todaysBills.reduce((s, b) => s + Number(b.total || 0), 0).toFixed(2));
    let estCost = 0;
    todaysBills.forEach(b => {
      parseBillItems(b.items).forEach(it => {
        const prod = products.find(p => p.name === it.name);
        const unitCost = it.cost_price != null ? Number(it.cost_price) : (prod?.cost_price != null ? Number(prod.cost_price) : Number(it.price || 0) * 0.85 / Math.max(1, Number(it.qty || 1)));
        estCost += unitCost * Number(it.qty || 1);
      });
    });
    const estProfit = Number(Math.max(0, salesTotal - estCost).toFixed(2));
    const todaysLedger = ledger.filter(l => (l.created_at || todayStr).slice(0, 10) === todayStr);
    const creditToday = Number(todaysLedger.filter(l => l.type === 'credit').reduce((s, l) => s + Number(l.amount || 0), 0).toFixed(2));
    const collectedToday = Number(todaysLedger.filter(l => l.type === 'payment').reduce((s, l) => s + Number(l.amount || 0), 0).toFixed(2));
    const totalOutstanding = Number(customers.reduce((s, c) => s + Number(c.balance || 0), 0).toFixed(2));
    return {
      billCount: todaysBills.length,
      salesTotal,
      estProfit,
      creditToday,
      collectedToday,
      totalOutstanding
    };
  }, [bills, ledger, customers, products, todayStr]);

  const dynamicSuggestions = useMemo(() => {
    const list = [];
    lowStockItems.slice(0, 2).forEach(p => {
      list.push({
        id: `low-${p.id}`,
        type: 'restock',
        product: p,
        title: `${p.name} Low Stock`,
        desc: `Only ${p.stock} ${p.unit} remaining. Restock recommended.`
      });
    });

    const expiringSoon = products.filter(p => daysUntil(p.expiry) <= 45);
    if (expiringSoon.length > 0) {
      const ex = expiringSoon[0];
      list.push({
        id: `exp-${ex.id}`,
        type: 'expiry',
        title: `${ex.name} Expiring in ${daysUntil(ex.expiry)}d`,
        desc: `Clear ${ex.stock} ${ex.unit} (${ex.expiry}) with a quick bundle discount.`
      });
    }

    if (bills.length > 0) {
      const counts = {};
      bills.forEach(b => parseBillItems(b.items).forEach(it => {
        counts[it.name] = (counts[it.name] || 0) + Number(it.qty || 1);
      }));
      const topEntry = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
      if (topEntry) {
        list.push({
          id: 'top-seller',
          type: 'trend',
          title: `Top Seller: ${topEntry[0]}`,
          desc: `${topEntry[1]} units billed so far. Keep display stocked.`
        });
      }
    }

    if (list.length === 0) {
      list.push({
        id: 'healthy',
        type: 'trend',
        title: 'Inventory Levels Healthy',
        desc: `All ${products.length} items are well stocked and fresh.`
      });
    }
    return list;
  }, [products, lowStockItems, bills]);

  const notifySuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const speak = (text) => {
    if (isMuted) return;
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = currentLang === 'en' ? 'en-IN' : 'hi-IN';
      window.speechSynthesis.speak(utterance);
    }
  };

  const saveUndoSnapshot = (label, backendUndo = null) => {
    setLastAction({
      label,
      backendUndo,
      products: products.map(p => ({ ...p })),
      customers: customers.map(c => ({ ...c })),
      ledger: ledger.map(l => ({ ...l })),
      bills: bills.map(b => ({ ...b }))
    });
  };

  const handleUndo = async () => {
    if (!lastAction) return;
    setProducts(lastAction.products);
    setCustomers(lastAction.customers);
    setLedger(lastAction.ledger);
    setBills(lastAction.bills);
    if (lastAction.backendUndo?.url) {
      apiWriteOrQueue(lastAction.backendUndo.url, lastAction.backendUndo.method || 'DELETE', lastAction.backendUndo.body);
    }
    notifySuccess(`Undid: ${lastAction.label}`);
    speak("आख़िरी बदलाव वापस ले लिया गया है।");
    setLastAction(null);
  };

  const handleLanguageChange = (lang) => {
    setCurrentLang(lang);
    notifySuccess(`Language switched to ${lang}`);
  };

  const handleRunDemo = () => {
    const promptText = "20 ki chini aur 40 ka namak";
    speak("डिमोनस्ट्रेशन शुरू हो रहा है। 20 की चीनी और 40 का नमक।");
    setTranscript(promptText);
    processVoiceInput(promptText);
  };

  const handleResetDemo = () => {
    saveUndoSnapshot('Reset Demo');
    setProducts(getMockProducts());
    setCustomers(getMockCustomers());
    setLedger(getMockLedger());
    setBills([]);
    setOrders(getMockOrders());
    setCart([]);
    setConfirmationPending(null);
    setTranscript('');
    setInterimTranscript('');
    notifySuccess('Demo data reset to clean 20-item state.');
    speak("डेटा रीसेट हो गया है।");
  };

  const startListening = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setManualInputOpen(true); return; }
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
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

  const handleImmediateVoiceIntent = (result) => {
    if (result.intent === 'assistant_reply') {
      speak(result.speakResponse);
      notifySuccess(result.speakResponse);
      return true;
    }
    if (result.intent === 'unavailable') {
      const missingList = (result.unavailableItems || []).join(', ');
      const msg = missingList
        ? `Not available in inventory: ${missingList}`
        : result.speakResponse;
      setErrorMsg(msg);
      speak(result.speakResponse);
      return true;
    }
    if (result.intent === 'unknown') {
      setErrorMsg(result.speakResponse || "Could not understand command. Try e.g. '2 kg sugar'.");
      speak(result.speakResponse);
      return true;
    }
    if (result.intent === 'navigate_stock') {
      setStockInitialFilter('All');
      setActiveTab('stock'); speak(result.speakResponse); notifySuccess('Opened Stock'); return true;
    }
    if (result.intent === 'navigate_udhaar') {
      setActiveTab('udhaar'); speak(result.speakResponse); notifySuccess('Opened Udhaar Ledger'); return true;
    }
    if (result.intent === 'navigate_orders') {
      setActiveTab('orders'); speak(result.speakResponse); notifySuccess('Opened Orders'); return true;
    }
    if (result.intent === 'navigate_billing') {
      setActiveTab('billing'); speak(result.speakResponse); notifySuccess('Opened Billing'); return true;
    }
    if (result.intent === 'query_sales') {
      notifySuccess(`Today's sales: ₹${dayEndSummary.salesTotal} (${dayEndSummary.billCount} bills)`);
      speak(`आज की कुल बिक्री ₹${dayEndSummary.salesTotal} है।`);
      return true;
    }
    if (result.intent === 'query_udhaar') {
      const target = result.customerName;
      if (!target || target === 'ALL') {
        notifySuccess(`Total outstanding Udhaar: ₹${dayEndSummary.totalOutstanding}`);
        speak(`कुल बकाया उधार ₹${dayEndSummary.totalOutstanding} है।`);
      } else {
        const cust = customers.find(c => c.name.toLowerCase() === target.toLowerCase());
        const bal = cust ? Number(cust.balance || 0) : 0;
        notifySuccess(`${cust ? cust.name : target}'s Udhaar balance: ₹${bal}`);
        speak(`${cust ? cust.name : target} का बकाया ₹${bal} है।`);
      }
      return true;
    }
    return false;
  };

  const resolveUdhaarRepaymentAmount = (result) => {
    if (result.intent === 'udhaar_repayment' && (!result.totalAmount || result.totalAmount === 0)) {
      const cust = customers.find(c => c.name.toLowerCase() === (result.customerName || '').toLowerCase());
      const bal = cust ? Number(cust.balance || 0) : 0;
      if (bal > 0) {
        return {
          ...result,
          totalAmount: bal,
          items: [{ name: `Udhaar Payment (${result.customerName})`, qty: 1, unit: 'payment', price: bal }],
          speakResponse: `${result.customerName} के ₹${bal} जमा दर्ज कर दूँ?`
        };
      }
    }
    return result;
  };

  const processVoiceInput = async (rawText) => {
    if (!rawText?.trim()) return;
    setAiProcessing(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/parse-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText, language: currentLang === 'en' ? 'en-IN' : 'hi-IN', catalog: products })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      let aiResult = await res.json();
      if (handleImmediateVoiceIntent(aiResult)) return;
      if (!aiResult || !Array.isArray(aiResult.items) || aiResult.items.length === 0) {
        throw new Error('Empty items from API');
      }
      aiResult = resolveUdhaarRepaymentAmount(aiResult);
      setConfirmationPending({ ...aiResult, rawText });
      speak(aiResult.speakResponse || "Bana doon?");
    } catch (e) {
      console.error('Using local voice parser fallback:', e);
      const localResult = resolveUdhaarRepaymentAmount(parseVoiceLocally(rawText, products, customers));
      if (handleImmediateVoiceIntent(localResult)) return;
      if (localResult.items.length > 0 && (localResult.totalAmount > 0 || localResult.intent === 'billing')) {
        setConfirmationPending({ ...localResult, rawText });
        speak(localResult.speakResponse);
      } else {
        setErrorMsg("Could not detect command. Try a sample chip below.");
      }
    } finally { setAiProcessing(false); }
  };

  const applyOrderLocally = (customerName, orderItems, totalAmount, extras = {}) => {
    const newBill = {
      id: extras.id || Date.now(),
      customer_name: customerName || 'Cash Customer',
      items: orderItems,
      subtotal: extras.subtotal ?? totalAmount,
      discount: extras.discount ?? 0,
      gst_rate: extras.gstRate ?? 0,
      gst_amount: extras.gstAmount ?? 0,
      total: totalAmount,
      date: new Date().toISOString()
    };
    setBills(prev => [newBill, ...prev]);
    setProducts(prev => prev.map(prod => {
      const ordered = orderItems.find(it => it.name === prod.name);
      if (!ordered) return prod;
      return { ...prod, stock: Math.max(0, Number((prod.stock - ordered.qty).toFixed(2))) };
    }));
    return newBill;
  };

  const applyUdhaarLocally = (customerName, amount, type, note, orderItems = [], entryId = null) => {
    const cleanName = (customerName || 'Walk-in Customer').trim();
    const numericAmt = Number(parseFloat(amount || 0).toFixed(2));
    if (numericAmt <= 0) return;

    setCustomers(prev => {
      const idx = prev.findIndex(c => c.name.toLowerCase() === cleanName.toLowerCase());
      if (idx >= 0) {
        return prev.map((c, i) => {
          if (i !== idx) return c;
          const nextBal = type === 'credit'
            ? Number((c.balance + numericAmt).toFixed(2))
            : Math.max(0, Number((c.balance - numericAmt).toFixed(2)));
          return { ...c, balance: nextBal };
        });
      }
      if (type === 'credit') {
        return [{ id: Date.now(), name: cleanName, phone: 'N/A', balance: numericAmt }, ...prev];
      }
      return prev;
    });

    setLedger(prev => [
      {
        id: entryId || Date.now(),
        customer_name: cleanName,
        amount: numericAmt,
        type,
        note: note || (type === 'credit' ? 'Udhaar added' : 'Payment received'),
        created_at: new Date().toISOString()
      },
      ...prev
    ]);

    if (Array.isArray(orderItems) && orderItems.length > 0) {
      const realItems = orderItems.filter(it => products.some(p => p.name === it.name));
      if (realItems.length > 0) {
        applyOrderLocally(cleanName, realItems, numericAmt);
      }
    }
  };

  const recordUdhaarTransaction = async ({ customerName, amount, type, note, orderItems = [] }) => {
    const numericAmt = Number(parseFloat(amount || 0).toFixed(2));
    if (!customerName?.trim() || numericAmt <= 0) {
      setErrorMsg('Enter a valid customer name and amount.');
      return;
    }
    const resp = await apiWriteOrQueue('/api/ledger', 'POST', {
      shop_id: shopId,
      customer_name: customerName.trim(),
      amount: numericAmt,
      type,
      note: note || (type === 'credit' ? 'Udhaar entry' : 'Udhaar payment')
    });
    const entryId = resp?.id || Date.now();
    saveUndoSnapshot(
      `${type === 'credit' ? 'Add Udhaar' : 'Payment'} ₹${numericAmt}`,
      resp?.id ? { method: 'DELETE', url: `/api/ledger/${resp.id}` } : null
    );
    applyUdhaarLocally(customerName, numericAmt, type, note, orderItems, entryId);
    if (type === 'credit') {
      notifySuccess(`₹${numericAmt} udhaar added for ${customerName.trim()}.`);
      speak(`${customerName.trim()} के खाते में ₹${numericAmt} उधार लिख दिए गए।`);
    } else {
      notifySuccess(`₹${numericAmt} payment recorded for ${customerName.trim()}.`);
      speak(`${customerName.trim()} के ₹${numericAmt} जमा दर्ज हो गए।`);
    }
  };

  const handleUpdateCustomerPhone = async (customerId, phone) => {
    setCustomers(prev => prev.map(c => c.id === customerId ? { ...c, phone } : c));
    await apiWriteOrQueue(`/api/customers/${customerId}`, 'PUT', { phone });
    notifySuccess('Customer phone updated.');
  };

  const addToCart = (product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        if (existing.qty >= product.stock) return prev;
        return prev.map(item => item.id === product.id ? { ...item, qty: item.qty + 1 } : item);
      }
      if (product.stock <= 0) return prev;
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const updateCartQty = (productId, delta) => {
    setCart(prev => prev
      .map(item => {
        if (item.id !== productId) return item;
        const nextQty = item.qty + delta;
        if (nextQty > item.stock) return item;
        return { ...item, qty: nextQty };
      })
      .filter(item => item.qty > 0));
  };

  const removeFromCart = (productId) => setCart(prev => prev.filter(item => item.id !== productId));

  const handlePlaceCartOrder = async (totals) => {
    if (cart.length === 0 || placingOrder) return;
    setPlacingOrder(true);
    setErrorMsg(null);
    const orderItems = cart.map(item => ({
      name: item.name,
      qty: item.qty,
      unit: item.unit,
      price: Number((item.price * item.qty).toFixed(2)),
      cost_price: item.cost_price ?? Number((item.price * 0.85).toFixed(2))
    }));
    const totalAmount = totals?.total ?? Number(orderItems.reduce((sum, it) => sum + it.price, 0).toFixed(2));
    const customerName = paymentMode === 'udhaar' && orderCustomer === 'Cash Customer'
      ? (customers[0]?.name || 'Ramesh')
      : (orderCustomer || 'Cash Customer');

    const resp = await apiWriteOrQueue('/api/bills', 'POST', {
      shop_id: shopId,
      customer_name: customerName,
      items: orderItems,
      subtotal: totals?.subtotal ?? totalAmount,
      discount: totals?.discount ?? 0,
      gst_rate: totals?.gstRate ?? 0,
      gst_amount: totals?.gstAmount ?? 0,
      total: totalAmount
    });
    const createdBillId = Array.isArray(resp) ? resp[0]?.id : resp?.id;

    saveUndoSnapshot(
      `Order ₹${totalAmount} (${orderItems.length} items)`,
      createdBillId ? { method: 'DELETE', url: `/api/bills/${createdBillId}` } : null
    );

    if (paymentMode === 'udhaar') {
      await recordUdhaarTransaction({
        customerName,
        amount: totalAmount,
        type: 'credit',
        note: `Cart order (${orderItems.length} items)`,
        orderItems
      });
    } else {
      applyOrderLocally(customerName, orderItems, totalAmount, { ...totals, id: createdBillId });
      notifySuccess(`Order placed (${orderItems.length} items) • ₹${totalAmount}`);
      speak(`${orderItems.length} आइटम का ₹${totalAmount} का बिल बन गया है।`);
    }

    setCart([]);
    setDiscountInput('');
    setGstRate(0);
    setOrderCustomer('Cash Customer');
    setPaymentMode('cash');
    setPlacingOrder(false);
  };

  const handleRestockProduct = async (product, qtyToAdd) => {
    saveUndoSnapshot(`Restock ${product.name} +${qtyToAdd}`);
    const nextStock = Number((Number(product.stock) + Number(qtyToAdd)).toFixed(2));
    setProducts(prev => prev.map(p => p.id === product.id ? { ...p, stock: nextStock } : p));
    await apiWriteOrQueue(`/api/products/${product.id}`, 'PUT', { stock: nextStock });
    notifySuccess(`Restocked ${product.name} (+${qtyToAdd} ${product.unit})`);
  };

  const handleUpdateProduct = async (productId, updates) => {
    saveUndoSnapshot('Update Product');
    setProducts(prev => prev.map(p => p.id === productId ? { ...p, ...updates } : p));
    await apiWriteOrQueue(`/api/products/${productId}`, 'PUT', updates);
    notifySuccess('Product updated.');
  };

  const handleAddProduct = async (newProd) => {
    const item = { ...newProd, id: Date.now() };
    saveUndoSnapshot(`Add ${newProd.name}`);
    setProducts(prev => [item, ...prev]);
    await apiWriteOrQueue('/api/products', 'POST', { ...newProd, shop_id: shopId });
    notifySuccess(`Added ${newProd.name} to inventory.`);
  };

  const handleCompletePendingOrder = async (order) => {
    const items = parseBillItems(order.items);
    saveUndoSnapshot(`Complete Order #${order.id}`);
    setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: 'Completed' } : o));
    applyOrderLocally(order.customer_name, items, Number(order.total || 0));
    await apiWriteOrQueue(`/api/orders/${order.id}`, 'PUT', { status: 'Completed' });
    await apiWriteOrQueue('/api/bills', 'POST', {
      shop_id: shopId,
      customer_name: order.customer_name,
      items,
      total: order.total
    });
    notifySuccess(`Order #${order.id} delivered & billed (₹${order.total}).`);
  };

  const handleCancelPendingOrder = async (orderId) => {
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: 'Cancelled' } : o));
    await apiWriteOrQueue(`/api/orders/${orderId}`, 'PUT', { status: 'Cancelled' });
    notifySuccess(`Order #${orderId} cancelled.`);
  };

  const handleCustomerSelfOrder = async (orderPayload) => {
    const resp = await apiWriteOrQueue('/api/orders', 'POST', orderPayload);
    const created = Array.isArray(resp) ? resp[0] : resp;
    setOrders(prev => [
      {
        id: created?.id || Date.now(),
        customer_name: orderPayload.customer_name,
        phone: orderPayload.phone,
        items: orderPayload.items,
        total: orderPayload.total,
        status: 'Pending',
        created_at: new Date().toISOString()
      },
      ...prev
    ]);
    notifySuccess(`New order received from ${orderPayload.customer_name}!`);
  };

  const adjustPendingItemQty = (index, delta) => {
    setConfirmationPending(prev => {
      if (!prev) return null;
      const nextItems = (prev.items || [])
        .map((it, idx) => {
          if (idx !== index) return it;
          const unitPrice = it.qty > 0 ? it.price / it.qty : it.price;
          const nextQty = Math.max(0, Number((it.qty + delta).toFixed(2)));
          return { ...it, qty: nextQty, price: Number((nextQty * unitPrice).toFixed(2)) };
        })
        .filter(it => it.qty > 0);
      const nextTotal = Number(nextItems.reduce((s, it) => s + Number(it.price || 0), 0).toFixed(2));
      return { ...prev, items: nextItems, totalAmount: nextTotal, total: nextTotal };
    });
  };

  const handleConfirmHaan = async () => {
    if (!confirmationPending) return;
    const { intent, items, total, customerName, totalAmount, rawText } = confirmationPending;
    const finalTotal = Number(total || totalAmount || 0);
    try {
      if (intent === 'billing') {
        const resp = await apiWriteOrQueue('/api/bills', 'POST', {
          shop_id: shopId,
          customer_name: customerName,
          items,
          total: finalTotal
        });
        const createdId = Array.isArray(resp) ? resp[0]?.id : resp?.id;
        saveUndoSnapshot(`Bill ₹${finalTotal}`, createdId ? { method: 'DELETE', url: `/api/bills/${createdId}` } : null);
        applyOrderLocally(customerName, items || [], finalTotal, { id: createdId });
        notifySuccess(`Bill of ₹${finalTotal} generated.`);
        speak(`₹${finalTotal} का बिल बन गया है।`);
      } else if (intent === 'udhaar_add') {
        await recordUdhaarTransaction({
          customerName,
          amount: finalTotal,
          type: 'credit',
          note: rawText || 'Voice Udhaar',
          orderItems: items || []
        });
      } else if (intent === 'udhaar_repayment') {
        await recordUdhaarTransaction({
          customerName,
          amount: finalTotal,
          type: 'payment',
          note: rawText || 'Voice Payment'
        });
      } else if (intent === 'stock_addition') {
        saveUndoSnapshot(`Voice Restock (${(items || []).length} items)`);
        setProducts(prev => prev.map(p => {
          const added = (items || []).find(it => it.name === p.name);
          if (!added) return p;
          return { ...p, stock: Number((Number(p.stock) + Number(added.qty)).toFixed(2)) };
        }));
        notifySuccess(`Added ${(items || []).length} item(s) to stock.`);
        speak("स्टॉक अपडेट हो गया है।");
      }
    } catch {
      setErrorMsg("Error updating data.");
    }
    setConfirmationPending(null);
  };

  const handleUpdateProfile = async (updates) => {
    const updatedUser = { ...currentUser, ...updates };
    setCurrentUser(updatedUser);
    setRegisteredUsers(prev => prev.map(u => (
      (u.phone === currentUser?.phone || u.email === currentUser?.email) ? { ...u, ...updates } : u
    )));
    await apiWriteOrQueue(`/api/auth/profile/${encodeURIComponent(shopId)}`, 'PUT', updates);
    notifySuccess('Profile details saved.');
  };

  const handleImportBackupJson = (data) => {
    saveUndoSnapshot('Restore JSON Backup');
    if (Array.isArray(data.products)) setProducts(data.products);
    if (Array.isArray(data.customers)) setCustomers(data.customers);
    if (Array.isArray(data.ledger)) setLedger(data.ledger);
    if (Array.isArray(data.bills)) setBills(data.bills);
    if (Array.isArray(data.orders)) setOrders(data.orders);
    notifySuccess('Store backup restored!');
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    setAuthError('');
    if (!signupInput.name || !signupInput.shopName || !signupInput.phone || !signupInput.email || !signupInput.password) {
      setAuthError('Please fill in all mandatory fields.');
      return;
    }
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(signupInput)
      });
      if (res.ok) {
        const data = await res.json();
        const pwHash = await sha256Hex(signupInput.password);
        const user = { ...data.user, passwordHash: pwHash };
        setRegisteredUsers(prev => [...prev, user]);
        setCurrentUser(user);
        setIsLoggedIn(true);
        notifySuccess(`Welcome, ${user.name}!`);
        return;
      }
      if (res.status === 409) {
        setAuthError('Account already exists with this phone or email.');
        return;
      }
    } catch {
      // Offline fallback below
    }

    const pwHash = await sha256Hex(signupInput.password);
    const newUser = {
      name: signupInput.name.trim(),
      shopName: signupInput.shopName.trim(),
      email: signupInput.email.trim().toLowerCase(),
      phone: signupInput.phone.trim(),
      passwordHash: pwHash,
      gstin: signupInput.gstin || '',
      upiId: signupInput.upiId || `${signupInput.phone}@upi`,
      address: '',
      shopId: deriveShopId(signupInput)
    };
    setRegisteredUsers(prev => [...prev, newUser]);
    setCurrentUser(newUser);
    setIsLoggedIn(true);
    notifySuccess(`Welcome, ${newUser.name}!`);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginInput)
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);
        setIsLoggedIn(true);
        return;
      }
    } catch {
      // Offline fallback below
    }

    const pwHash = await sha256Hex(loginInput.password);
    const ident = loginInput.identifier.trim().toLowerCase();
    const found = registeredUsers.find(u => {
      const matchIdent = u.phone === loginInput.identifier.trim() || u.email?.toLowerCase() === ident;
      if (!matchIdent) return false;
      if (u.passwordHash) return u.passwordHash === pwHash;
      return u.password === loginInput.password;
    });
    if (found) {
      const { password: _omit, ...safeUser } = found;
      setCurrentUser(safeUser);
      setIsLoggedIn(true);
    } else {
      setAuthError('Invalid credentials.');
    }
  };

  if (customerOrderPreview) {
    return (
      <CustomerOrderView
        shopName={currentUser?.shopName || 'Chhotu Kirana Store'}
        shopId={shopId}
        products={products}
        isDarkMode={isDarkMode}
        onSubmitOrder={handleCustomerSelfOrder}
        onBackToPos={isLoggedIn ? () => setCustomerOrderPreview(false) : null}
      />
    );
  }

  if (!isLoggedIn) {
    return (
      <AuthScreen
        isDarkMode={isDarkMode}
        setIsDarkMode={setIsDarkMode}
        authMode={authMode}
        setAuthMode={setAuthMode}
        authError={authError}
        setAuthError={setAuthError}
        loginInput={loginInput}
        setLoginInput={setLoginInput}
        signupInput={signupInput}
        setSignupInput={setSignupInput}
        onLogin={handleLogin}
        onSignup={handleSignup}
        onDemoLogin={() => {
          const { password: _omit, ...safeDemo } = DEFAULT_USER;
          setCurrentUser(safeDemo);
          setIsLoggedIn(true);
          notifySuccess(`Welcome to ${safeDemo.shopName}!`);
        }}
      />
    );
  }

  const navTabs = [
    { id: 'home', icon: Home, label: uiLabels.homeTab },
    { id: 'billing', icon: ShoppingCart, label: uiLabels.billingTab, badge: cart.reduce((s, it) => s + it.qty, 0) },
    { id: 'stock', icon: Package, label: uiLabels.stockTab, badge: lowStockCount > 0 ? lowStockCount : 0 },
    { id: 'orders', icon: FileText, label: uiLabels.ordersTab, badge: bills.length },
    { id: 'udhaar', icon: BookOpen, label: uiLabels.udhaarTab },
    { id: 'profile', icon: User, label: uiLabels.profileTab }
  ];

  const shellCanvas = isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-[#F8FAFC] text-[#0F172A]';
  const shellMain = isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-200/70 shadow-sm';
  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100 shadow-[0_2px_10px_rgba(0,0,0,0.02)]';
  const navBg = isDarkMode ? 'bg-slate-950/95 border-slate-800' : 'bg-white/95 border-slate-200';

  return (
    <div className={`min-h-screen ${shellCanvas} flex flex-col items-center transition-colors duration-300 md:py-6 md:px-4`}>
      {/* Floating Toasts */}
      <div className="fixed top-20 right-4 left-4 md:left-auto md:w-80 z-50 pointer-events-none flex flex-col gap-2 items-center md:items-end" aria-live="polite">
        {errorMsg && (
          <div className="pointer-events-auto w-full bg-red-600 text-white px-4 py-3 rounded-2xl shadow-xl text-xs font-semibold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /><span>{errorMsg}</span></div>
            <X className="w-4 h-4 cursor-pointer shrink-0 opacity-80 hover:opacity-100" onClick={() => setErrorMsg(null)} />
          </div>
        )}
        {successMsg && (
          <div className="pointer-events-auto w-full bg-emerald-600 text-white px-4 py-3 rounded-2xl shadow-xl text-xs font-semibold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" /><span>{successMsg}</span></div>
            <X className="w-4 h-4 cursor-pointer shrink-0 opacity-80 hover:opacity-100" onClick={() => setSuccessMsg(null)} />
          </div>
        )}
      </div>

      <div className={`w-full max-w-md md:max-w-5xl min-h-screen md:min-h-[88vh] md:rounded-3xl border-x md:border flex flex-col relative pb-24 md:pb-6 overflow-hidden ${shellMain}`}>
        {/* Header */}
        <header className={`px-5 md:px-7 py-4 border-b flex flex-col gap-3 sticky top-0 backdrop-blur-md z-30 ${isDarkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-white/90 border-slate-100'}`}>
          <div className="flex items-center justify-between gap-3">
            <button onClick={() => setActiveTab('profile')} className="flex items-center gap-3 min-w-0 text-left group">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center text-lg shadow-sm shrink-0 group-hover:scale-105 transition-transform">
                🛒
              </div>
              <div className="min-w-0">
                <h2 className="font-bold text-sm leading-none truncate group-hover:text-amber-500 transition-colors">{currentUser?.shopName}</h2>
                <p className="text-[11px] text-slate-400 mt-1 truncate">{currentUser?.name} • {shopId}</p>
              </div>
            </button>

            <nav className="hidden md:flex items-center gap-1">
              {navTabs.map(tab => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      if (tab.id === 'stock') setStockInitialFilter('All');
                      setActiveTab(tab.id);
                    }}
                    className={`relative flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      active
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : (isDarkMode ? 'text-slate-400 hover:text-white hover:bg-slate-900' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100')
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                    {tab.badge > 0 && (
                      <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold ${
                        active ? 'bg-slate-950 text-white' : (isDarkMode ? 'bg-slate-800 text-amber-400' : 'bg-slate-200 text-slate-800')
                      }`}>
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-1 shrink-0">
              <button onClick={() => setIsMuted(!isMuted)} className="p-2 rounded-full hover:bg-slate-500/10 text-slate-400 transition-colors" aria-label="Toggle voice mute">
                {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 rounded-full hover:bg-slate-500/10 text-slate-400 transition-colors" aria-label="Toggle theme">
                {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
              <select
                value={currentLang}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className={`text-[10px] font-bold px-2 py-1.5 rounded-lg border appearance-none cursor-pointer focus:outline-none ${isDarkMode ? 'border-slate-800 bg-slate-900 text-slate-200' : 'border-slate-200 bg-slate-50 text-slate-700'}`}
              >
                <option value="hi">🇮🇳 HI</option>
                <option value="en">🇬🇧 EN</option>
                <option value="Bhojpuri">🌾 BH</option>
                <option value="Maithili">🏞️ MA</option>
              </select>
              <button onClick={() => setIsLoggedIn(false)} className="p-2 rounded-full hover:bg-red-500/10 text-red-400 transition-colors" aria-label="Logout">
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <button onClick={handleRunDemo} className="text-[9px] font-bold uppercase tracking-widest bg-amber-500/15 text-amber-600 border border-amber-500/30 px-3 py-1 rounded-full whitespace-nowrap hover:bg-amber-500 hover:text-slate-950 transition-all">
              ▶ {uiLabels.runDemo}
            </button>
            <button onClick={handleResetDemo} className={`text-[9px] font-bold uppercase tracking-widest text-slate-400 border px-3 py-1 rounded-full whitespace-nowrap transition-all ${isDarkMode ? 'border-slate-800 hover:text-white' : 'border-slate-200 hover:text-black'}`}>
              ↺ Reset
            </button>
            <div className={`px-3 py-1 rounded-full border text-[9px] font-bold text-slate-400 whitespace-nowrap uppercase tracking-widest ${isDarkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50'}`}>
              GST: {currentUser?.gstin || 'N/A'}
            </div>
            {pendingSyncCount > 0 && (
              <button
                onClick={async () => {
                  const { flushed, remaining } = await flushSyncQueue(shopId);
                  setPendingSyncCount(remaining.length);
                  if (flushed > 0) notifySuccess(`Synced ${flushed} item(s).`);
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-500 text-[9px] font-bold uppercase whitespace-nowrap"
              >
                <CloudOff className="w-3 h-3" />
                Pending Sync ({pendingSyncCount})
              </button>
            )}
            {lastAction && (
              <button
                onClick={handleUndo}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-500 text-[9px] font-bold uppercase tracking-wider whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                {uiLabels.undoBtn}
              </button>
            )}
            <button onClick={() => fetchAllData(false)} className="ml-auto p-1 text-slate-400 hover:text-amber-500 transition-colors" aria-label="Refresh">
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 md:p-7 overflow-y-auto">
          {activeTab === 'home' && (
            <div className="md:grid md:grid-cols-12 md:gap-8 space-y-8 md:space-y-0">
              <div className="md:col-span-7 space-y-8">
                <div className="grid grid-cols-3 gap-3">
                  <button
                    onClick={() => setActiveTab('orders')}
                    className={`p-4 border rounded-2xl text-left transition-all hover:border-amber-400 ${cardBg}`}
                  >
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{uiLabels.todaySales}</span>
                    <p className="text-lg md:text-xl font-extrabold mt-1 tabular-nums">₹{dayEndSummary.salesTotal}</p>
                    <p className="text-[10px] text-emerald-500 font-semibold mt-0.5 tabular-nums">Profit ₹{dayEndSummary.estProfit}</p>
                  </button>
                  <button
                    onClick={() => setActiveTab('udhaar')}
                    className={`p-4 border rounded-2xl text-left transition-all hover:border-red-400 ${cardBg}`}
                  >
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{uiLabels.totalUdhaar}</span>
                    <p className="text-lg md:text-xl font-extrabold mt-1 text-red-500 tabular-nums">₹{dayEndSummary.totalOutstanding}</p>
                    <p className="text-[10px] text-slate-400 font-medium mt-0.5">{customers.filter(c => c.balance > 0).length} active</p>
                  </button>
                  <button
                    onClick={() => {
                      setStockInitialFilter('Low Stock');
                      setActiveTab('stock');
                    }}
                    className={`p-4 border rounded-2xl text-left transition-all hover:border-amber-400 ${cardBg}`}
                  >
                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{uiLabels.lowStock}</span>
                    <p className={`text-lg md:text-xl font-extrabold mt-1 tabular-nums ${lowStockCount > 0 ? 'text-amber-500' : 'text-emerald-500'}`}>
                      {lowStockCount} <span className="text-[10px] font-semibold">items</span>
                    </p>
                    <p className="text-[10px] text-slate-400 font-medium mt-0.5">Tap to restock</p>
                  </button>
                </div>

                {/* Mic Hero */}
                <div className={`py-8 px-5 border rounded-3xl flex flex-col items-center space-y-5 ${cardBg}`}>
                  <button
                    onClick={startListening}
                    className={`w-24 h-24 rounded-full flex items-center justify-center transition-all duration-300 relative ${
                      isListening
                        ? 'bg-red-500 text-white scale-105 shadow-xl shadow-red-500/30'
                        : 'bg-gradient-to-br from-amber-400 to-amber-500 text-slate-950 shadow-lg shadow-amber-500/25 hover:scale-105'
                    }`}
                    aria-label="Toggle voice listening"
                  >
                    {isListening ? (
                      <>
                        <MicOff className="w-8 h-8" />
                        <div className="absolute inset-0 rounded-full border-4 border-red-400 animate-ping opacity-30" />
                      </>
                    ) : <Mic className="w-8 h-8" />}
                  </button>

                  {isListening && (
                    <div className="flex items-center gap-3 px-4 py-1.5 rounded-full bg-red-500/10 border border-red-500/30">
                      <div className="flex items-center gap-1 h-4">
                        {[0, 0.15, 0.3, 0.15, 0].map((delay, idx) => (
                          <span key={idx} className="w-1 h-4 bg-red-500 rounded-full voice-bar" style={{ animationDelay: `${delay}s` }} />
                        ))}
                      </div>
                      <span className="text-[11px] font-bold text-red-500">Listening… Tap to stop</span>
                    </div>
                  )}

                  <div className="text-center space-y-1.5">
                    <h3 className="font-bold text-base">{uiLabels.speakTitle}</h3>
                    <p className="text-xs text-slate-400 italic">"{uiLabels.speakDesc}"</p>
                  </div>

                  <div className="flex flex-wrap justify-center gap-1.5 pt-1">
                    {SAMPLE_VOICE_CHIPS.map(chip => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setTranscript(chip);
                          processVoiceInput(chip);
                        }}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border transition-all ${
                          isDarkMode
                            ? 'bg-slate-800 border-slate-700 text-slate-300 hover:border-amber-400 hover:text-amber-400'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:border-amber-500 hover:bg-amber-50 hover:text-amber-700'
                        }`}
                      >
                        "{chip}"
                      </button>
                    ))}
                  </div>

                  {(transcript || interimTranscript) && (
                    <div aria-live="polite" className={`px-5 py-3 rounded-2xl text-sm border max-w-full text-center font-medium ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                      {interimTranscript || transcript}
                    </div>
                  )}

                  {aiProcessing && (
                    <div className="flex items-center gap-2 text-[10px] font-bold text-amber-500 animate-pulse">
                      <Loader2 className="w-3 h-3 animate-spin" /> ANALYZING VOICE...
                    </div>
                  )}

                  <button
                    onClick={() => setManualInputOpen(!manualInputOpen)}
                    className="text-[11px] font-semibold text-slate-400 hover:text-amber-500 transition-colors underline underline-offset-4"
                  >
                    {manualInputOpen ? 'Hide Manual Entry' : uiLabels.manualBtn}
                  </button>

                  {manualInputOpen && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!manualText.trim()) return;
                        setTranscript(manualText);
                        processVoiceInput(manualText);
                        setManualText('');
                      }}
                      className="w-full flex gap-2"
                    >
                      <input
                        type="text"
                        value={manualText}
                        onChange={(e) => setManualText(e.target.value)}
                        placeholder="e.g. 2 kg sugar, Ramesh ke 200 udhaar, stock dikhao"
                        className={`flex-1 px-4 py-2.5 text-sm border rounded-xl focus:outline-none focus:border-amber-500 ${isDarkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900'}`}
                      />
                      <button type="submit" className="px-4 py-2.5 rounded-xl text-xs font-extrabold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-all">
                        Parse
                      </button>
                    </form>
                  )}
                </div>
              </div>

              {/* Right Column */}
              <div className="md:col-span-5 space-y-6">
                {confirmationPending && (
                  <div aria-live="polite" className={`p-6 border-2 border-amber-400/60 rounded-3xl shadow-xl space-y-5 ${cardBg}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                        {confirmationPending.intent === 'udhaar_add'
                          ? 'Add Udhaar (Credit)'
                          : confirmationPending.intent === 'udhaar_repayment'
                            ? 'Receive Udhaar Payment'
                            : confirmationPending.intent === 'stock_addition'
                              ? 'Restock Inventory'
                              : uiLabels.confirmTitle}
                      </span>
                      <span className={`text-[9px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${
                        confirmationPending.intent === 'udhaar_add'
                          ? 'bg-red-500/10 text-red-500'
                          : confirmationPending.intent === 'udhaar_repayment'
                            ? 'bg-emerald-500/10 text-emerald-500'
                            : confirmationPending.intent === 'stock_addition'
                              ? 'bg-amber-500/15 text-amber-600'
                              : 'bg-slate-500/10 text-slate-400'
                      }`}>
                        {confirmationPending.intent === 'udhaar_add'
                          ? 'Udhaar +'
                          : confirmationPending.intent === 'udhaar_repayment'
                            ? 'Payment'
                            : confirmationPending.intent === 'stock_addition'
                              ? 'Restock'
                              : 'Billing'}
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div className="flex justify-between items-center pb-2 border-b border-slate-500/10 gap-2">
                        <span className="text-xs font-bold text-slate-400 uppercase">Customer</span>
                        <input
                          type="text"
                          value={confirmationPending.customerName || ''}
                          onChange={(e) => setConfirmationPending({ ...confirmationPending, customerName: e.target.value })}
                          className={`text-right text-sm font-semibold px-2.5 py-1 rounded-lg border w-44 focus:outline-none ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-black'}`}
                        />
                      </div>
                      {confirmationPending.items?.map((it, i) => (
                        <div key={i} className="flex items-center justify-between text-sm gap-2">
                          <span className="text-slate-400 font-medium truncate">
                            {it.name} <span className="text-[10px] opacity-75">({it.qty} {it.unit || 'unit'})</span>
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            {confirmationPending.intent !== 'udhaar_repayment' && it.unit !== 'entry' && (
                              <div className="flex items-center gap-1">
                                <button type="button" onClick={() => adjustPendingItemQty(i, -1)} className={`w-6 h-6 rounded flex items-center justify-center text-xs ${isDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-600'}`}><Minus className="w-3 h-3" /></button>
                                <button type="button" onClick={() => adjustPendingItemQty(i, 1)} className={`w-6 h-6 rounded flex items-center justify-center text-xs ${isDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-600'}`}><Plus className="w-3 h-3" /></button>
                              </div>
                            )}
                            <span className="font-semibold tabular-nums">₹{it.price}</span>
                          </div>
                        </div>
                      ))}

                      {Array.isArray(confirmationPending.unavailableItems) && confirmationPending.unavailableItems.length > 0 && (
                        <div className="mt-2 p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-500 text-xs space-y-1">
                          <p className="text-[10px] font-bold uppercase tracking-wider">Not Available in Inventory</p>
                          <p className="font-medium">{confirmationPending.unavailableItems.join(', ')}</p>
                        </div>
                      )}
                    </div>

                    <div className="pt-4 border-t border-slate-500/10 flex items-center justify-between">
                      <span className="font-extrabold text-lg tabular-nums">₹{confirmationPending.totalAmount || confirmationPending.total || 0}</span>
                      <div className="flex gap-2">
                        <button
                          onClick={handleConfirmHaan}
                          disabled={!confirmationPending.items?.length}
                          className="px-5 py-2 rounded-xl text-xs font-extrabold bg-amber-500 text-slate-950 hover:bg-amber-400 active:scale-95 disabled:opacity-40 transition-all"
                        >
                          {uiLabels.haanBtn}
                        </button>
                        <button onClick={() => setConfirmationPending(null)} className="px-4 py-2 border border-slate-500/20 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-500/10 transition-all">
                          {uiLabels.nahiBtn}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  <h2 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    {uiLabels.aiInsights}
                  </h2>
                  <div className="space-y-3">
                    {dynamicSuggestions.map(s => (
                      <div key={s.id} className={`p-4 border rounded-2xl relative overflow-hidden group flex items-center justify-between gap-3 ${cardBg}`}>
                        <div className={`absolute left-0 top-0 w-1 h-full ${s.type === 'restock' ? 'bg-red-500' : s.type === 'expiry' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                        <div className="pl-2 min-w-0">
                          <h4 className="text-xs font-semibold mb-1 flex items-center gap-2">
                            {s.type === 'restock' ? <Package className="w-3.5 h-3.5 text-red-500 shrink-0" /> : <TrendingUp className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                            {s.title}
                          </h4>
                          <p className="text-[11px] text-slate-400 leading-relaxed">{s.desc}</p>
                        </div>
                        {s.product && (
                          <button onClick={() => handleRestockProduct(s.product, 20)} className="px-3 py-1.5 rounded-xl text-[10px] font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 shrink-0 transition-all">
                            + Restock 20
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'billing' && (
            <BillingTab
              isDarkMode={isDarkMode}
              uiLabels={uiLabels}
              products={products}
              customers={customers}
              cart={cart}
              setCart={setCart}
              inventorySearch={inventorySearch}
              setInventorySearch={setInventorySearch}
              searchInputRef={searchInputRef}
              orderCustomer={orderCustomer}
              setOrderCustomer={setOrderCustomer}
              paymentMode={paymentMode}
              setPaymentMode={setPaymentMode}
              discountInput={discountInput}
              setDiscountInput={setDiscountInput}
              discountMode={discountMode}
              setDiscountMode={setDiscountMode}
              gstRate={gstRate}
              setGstRate={setGstRate}
              placingOrder={placingOrder}
              addToCart={addToCart}
              updateCartQty={updateCartQty}
              removeFromCart={removeFromCart}
              onPlaceOrder={handlePlaceCartOrder}
              onNotify={notifySuccess}
            />
          )}

          {activeTab === 'stock' && (
            <StockTab
              isDarkMode={isDarkMode}
              uiLabels={uiLabels}
              products={products}
              initialFilter={stockInitialFilter}
              onDownloadInventoryPdf={() => {
                exportInventoryPdf(products, currentUser);
                notifySuccess('Inventory PDF downloaded.');
              }}
              onRestockProduct={handleRestockProduct}
              onUpdateProduct={handleUpdateProduct}
              onAddProduct={handleAddProduct}
            />
          )}

          {activeTab === 'orders' && (
            <OrdersTab
              isDarkMode={isDarkMode}
              uiLabels={uiLabels}
              bills={bills}
              orders={orders}
              dayEndSummary={dayEndSummary}
              onPreviewBill={(b) => setPreviewBill(b)}
              onDownloadBillPdf={(b) => {
                exportBillPdf(b, currentUser);
                notifySuccess(`Downloaded Bill #${b.id}.pdf`);
              }}
              onDownloadAllBillsPdf={() => {
                exportAllBillsPdf(bills, currentUser);
                notifySuccess(`Downloaded ${bills.length} bills PDF.`);
              }}
              onShareBillWhatsApp={(b) => shareBillOnWhatsApp(b, currentUser)}
              onShareDayEndWhatsApp={() => shareDayEndSummaryOnWhatsApp(dayEndSummary, lowStockItems, currentUser)}
              onCompleteOrder={handleCompletePendingOrder}
              onCancelOrder={handleCancelPendingOrder}
              onGoToBilling={() => setActiveTab('billing')}
            />
          )}

          {activeTab === 'udhaar' && (
            <UdhaarTab
              isDarkMode={isDarkMode}
              uiLabels={uiLabels}
              customers={customers}
              ledger={ledger}
              bills={bills}
              udhaarForm={udhaarForm}
              setUdhaarForm={setUdhaarForm}
              onRecordUdhaar={recordUdhaarTransaction}
              onUpdateCustomerPhone={handleUpdateCustomerPhone}
              onPreviewBill={(b) => setPreviewBill(b)}
              onDownloadBillPdf={(b) => {
                exportBillPdf(b, currentUser);
                notifySuccess(`Downloaded Bill #${b.id}.pdf`);
              }}
              onRemindWhatsApp={(c) => shareUdhaarReminderOnWhatsApp(c, currentUser)}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileTab
              isDarkMode={isDarkMode}
              setIsDarkMode={setIsDarkMode}
              isMuted={isMuted}
              setIsMuted={setIsMuted}
              currentLang={currentLang}
              onChangeLang={handleLanguageChange}
              currentUser={currentUser}
              shopId={shopId}
              dayEndSummary={dayEndSummary}
              lowStockItems={lowStockItems}
              onUpdateProfile={handleUpdateProfile}
              onShareDayEndWhatsApp={() => shareDayEndSummaryOnWhatsApp(dayEndSummary, lowStockItems, currentUser)}
              onDownloadDayEndPdf={() => {
                exportDayEndPdf(dayEndSummary, lowStockItems, currentUser);
                notifySuccess('Day-End Galla PDF downloaded.');
              }}
              onExportBillsCsv={() => { exportBillsCsv(bills); notifySuccess('Bills CSV downloaded.'); }}
              onExportInventoryCsv={() => { exportInventoryCsv(products); notifySuccess('Inventory CSV downloaded.'); }}
              onExportLedgerCsv={() => { exportLedgerCsv(customers, ledger); notifySuccess('Udhaar CSV downloaded.'); }}
              onExportBackupJson={() => {
                exportFullBackupJson({ shopId, user: currentUser, products, customers, ledger, bills, orders });
                notifySuccess('Full store JSON backup downloaded.');
              }}
              onImportBackupJson={handleImportBackupJson}
              onOpenCustomerOrderView={() => setCustomerOrderPreview(true)}
              onLogout={() => setIsLoggedIn(false)}
            />
          )}
        </main>

        {/* Mobile Bottom Tab Bar */}
        <nav className={`md:hidden fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md backdrop-blur-xl border-t px-3 py-2.5 flex justify-between items-center z-40 ${navBg}`}>
          {navTabs.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  if (tab.id === 'stock') setStockInitialFilter('All');
                  setActiveTab(tab.id);
                }}
                className={`relative flex flex-col items-center gap-0.5 p-1 transition-all ${
                  active ? 'text-amber-500' : 'text-slate-400 hover:text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[9px] font-bold">{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="absolute -top-0.5 right-0 min-w-[15px] h-4 px-1 rounded-full bg-amber-500 text-slate-950 text-[9px] font-extrabold flex items-center justify-center">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <ReceiptModal
        bill={previewBill}
        currentUser={currentUser}
        isDarkMode={isDarkMode}
        onClose={() => setPreviewBill(null)}
        onDownloadPdf={(b) => {
          exportBillPdf(b, currentUser);
          notifySuccess(`Downloaded Bill #${b.id}.pdf`);
        }}
        onShareWhatsApp={(b) => shareBillOnWhatsApp(b, currentUser)}
      />
    </div>
  );
}
