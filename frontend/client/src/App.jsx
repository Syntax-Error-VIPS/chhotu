import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Mic, MicOff, Home, ShoppingCart, Package, BookOpen,
  RefreshCw, X, AlertTriangle, Plus, Minus, RotateCcw,
  TrendingUp, CheckCircle2, Loader2, Moon, Sun,
  LogOut, FileText, Settings, Volume2, VolumeX, CloudOff, Play
} from 'lucide-react';
import { TRANSLATIONS } from './data/translations';
import {
  DEFAULT_USER, deriveShopId, daysUntil, localDateStr,
  getMockProducts, getMockCustomers, getMockLedger, getMockOrders,
  loadStorage, saveStorage
} from './data/mockData';
import { parseVoiceLocally } from './utils/voiceParser';
import { getSyncQueue, enqueueSync, removeSyncByOpId, flushSyncQueue } from './utils/offlineSync';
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
import { BrandMark, SalesAnalyticsChart, SkeletonCardGrid } from './components/PosVisuals';

const SAMPLE_VOICE_CHIPS = [
  "2 kg sugar",
  "20 ki chini aur 40 ka namak",
  "Ramesh ke 200 udhaar",
  "Ramesh ne 150 diye",
  "stock dikhao"
];

const LANG_BCP47 = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
  gu: 'gu-IN',
  ta: 'ta-IN',
  Bhojpuri: 'hi-IN',
  Maithili: 'hi-IN'
};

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
  const [authToken, setAuthToken] = useState(() => loadStorage('chhotu_pos_token', null));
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

  const urlOrderShopId = useMemo(() => {
    const queryShop = new URLSearchParams(window.location.search).get('order');
    if (queryShop) return queryShop;
    const pathMatch = window.location.pathname.match(/^\/shop\/([^/]+)/);
    return pathMatch ? decodeURIComponent(pathMatch[1]) : null;
  }, []);
  const [customerOrderPreview, setCustomerOrderPreview] = useState(Boolean(urlOrderShopId));

  const shopId = useMemo(() => urlOrderShopId || deriveShopId(currentUser), [urlOrderShopId, currentUser]);
  const storageKey = (name) => `chhotu_pos_${shopId}_${name}`;

  // Store Data State
  const [loadingData, setLoadingData] = useState(false);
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
  const [splitCashAmount, setSplitCashAmount] = useState('');
  const [discountInput, setDiscountInput] = useState('');
  const [discountMode, setDiscountMode] = useState('flat');
  const [gstRate, setGstRate] = useState(0);
  const [gstMode, setGstMode] = useState('bill');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [udhaarForm, setUdhaarForm] = useState({ customerId: null, customerName: '', amount: '', type: 'credit', note: '' });
  const [previewBill, setPreviewBill] = useState(null);

  // Voice & Undo State
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [aiProcessing, setAiProcessing] = useState(false);
  const [confirmationPending, setConfirmationPending] = useState(null);
  const [manualInputOpen, setManualInputOpen] = useState(false);
  const [manualText, setManualText] = useState('');
  const [lastAction, setLastAction] = useState(null);

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const searchInputRef = useRef(null);
  const hydratedShopRef = useRef(null);

  const authHeaders = (extra = {}) => (
    authToken ? { ...extra, Authorization: `Bearer ${authToken}` } : { ...extra }
  );

  useEffect(() => { saveStorage('chhotu_pos_dark', isDarkMode); }, [isDarkMode]);
  useEffect(() => { saveStorage('chhotu_pos_muted', isMuted); }, [isMuted]);
  useEffect(() => { saveStorage('chhotu_pos_lang', currentLang); }, [currentLang]);
  useEffect(() => { saveStorage('chhotu_pos_users', registeredUsers); }, [registeredUsers]);
  useEffect(() => { saveStorage('chhotu_pos_token', authToken); }, [authToken]);
  useEffect(() => {
    saveStorage('chhotu_pos_session', isLoggedIn ? currentUser : null);
  }, [isLoggedIn, currentUser]);

  useEffect(() => {
    if (!isLoggedIn && !urlOrderShopId) return;
    hydratedShopRef.current = null;
    const isDemo = shopId === 'shop_01';

    setProducts(loadStorage(storageKey('products'), isDemo ? getMockProducts() : []));
    setCustomers(loadStorage(storageKey('customers'), isDemo ? getMockCustomers() : []));
    setLedger(loadStorage(storageKey('ledger'), isDemo ? getMockLedger() : []));
    setBills(loadStorage(storageKey('bills'), []));
    setOrders(loadStorage(storageKey('orders'), isDemo ? getMockOrders() : []));
    setPendingSyncCount(getSyncQueue(shopId).length);
    hydratedShopRef.current = shopId;

    if (isLoggedIn) {
      flushSyncQueue(shopId, authToken)
        .then(({ remaining }) => {
          setPendingSyncCount(remaining.length);
          return fetchAllData(isDemo);
        })
        .catch(() => fetchAllData(isDemo));
    }
  }, [shopId, isLoggedIn, authToken]);

  useEffect(() => {
    if (hydratedShopRef.current !== shopId) return;
    saveStorage(storageKey('products'), products);
  }, [products, shopId]);
  useEffect(() => {
    if (hydratedShopRef.current !== shopId) return;
    saveStorage(storageKey('customers'), customers);
  }, [customers, shopId]);
  useEffect(() => {
    if (hydratedShopRef.current !== shopId) return;
    saveStorage(storageKey('ledger'), ledger);
  }, [ledger, shopId]);
  useEffect(() => {
    if (hydratedShopRef.current !== shopId) return;
    saveStorage(storageKey('bills'), bills);
  }, [bills, shopId]);
  useEffect(() => {
    if (hydratedShopRef.current !== shopId) return;
    saveStorage(storageKey('orders'), orders);
  }, [orders, shopId]);

  useEffect(() => {
    const onOnline = async () => {
      const { flushed, remaining } = await flushSyncQueue(shopId, authToken);
      setPendingSyncCount(remaining.length);
      if (flushed > 0) {
        notifySuccess(`Synced ${flushed} offline change(s) to server.`);
        fetchAllData(shopId === 'shop_01');
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [shopId, authToken]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isLoggedIn || customerOrderPreview) return;
      const tag = e.target?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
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
    setLoadingData(true);
    try {
      const headers = authHeaders();
      const [pRes, cRes, lRes, bRes, oRes] = await Promise.all([
        fetch('/api/products', { headers }).then(r => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/customers', { headers }).then(r => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/ledger', { headers }).then(r => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/bills', { headers }).then(r => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/orders', { headers }).then(r => (r.ok ? r.json() : null)).catch(() => null)
      ]);
      if (Array.isArray(pRes) && (pRes.length > 0 || !allowMockFallback)) setProducts(pRes);
      if (Array.isArray(cRes) && (cRes.length > 0 || !allowMockFallback)) setCustomers(cRes);
      if (Array.isArray(lRes)) setLedger(lRes);
      if (Array.isArray(bRes)) setBills(bRes.map(b => ({ ...b, items: parseBillItems(b.items) })));
      if (Array.isArray(oRes)) setOrders(oRes);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingData(false);
    }
  };

  const apiWriteOrQueue = async (url, method, body, { allowQueue = true } = {}) => {
    try {
      const res = await fetch(url, {
        method,
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: body ? JSON.stringify(body) : undefined
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { data: await res.json(), opId: null };
    } catch {
      if (!allowQueue) return { data: null, opId: null };
      const nextQueue = enqueueSync(shopId, { url, method, body });
      const opId = nextQueue[nextQueue.length - 1]?.opId || null;
      setPendingSyncCount(nextQueue.length);
      return { data: null, opId };
    }
  };

  const todayStr = localDateStr();
  const lowStockItems = useMemo(() => products.filter(p => Number(p.stock) < 10), [products]);
  const lowStockCount = lowStockItems.length;

  const dayEndSummary = useMemo(() => {
    const todaysBills = bills.filter(b => {
      const raw = b.date || b.created_at;
      const d = raw ? localDateStr(raw) : todayStr;
      return d === todayStr;
    });
    const salesTotal = Number(
      todaysBills.reduce((s, b) => s + (b.is_return ? -Number(b.total || 0) : Number(b.total || 0)), 0).toFixed(2)
    );
    let estCost = 0;
    todaysBills.forEach(b => {
      if (b.is_return) return;
      parseBillItems(b.items).forEach(it => {
        const prod = products.find(p => p.name === it.name);
        const unitCost = it.cost_price != null
          ? Number(it.cost_price)
          : (prod?.cost_price != null ? Number(prod.cost_price) : Number(it.price || 0) * 0.85 / Math.max(1, Number(it.qty || 1)));
        estCost += unitCost * Number(it.qty || 1);
      });
    });
    const estProfit = Number(Math.max(0, salesTotal - estCost).toFixed(2));
    const todaysLedger = ledger.filter(l => {
      const raw = l.created_at;
      return (raw ? localDateStr(raw) : todayStr) === todayStr;
    });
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
        desc: `Clear ${ex.stock} ${ex.unit} (${ex.expiry}) with a bundle offer.`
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
          desc: `${topEntry[1]} units billed so far.`
        });
      }
    }

    if (list.length === 0) {
      list.push({
        id: 'healthy',
        type: 'trend',
        title: 'Inventory Levels Healthy',
        desc: `All ${products.length} SKUs are well stocked.`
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
      utterance.lang = LANG_BCP47[currentLang] || 'hi-IN';
      window.speechSynthesis.speak(utterance);
    }
  };

  const saveUndoSnapshot = (label, backendUndo = null, queuedOpIds = []) => {
    setLastAction({
      label,
      backendUndo,
      queuedOpIds: Array.isArray(queuedOpIds) ? queuedOpIds.filter(Boolean) : [queuedOpIds].filter(Boolean),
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

    if (lastAction.queuedOpIds?.length > 0) {
      let nextQ = getSyncQueue(shopId);
      for (const opId of lastAction.queuedOpIds) {
        nextQ = removeSyncByOpId(shopId, opId);
      }
      setPendingSyncCount(nextQ.length);
    } else if (lastAction.backendUndo?.url) {
      await apiWriteOrQueue(lastAction.backendUndo.url, lastAction.backendUndo.method || 'DELETE', lastAction.backendUndo.body);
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
    notifySuccess('Demo store reset to clean 20-item catalog.');
    speak("डेटा रीसेट हो गया है।");
  };

  const startMediaRecorderFallback = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setManualInputOpen(true);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      mediaRecorderRef.current = { recorder, stream };
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        setIsListening(false);
        const audioBlob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        setAiProcessing(true);
        try {
          const fd = new FormData();
          fd.append('file', audioBlob, 'voice.webm');
          fd.append('language', LANG_BCP47[currentLang] || 'hi-IN');
          fd.append('shop_id', shopId);
          const res = await fetch('/api/ai/parse-audio', {
            method: 'POST',
            headers: authHeaders(),
            body: fd
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          let aiResult = await res.json();
          if (aiResult.cleanedText) setTranscript(aiResult.cleanedText);
          if (!handleImmediateVoiceIntent(aiResult)) {
            if (Array.isArray(aiResult.items) && aiResult.items.length > 0) {
              aiResult = resolveUdhaarRepaymentAmount(aiResult);
              setConfirmationPending(aiResult);
              speak(aiResult.speakResponse);
            } else {
              setErrorMsg(aiResult.speakResponse || 'Could not transcribe audio.');
              setManualInputOpen(true);
            }
          }
        } catch {
          setErrorMsg('Audio upload unavailable. Use manual text entry below.');
          setManualInputOpen(true);
        } finally {
          setAiProcessing(false);
        }
      };
      recorder.start();
      setIsListening(true);
      setTranscript('Recording audio clip... tap mic again to send');
    } catch {
      setIsListening(false);
      setManualInputOpen(true);
    }
  };

  const startListening = () => {
    if (isListening) {
      if (recognitionRef.current) recognitionRef.current.stop();
      if (mediaRecorderRef.current?.recorder?.state === 'recording') {
        mediaRecorderRef.current.recorder.stop();
      }
      setIsListening(false);
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      startMediaRecorderFallback();
      return;
    }
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.lang = LANG_BCP47[currentLang] || 'hi-IN';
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
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          rawText,
          language: LANG_BCP47[currentLang] || 'hi-IN',
          catalog: products,
          shopId
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      let aiResult = await res.json();
      if (handleImmediateVoiceIntent(aiResult)) return;
      if (!aiResult || !Array.isArray(aiResult.items) || aiResult.items.length === 0) {
        setErrorMsg(aiResult?.speakResponse || "Could not match available items in your command.");
        return;
      }
      aiResult = resolveUdhaarRepaymentAmount(aiResult);
      setConfirmationPending(aiResult);
      speak(aiResult.speakResponse);
    } catch {
      let localFallback = parseVoiceLocally(rawText, products, customers);
      if (handleImmediateVoiceIntent(localFallback)) return;
      if (localFallback.items.length > 0) {
        localFallback = resolveUdhaarRepaymentAmount(localFallback);
        setConfirmationPending(localFallback);
        speak(localFallback.speakResponse);
      } else {
        setErrorMsg("Could not understand command offline. Try e.g. '2 kg sugar'.");
      }
    } finally {
      setAiProcessing(false);
    }
  };

  const applyOrderLocally = (customerName, orderItems, totalAmount, extras = {}) => {
    if (!extras.skipStockDeduct) {
      setProducts(prev => prev.map(p => {
        const bought = orderItems.find(it => it.name === p.name);
        if (!bought) return p;
        const sign = extras.is_return ? 1 : -1;
        return { ...p, stock: Math.max(0, Number((Number(p.stock) + sign * Number(bought.qty || 1)).toFixed(2))) };
      }));
    }
    setBills(prev => [{
      id: extras.id || Date.now(),
      customer_name: customerName || 'Cash Customer',
      items: orderItems,
      subtotal: extras.subtotal ?? totalAmount,
      discount: extras.discount ?? 0,
      gst_rate: extras.gstRate ?? 0,
      gst_amount: extras.gstAmount ?? 0,
      payment_mode: extras.paymentMode || 'cash',
      paid_amount: extras.paidAmount ?? (extras.paymentMode === 'udhaar' ? 0 : totalAmount),
      udhaar_amount: extras.udhaarAmount ?? (extras.paymentMode === 'udhaar' ? totalAmount : 0),
      is_return: Boolean(extras.is_return),
      total: totalAmount,
      date: new Date().toISOString()
    }, ...prev]);
  };

  const applyUdhaarLocally = (customerName, amount, type, note, entryId, customerId = null) => {
    const cleanName = (customerName || 'Customer').trim();
    const numericAmt = Number(amount || 0);
    let resolvedCustId = customerId;

    setCustomers(prev => {
      const idx = customerId != null
        ? prev.findIndex(c => c.id === customerId)
        : prev.findIndex(c => c.name.toLowerCase() === cleanName.toLowerCase());
      if (idx >= 0) {
        resolvedCustId = prev[idx].id;
        return prev.map((c, i) => i === idx ? {
          ...c,
          balance: Number(Math.max(0, type === 'credit' ? Number(c.balance || 0) + numericAmt : Number(c.balance || 0) - numericAmt).toFixed(2))
        } : c);
      }
      const nextId = customerId || Date.now();
      resolvedCustId = nextId;
      return [...prev, { id: nextId, name: cleanName, phone: 'N/A', balance: type === 'credit' ? numericAmt : 0 }];
    });

    setLedger(prev => [{
      id: entryId || Date.now(),
      customer_id: resolvedCustId,
      customer_name: cleanName,
      amount: numericAmt,
      type,
      note: note || (type === 'credit' ? 'Udhaar added' : 'Payment received'),
      created_at: new Date().toISOString()
    }, ...prev]);
  };

  const recordUdhaarTransaction = async ({ customerId = null, customerName, amount, type, note, orderItems = [], skipBillCreation = false }) => {
    const numericAmt = Number(amount);
    if (!customerName?.trim() || Number.isNaN(numericAmt) || numericAmt <= 0) return;
    const cleanName = customerName.trim();
    const realItems = orderItems.filter(it => it.unit !== 'entry' && it.unit !== 'payment');
    const opIds = [];

    let createdBillId = null;
    if (type === 'credit' && realItems.length > 0 && !skipBillCreation) {
      const billRes = await apiWriteOrQueue('/api/bills', 'POST', {
        shop_id: shopId,
        customer_name: cleanName,
        customer_id: customerId,
        items: realItems,
        total: numericAmt,
        payment_mode: 'udhaar',
        paid_amount: 0,
        udhaar_amount: numericAmt
      });
      if (billRes.opId) opIds.push(billRes.opId);
      createdBillId = Array.isArray(billRes.data) ? billRes.data[0]?.id : billRes.data?.id;
      applyOrderLocally(cleanName, realItems, numericAmt, { id: createdBillId, paymentMode: 'udhaar', paidAmount: 0, udhaarAmount: numericAmt });
    }

    const ledgerRes = await apiWriteOrQueue('/api/ledger', 'POST', {
      shop_id: shopId,
      customer_id: customerId,
      customer_name: cleanName,
      amount: numericAmt,
      type,
      note: note || (type === 'credit' ? 'Udhaar added' : 'Payment received')
    });
    if (ledgerRes.opId) opIds.push(ledgerRes.opId);

    const resolvedId = ledgerRes.data?.id;
    const resolvedCustId = ledgerRes.data?.customer_id || customerId;
    if (!skipBillCreation) {
      saveUndoSnapshot(
        `${type === 'credit' ? 'Udhaar +' : 'Payment'} ₹${numericAmt} (${cleanName})`,
        resolvedId ? { method: 'DELETE', url: `/api/ledger/${resolvedId}` } : null,
        opIds
      );
    }
    applyUdhaarLocally(cleanName, numericAmt, type, note, resolvedId, resolvedCustId);
    notifySuccess(`${type === 'credit' ? 'Added ₹' + numericAmt + ' Udhaar to' : 'Received ₹' + numericAmt + ' from'} ${cleanName}`);
    speak(`${cleanName} के खाते में ₹${numericAmt} ${type === 'credit' ? 'उधार जोड़ा गया' : 'जमा किया गया'}।`);
  };

  const handleUpdateCustomerPhone = async (customerId, phone) => {
    setCustomers(prev => prev.map(c => c.id === customerId ? { ...c, phone } : c));
    if (customerId < 1000000000000) {
      await apiWriteOrQueue(`/api/customers/${customerId}`, 'PUT', { phone });
    }
    notifySuccess('Customer WhatsApp number saved.');
  };

  const addToCart = (product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        if (existing.qty >= Number(product.stock)) return prev;
        return prev.map(item => item.id === product.id ? { ...item, qty: item.qty + 1 } : item);
      }
      if (Number(product.stock) <= 0) return prev;
      return [...prev, { ...product, qty: 1 }];
    });
  };

  const updateCartQty = (productId, delta) => {
    setCart(prev => prev
      .map(item => {
        if (item.id !== productId) return item;
        const maxStock = Number(item.stock ?? 999);
        const nextQty = Math.min(maxStock, Math.max(0, item.qty + delta));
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
      cost_price: item.cost_price ?? Number((item.price * 0.85).toFixed(2)),
      gst_rate: Number(item.gst_rate || 0),
      hsn_code: item.hsn_code || ''
    }));

    const totalAmount = totals?.total ?? Number(orderItems.reduce((sum, it) => sum + it.price, 0).toFixed(2));
    const mode = totals?.paymentMode || paymentMode;
    const paidAmount = totals?.paidAmount ?? (mode === 'udhaar' ? 0 : totalAmount);
    const udhaarAmount = totals?.udhaarAmount ?? (mode === 'udhaar' ? totalAmount : 0);

    const selectedCustObj = customers.find(c => c.name === orderCustomer);
    const customerName = (mode === 'udhaar' || mode === 'split') && orderCustomer === 'Cash Customer'
      ? (customers[0]?.name || 'Ramesh')
      : (orderCustomer || 'Cash Customer');

    const billRes = await apiWriteOrQueue('/api/bills', 'POST', {
      shop_id: shopId,
      customer_name: customerName,
      customer_id: selectedCustObj?.id || null,
      items: orderItems,
      subtotal: totals?.subtotal ?? totalAmount,
      discount: totals?.discount ?? 0,
      gst_rate: totals?.gstRate ?? 0,
      gst_amount: totals?.gstAmount ?? 0,
      payment_mode: mode,
      paid_amount: paidAmount,
      udhaar_amount: udhaarAmount,
      total: totalAmount
    });
    const createdBillId = Array.isArray(billRes.data) ? billRes.data[0]?.id : billRes.data?.id;

    saveUndoSnapshot(
      `Bill ₹${totalAmount} (${orderItems.length} items)`,
      createdBillId ? { method: 'DELETE', url: `/api/bills/${createdBillId}` } : null,
      [billRes.opId]
    );

    applyOrderLocally(customerName, orderItems, totalAmount, {
      ...totals,
      id: createdBillId,
      paymentMode: mode,
      paidAmount,
      udhaarAmount
    });

    if (mode === 'udhaar' || (mode === 'split' && udhaarAmount > 0)) {
      await recordUdhaarTransaction({
        customerId: selectedCustObj?.id || null,
        customerName,
        amount: mode === 'udhaar' ? totalAmount : udhaarAmount,
        type: 'credit',
        note: mode === 'split' ? `Split Bill #${createdBillId || 'POS'} (Paid ₹${paidAmount})` : `Bill #${createdBillId || 'POS'} (${orderItems.length} items)`,
        orderItems,
        skipBillCreation: true
      });
    } else {
      notifySuccess(`Bill generated (${orderItems.length} items) • ₹${totalAmount}`);
      speak(`${orderItems.length} आइटम का ₹${totalAmount} का बिल बन गया है।`);
    }

    setCart([]);
    setDiscountInput('');
    setSplitCashAmount('');
    setGstRate(0);
    setOrderCustomer('Cash Customer');
    setPaymentMode('cash');
    setPlacingOrder(false);
  };

  const handleReturnBill = async (origBill) => {
    const items = parseBillItems(origBill.items);
    if (items.length === 0) return;
    const res = await apiWriteOrQueue('/api/bills', 'POST', {
      shop_id: shopId,
      customer_name: origBill.customer_name || 'Cash Customer',
      items,
      total: Number(origBill.total || 0),
      payment_mode: origBill.payment_mode || 'cash',
      is_return: true
    });
    const createdId = Array.isArray(res.data) ? res.data[0]?.id : res.data?.id;
    applyOrderLocally(origBill.customer_name, items, Number(origBill.total || 0), {
      id: createdId,
      is_return: true,
      paymentMode: origBill.payment_mode || 'cash'
    });
    notifySuccess(`Recorded Credit Note / Return for Bill #${origBill.id}`);
  };

  const handleRestockProduct = async (product, qtyToAdd) => {
    const prevStock = Number(product.stock);
    const nextStock = Number((prevStock + Number(qtyToAdd)).toFixed(2));
    setProducts(prev => prev.map(p => p.id === product.id ? { ...p, stock: nextStock } : p));
    const res = await apiWriteOrQueue(`/api/products/${product.id}`, 'PUT', { stock: nextStock });
    saveUndoSnapshot(
      `Restock ${product.name} +${qtyToAdd}`,
      { method: 'PUT', url: `/api/products/${product.id}`, body: { stock: prevStock } },
      [res.opId]
    );
    notifySuccess(`Restocked ${product.name} (+${qtyToAdd} ${product.unit})`);
  };

  const handleUpdateProduct = async (productId, updates) => {
    const prevProd = products.find(p => p.id === productId);
    setProducts(prev => prev.map(p => p.id === productId ? { ...p, ...updates } : p));
    const res = await apiWriteOrQueue(`/api/products/${productId}`, 'PUT', updates);
    saveUndoSnapshot(
      'Update Product',
      prevProd ? { method: 'PUT', url: `/api/products/${productId}`, body: { price: prevProd.price, cost_price: prevProd.cost_price, stock: prevProd.stock } } : null,
      [res.opId]
    );
    notifySuccess('Product updated.');
  };

  const handleAddProduct = async (newProd) => {
    const res = await apiWriteOrQueue('/api/products', 'POST', { ...newProd, shop_id: shopId });
    const created = Array.isArray(res.data) ? res.data[0] : res.data;
    const item = created || { ...newProd, id: Date.now() };
    saveUndoSnapshot(`Add ${newProd.name}`, null, [res.opId]);
    setProducts(prev => [item, ...prev]);
    notifySuccess(`Added ${newProd.name} to inventory.`);
  };

  const handleBulkImportProducts = async (items) => {
    const res = await apiWriteOrQueue('/api/products/bulk', 'POST', { items });
    const importedList = res.data?.products || items.map((it, idx) => ({ ...it, id: Date.now() + idx }));
    setProducts(prev => [...importedList, ...prev]);
    notifySuccess(`Imported ${importedList.length} product(s) into catalog.`);
  };

  const handleRecordPurchase = async (purchasePayload) => {
    const res = await apiWriteOrQueue('/api/purchases', 'POST', purchasePayload);
    setProducts(prev => prev.map(p => {
      const hit = purchasePayload.items.find(it => it.name.toLowerCase() === p.name.toLowerCase());
      if (!hit) return p;
      return {
        ...p,
        stock: Number((Number(p.stock) + Number(hit.qty)).toFixed(2)),
        cost_price: Number(hit.cost_price || p.cost_price)
      };
    }));
    saveUndoSnapshot(`Purchase from ${purchasePayload.supplier_name}`, null, [res.opId]);
    notifySuccess(`Stock-In recorded from ${purchasePayload.supplier_name}.`);
  };

  const handleCompletePendingOrder = async (order) => {
    const items = parseBillItems(order.items);
    const updRes = await apiWriteOrQueue(`/api/orders/${order.id}`, 'PUT', { status: 'Completed' });
    const billRes = await apiWriteOrQueue('/api/bills', 'POST', {
      shop_id: shopId,
      customer_name: order.customer_name,
      items,
      total: Number(order.total || 0),
      payment_mode: 'cash'
    });
    const createdId = Array.isArray(billRes.data) ? billRes.data[0]?.id : billRes.data?.id;
    saveUndoSnapshot(
      `Complete Order #${order.id}`,
      createdId ? { method: 'DELETE', url: `/api/bills/${createdId}` } : null,
      [updRes.opId, billRes.opId]
    );
    setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: 'Completed' } : o));
    applyOrderLocally(order.customer_name, items, Number(order.total || 0), { id: createdId });
    notifySuccess(`Order #${order.id} delivered & billed (₹${order.total}).`);
  };

  const handleCancelPendingOrder = async (orderId) => {
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: 'Cancelled' } : o));
    await apiWriteOrQueue(`/api/orders/${orderId}`, 'PUT', { status: 'Cancelled' });
    notifySuccess(`Order #${orderId} cancelled.`);
  };

  const handleCustomerSelfOrder = async (orderPayload) => {
    const resp = await apiWriteOrQueue('/api/orders', 'POST', orderPayload);
    const created = Array.isArray(resp.data) ? resp.data[0] : resp.data;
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
    notifySuccess(`New storefront order received from ${orderPayload.customer_name}!`);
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
        const billRes = await apiWriteOrQueue('/api/bills', 'POST', {
          shop_id: shopId,
          customer_name: customerName,
          items,
          total: finalTotal,
          payment_mode: 'cash'
        });
        const createdId = Array.isArray(billRes.data) ? billRes.data[0]?.id : billRes.data?.id;
        saveUndoSnapshot(
          `Bill ₹${finalTotal}`,
          createdId ? { method: 'DELETE', url: `/api/bills/${createdId}` } : null,
          [billRes.opId]
        );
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
        const opIds = [];
        const updatedProducts = [];
        for (const p of products) {
          const added = (items || []).find(it => it.name === p.name);
          if (!added) {
            updatedProducts.push(p);
          } else {
            const nextStock = Number((Number(p.stock) + Number(added.qty)).toFixed(2));
            updatedProducts.push({ ...p, stock: nextStock });
            const r = await apiWriteOrQueue(`/api/products/${p.id}`, 'PUT', { stock: nextStock });
            if (r.opId) opIds.push(r.opId);
          }
        }
        saveUndoSnapshot(`Voice Restock (${(items || []).length} items)`, null, opIds);
        setProducts(updatedProducts);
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
        setAuthToken(data.token || null);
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
    setAuthToken(null);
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
        setAuthToken(data.token || null);
        setIsLoggedIn(true);
        return;
      }
      if (res.status === 401 || res.status === 429) {
        const err = await res.json().catch(() => ({}));
        setAuthError(err.detail || 'Invalid credentials.');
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

  const handleDemoLogin = async () => {
    setAuthError('');
    try {
      const res = await fetch('/api/auth/demo', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        setCurrentUser(data.user);
        setAuthToken(data.token || null);
        setIsLoggedIn(true);
        notifySuccess(`Signed into ${data.user.shopName}`);
        return;
      }
    } catch {
      // Offline fallback below
    }
    const { password: _omit, ...safeDemo } = DEFAULT_USER;
    setCurrentUser(safeDemo);
    setAuthToken(null);
    setIsLoggedIn(true);
    notifySuccess(`Opened offline demo (${safeDemo.shopName})`);
  };

  const handleRequestOtp = async (identifier) => {
    try {
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuthError(data.detail || 'Unable to generate OTP');
        return null;
      }
      return data;
    } catch {
      setAuthError('Server unavailable for OTP reset while offline.');
      return null;
    }
  };

  const handleResetPassword = async (payload) => {
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAuthError(data.detail || 'Invalid OTP or password');
        return false;
      }
      notifySuccess('Password reset successfully. Sign in with your new password.');
      return true;
    } catch {
      setAuthError('Server unavailable while resetting password.');
      return false;
    }
  };

  const handleSignOut = () => {
    setIsLoggedIn(false);
    setAuthToken(null);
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
        onDemoLogin={handleDemoLogin}
        onRequestOtp={handleRequestOtp}
        onResetPassword={handleResetPassword}
      />
    );
  }

  const sidebarNav = [
    { id: 'home', icon: Home, label: uiLabels.homeTab },
    { id: 'billing', icon: ShoppingCart, label: uiLabels.billingTab, badge: cart.reduce((s, it) => s + it.qty, 0) },
    { id: 'orders', icon: FileText, label: uiLabels.ordersTab, badge: bills.length },
    { id: 'stock', icon: Package, label: uiLabels.stockTab, badge: lowStockCount > 0 ? lowStockCount : 0 },
    { id: 'udhaar', icon: BookOpen, label: uiLabels.udhaarTab },
    { id: 'profile', icon: Settings, label: uiLabels.profileTab }
  ];

  const mobileBottomNav = [
    { id: 'home', icon: Home, label: uiLabels.homeTab },
    { id: 'billing', icon: ShoppingCart, label: uiLabels.billingTab, badge: cart.reduce((s, it) => s + it.qty, 0) },
    { id: 'stock', icon: Package, label: uiLabels.stockTab, badge: lowStockCount > 0 ? lowStockCount : 0 },
    { id: 'udhaar', icon: BookOpen, label: uiLabels.udhaarTab }
  ];

  const shellCanvas = isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900';
  const sidebarCls = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';

  return (
    <div className={`min-h-screen ${shellCanvas} md:flex transition-colors duration-200`}>
      {/* Floating Notifications */}
      <div className="fixed top-4 right-4 left-4 md:left-auto md:w-80 z-50 pointer-events-none flex flex-col gap-2" aria-live="polite">
        {errorMsg && (
          <div className="pointer-events-auto w-full bg-red-600 text-white px-4 py-3 rounded-xl shadow-lg text-xs font-semibold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" /><span>{errorMsg}</span></div>
            <X className="w-4 h-4 cursor-pointer shrink-0" onClick={() => setErrorMsg(null)} />
          </div>
        )}
        {successMsg && (
          <div className="pointer-events-auto w-full bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-lg text-xs font-semibold flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" /><span>{successMsg}</span></div>
            <X className="w-4 h-4 cursor-pointer shrink-0" onClick={() => setSuccessMsg(null)} />
          </div>
        )}
      </div>

      {/* Desktop Persistent Sidebar */}
      <aside className={`hidden md:flex md:w-64 md:flex-col md:sticky md:top-0 md:h-screen border-r shrink-0 ${sidebarCls}`}>
        <div className={`px-5 py-4 border-b flex items-center gap-3 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <BrandMark />
          <div className="min-w-0">
            <h1 className="text-sm font-extrabold truncate">{currentUser?.shopName || 'Chhotu POS'}</h1>
            <p className="text-xs text-slate-500 truncate">{currentUser?.name} • {shopId}</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {sidebarNav.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  if (tab.id === 'stock') setStockInitialFilter('All');
                  setActiveTab(tab.id);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? 'bg-teal-700 text-white shadow-sm'
                    : (isDarkMode ? 'text-slate-300 hover:bg-slate-800' : 'text-slate-700 hover:bg-slate-100')
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </span>
                {tab.badge > 0 && (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    active ? 'bg-white/20 text-white' : (isDarkMode ? 'bg-slate-800 text-teal-400' : 'bg-slate-200 text-slate-700')
                  }`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className={`p-4 border-t space-y-3 ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="flex items-center justify-between gap-2">
            <select
              value={currentLang}
              onChange={(e) => handleLanguageChange(e.target.value)}
              className={`flex-1 text-xs font-semibold px-2.5 py-2 rounded-lg border ${isDarkMode ? 'border-slate-700 bg-slate-950 text-slate-200' : 'border-slate-300 bg-slate-50 text-slate-800'}`}
            >
              <option value="hi">Hindi (HI)</option>
              <option value="en">English (EN)</option>
              <option value="mr">Marathi (MR)</option>
              <option value="gu">Gujarati (GU)</option>
              <option value="ta">Tamil (TA)</option>
              <option value="Bhojpuri">Bhojpuri (BH)</option>
              <option value="Maithili">Maithili (MA)</option>
            </select>
            <button onClick={() => setIsMuted(!isMuted)} className="p-2 rounded-lg border border-slate-500/20 text-slate-400 hover:text-teal-600" aria-label="Toggle mute">
              {isMuted ? <VolumeX className="w-4 h-4 text-red-500" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 rounded-lg border border-slate-500/20 text-slate-400 hover:text-teal-600" aria-label="Toggle theme">
              {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
          <button
            onClick={handleSignOut}
            className="w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-red-500/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 md:pb-6">
        <header className={`sticky top-0 z-30 border-b px-4 md:px-7 py-3 flex items-center justify-between gap-3 backdrop-blur-md ${isDarkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-white/90 border-slate-200'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="md:hidden"><BrandMark size="sm" /></div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold truncate">
                {sidebarNav.find(t => t.id === activeTab)?.label || 'Counter'}
              </h2>
              <p className="text-xs text-slate-500 truncate md:hidden">{currentUser?.shopName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {pendingSyncCount > 0 ? (
              <button
                onClick={async () => {
                  const { flushed, remaining } = await flushSyncQueue(shopId, authToken);
                  setPendingSyncCount(remaining.length);
                  if (flushed > 0) notifySuccess(`Synced ${flushed} item(s).`);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold"
              >
                <CloudOff className="w-3.5 h-3.5" />
                Sync ({pendingSyncCount})
              </button>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-emerald-600 bg-emerald-500/10">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Synced
              </span>
            )}

            {lastAction && (
              <button
                onClick={handleUndo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-600/30 bg-teal-600/10 text-teal-700 dark:text-teal-300 text-xs font-bold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {uiLabels.undoBtn}
              </button>
            )}

            <button
              onClick={() => setActiveTab('orders')}
              className={`md:hidden relative p-2 rounded-lg border ${isDarkMode ? 'border-slate-800 text-slate-300' : 'border-slate-200 text-slate-700'}`}
              aria-label="Orders"
            >
              <FileText className="w-4 h-4" />
              {bills.length > 0 && (
                <span className="absolute -top-1 -right-1 px-1.5 rounded-full bg-teal-700 text-white text-[10px] font-bold">
                  {bills.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('profile')}
              className={`md:hidden p-2 rounded-lg border ${isDarkMode ? 'border-slate-800 text-slate-300' : 'border-slate-200 text-slate-700'}`}
              aria-label="Settings"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              onClick={() => fetchAllData(shopId === 'shop_01')}
              className={`p-2 rounded-lg border ${isDarkMode ? 'border-slate-800 text-slate-400 hover:text-white' : 'border-slate-200 text-slate-600 hover:text-teal-700'}`}
              aria-label="Refresh store data"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        {shopId === 'shop_01' && (
          <div className={`px-4 md:px-7 py-2 border-b text-xs flex flex-wrap items-center justify-between gap-2 ${isDarkMode ? 'bg-slate-900/60 border-slate-800 text-slate-300' : 'bg-teal-50/70 border-teal-100 text-teal-900'}`}>
            <span className="font-medium">Demo Sandbox (`shop_01`) • Preloaded with 20 Kirana SKUs</span>
            <div className="flex items-center gap-2">
              <button onClick={handleRunDemo} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-700 text-white font-semibold hover:bg-teal-800">
                <Play className="w-3 h-3" /> {uiLabels.runDemo}
              </button>
              <button onClick={handleResetDemo} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold ${isDarkMode ? 'border-slate-700 hover:bg-slate-800' : 'border-teal-300 bg-white hover:bg-teal-50'}`}>
                Reset
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 md:p-7 max-w-6xl w-full mx-auto space-y-6">
          {loadingData && products.length === 0 ? (
            <SkeletonCardGrid isDarkMode={isDarkMode} count={4} />
          ) : (
            <>
              {activeTab === 'home' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <button
                      onClick={() => setActiveTab('orders')}
                      className={`p-5 border rounded-2xl text-left transition-all hover:border-teal-600 ${cardBg}`}
                    >
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{uiLabels.todaySales}</span>
                      <p className="text-2xl font-extrabold mt-1 tabular-nums">₹{dayEndSummary.salesTotal}</p>
                      <p className="text-xs text-emerald-600 font-semibold mt-1 tabular-nums">Est. Profit ₹{dayEndSummary.estProfit} • {dayEndSummary.billCount} bills</p>
                    </button>
                    <button
                      onClick={() => setActiveTab('udhaar')}
                      className={`p-5 border rounded-2xl text-left transition-all hover:border-red-500 ${cardBg}`}
                    >
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{uiLabels.totalUdhaar}</span>
                      <p className="text-2xl font-extrabold mt-1 text-red-600 tabular-nums">₹{dayEndSummary.totalOutstanding}</p>
                      <p className="text-xs text-slate-500 font-medium mt-1">{customers.filter(c => c.balance > 0).length} active accounts</p>
                    </button>
                    <button
                      onClick={() => {
                        setStockInitialFilter('Low Stock');
                        setActiveTab('stock');
                      }}
                      className={`p-5 border rounded-2xl text-left transition-all hover:border-amber-500 ${cardBg}`}
                    >
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{uiLabels.lowStock}</span>
                      <p className={`text-2xl font-extrabold mt-1 tabular-nums ${lowStockCount > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {lowStockCount} SKUs
                      </p>
                      <p className="text-xs text-slate-500 font-medium mt-1">Review &amp; reorder</p>
                    </button>
                  </div>

                  <div className="lg:grid lg:grid-cols-12 lg:gap-6 space-y-6 lg:space-y-0">
                    <div className="lg:col-span-7 space-y-6">
                      <div className={`py-8 px-6 border rounded-2xl flex flex-col items-center space-y-5 ${cardBg}`}>
                        <button
                          onClick={startListening}
                          className={`w-24 h-24 rounded-full flex items-center justify-center transition-all duration-200 relative ${
                            isListening
                              ? 'bg-red-600 text-white scale-105 shadow-xl shadow-red-600/25'
                              : 'bg-teal-700 text-white shadow-lg shadow-teal-700/20 hover:bg-teal-800 hover:scale-105'
                          }`}
                          aria-label="Toggle voice listening"
                        >
                          {isListening ? (
                            <>
                              <MicOff className="w-8 h-8" />
                              <span className="absolute inset-0 rounded-full border-4 border-red-400 animate-ping opacity-30" />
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
                            <span className="text-xs font-bold text-red-600">Listening… Tap mic to stop</span>
                          </div>
                        )}

                        <div className="text-center space-y-1">
                          <h3 className="font-bold text-lg">{uiLabels.speakTitle}</h3>
                          <p className="text-xs text-slate-500">Try: &ldquo;{uiLabels.speakDesc}&rdquo;</p>
                        </div>

                        <div className="flex flex-wrap justify-center gap-2">
                          {SAMPLE_VOICE_CHIPS.map(chip => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => {
                                setTranscript(chip);
                                processVoiceInput(chip);
                              }}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                                isDarkMode
                                  ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-teal-500'
                                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-teal-600 hover:bg-teal-50'
                              }`}
                            >
                              {chip}
                            </button>
                          ))}
                        </div>

                        {(transcript || interimTranscript) && (
                          <div aria-live="polite" className={`w-full px-4 py-3 rounded-xl text-sm border text-center font-medium ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                            {interimTranscript || transcript}
                          </div>
                        )}

                        {aiProcessing && (
                          <div className="flex items-center gap-2 text-xs font-bold text-teal-600">
                            <Loader2 className="w-4 h-4 animate-spin" /> Processing command...
                          </div>
                        )}

                        <button
                          onClick={() => setManualInputOpen(!manualInputOpen)}
                          className="text-xs font-semibold text-slate-500 hover:text-teal-600 underline underline-offset-4"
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
                              className={`flex-1 px-4 py-2.5 text-sm border rounded-xl focus:outline-none focus:border-teal-600 ${isDarkMode ? 'bg-slate-950 border-slate-700 text-slate-100' : 'bg-white border-slate-300 text-slate-900'}`}
                            />
                            <button type="submit" className="px-5 py-2.5 rounded-xl text-xs font-bold bg-teal-700 text-white hover:bg-teal-800">
                              Parse
                            </button>
                          </form>
                        )}
                      </div>

                      <SalesAnalyticsChart bills={bills} isDarkMode={isDarkMode} />
                    </div>

                    <div className="lg:col-span-5 space-y-6">
                      {confirmationPending && (
                        <div aria-live="polite" className={`p-5 border-2 border-teal-600 rounded-2xl shadow-lg space-y-4 ${cardBg}`}>
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                              {confirmationPending.intent === 'udhaar_add'
                                ? 'Confirm Udhaar Debit'
                                : confirmationPending.intent === 'udhaar_repayment'
                                  ? 'Confirm Udhaar Payment'
                                  : confirmationPending.intent === 'stock_addition'
                                    ? 'Confirm Stock Addition'
                                    : uiLabels.confirmTitle}
                            </span>
                            <span className={`text-xs font-bold px-2.5 py-0.5 rounded-md uppercase ${
                              confirmationPending.intent === 'udhaar_add'
                                ? 'bg-red-500/15 text-red-600'
                                : confirmationPending.intent === 'udhaar_repayment'
                                  ? 'bg-emerald-500/15 text-emerald-600'
                                  : confirmationPending.intent === 'stock_addition'
                                    ? 'bg-amber-500/15 text-amber-600'
                                    : 'bg-teal-500/15 text-teal-600'
                            }`}>
                              {confirmationPending.intent === 'udhaar_add' ? 'Udhaar' : confirmationPending.intent === 'udhaar_repayment' ? 'Payment' : confirmationPending.intent === 'stock_addition' ? 'Restock' : 'Bill'}
                            </span>
                          </div>

                          <div className="space-y-3">
                            <div className="flex justify-between items-center pb-2 border-b border-slate-500/15 gap-2">
                              <span className="text-xs font-bold text-slate-500 uppercase">Customer</span>
                              <input
                                type="text"
                                value={confirmationPending.customerName || ''}
                                onChange={(e) => setConfirmationPending({ ...confirmationPending, customerName: e.target.value })}
                                className={`text-right text-sm font-semibold px-3 py-1.5 rounded-lg border w-44 focus:outline-none ${isDarkMode ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'}`}
                              />
                            </div>
                            {confirmationPending.items?.map((it, i) => (
                              <div key={i} className="flex items-center justify-between text-sm gap-2">
                                <span className="font-medium truncate">
                                  {it.name} <span className="text-xs text-slate-500">({it.qty} {it.unit || 'unit'})</span>
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  {confirmationPending.intent !== 'udhaar_repayment' && it.unit !== 'entry' && (
                                    <div className="flex items-center gap-1">
                                      <button type="button" onClick={() => adjustPendingItemQty(i, -1)} className={`w-7 h-7 rounded-lg flex items-center justify-center ${isDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'}`}><Minus className="w-3.5 h-3.5" /></button>
                                      <button type="button" onClick={() => adjustPendingItemQty(i, 1)} className={`w-7 h-7 rounded-lg flex items-center justify-center ${isDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-700'}`}><Plus className="w-3.5 h-3.5" /></button>
                                    </div>
                                  )}
                                  <span className="font-bold tabular-nums">₹{it.price}</span>
                                </div>
                              </div>
                            ))}

                            {Array.isArray(confirmationPending.unavailableItems) && confirmationPending.unavailableItems.length > 0 && (
                              <div className="mt-2 p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-600 text-xs space-y-1">
                                <p className="font-bold uppercase tracking-wider">Unavailable / Insufficient Stock</p>
                                <p className="font-medium">{confirmationPending.unavailableItems.join(', ')}</p>
                              </div>
                            )}
                          </div>

                          <div className="pt-3 border-t border-slate-500/15 flex items-center justify-between">
                            <span className="font-extrabold text-lg tabular-nums">₹{confirmationPending.totalAmount || confirmationPending.total || 0}</span>
                            <div className="flex gap-2">
                              <button
                                onClick={handleConfirmHaan}
                                disabled={!confirmationPending.items?.length}
                                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-40"
                              >
                                {uiLabels.haanBtn}
                              </button>
                              <button onClick={() => setConfirmationPending(null)} className="px-4 py-2.5 border border-slate-500/25 rounded-xl text-xs font-bold text-slate-500 hover:bg-slate-500/10">
                                {uiLabels.nahiBtn}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      <div className="space-y-3">
                        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                          <TrendingUp className="w-4 h-4 text-teal-600" />
                          {uiLabels.aiInsights}
                        </h2>
                        <div className="space-y-3">
                          {dynamicSuggestions.map(s => (
                            <div key={s.id} className={`p-4 border rounded-2xl relative overflow-hidden flex items-center justify-between gap-3 ${cardBg}`}>
                              <div className={`absolute left-0 top-0 w-1 h-full ${s.type === 'restock' ? 'bg-red-500' : s.type === 'expiry' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                              <div className="pl-2 min-w-0">
                                <h4 className="text-sm font-bold mb-0.5">{s.title}</h4>
                                <p className="text-xs text-slate-500">{s.desc}</p>
                              </div>
                              {s.product && (
                                <button onClick={() => handleRestockProduct(s.product, 20)} className="px-3.5 py-2 rounded-xl text-xs font-bold bg-teal-700 text-white hover:bg-teal-800 shrink-0">
                                  + Restock 20
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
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
                  currentUser={currentUser}
                  cart={cart}
                  setCart={setCart}
                  inventorySearch={inventorySearch}
                  setInventorySearch={setInventorySearch}
                  searchInputRef={searchInputRef}
                  orderCustomer={orderCustomer}
                  setOrderCustomer={setOrderCustomer}
                  paymentMode={paymentMode}
                  setPaymentMode={setPaymentMode}
                  splitCashAmount={splitCashAmount}
                  setSplitCashAmount={setSplitCashAmount}
                  discountInput={discountInput}
                  setDiscountInput={setDiscountInput}
                  discountMode={discountMode}
                  setDiscountMode={setDiscountMode}
                  gstRate={gstRate}
                  setGstRate={setGstRate}
                  gstMode={gstMode}
                  setGstMode={setGstMode}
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
                  onBulkImportProducts={handleBulkImportProducts}
                  onRecordPurchase={handleRecordPurchase}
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
                  onReturnBill={handleReturnBill}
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
                  onResetDemo={handleResetDemo}
                  onLogout={handleSignOut}
                />
              )}
            </>
          )}
        </main>

        {/* Mobile Bottom Tab Bar (4 clean primary actions) */}
        <nav className={`md:hidden fixed bottom-0 left-0 right-0 border-t px-4 py-2 flex justify-around items-center z-40 backdrop-blur-lg ${isDarkMode ? 'bg-slate-950/95 border-slate-800' : 'bg-white/95 border-slate-200'}`}>
          {mobileBottomNav.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  if (tab.id === 'stock') setStockInitialFilter('All');
                  setActiveTab(tab.id);
                }}
                className={`relative min-h-[44px] px-3 flex flex-col items-center justify-center gap-0.5 rounded-xl transition-all ${
                  active ? 'text-teal-600' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-bold">{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="absolute top-0.5 right-1 min-w-[16px] h-4 px-1 rounded-full bg-teal-700 text-white text-[10px] font-bold flex items-center justify-center">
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
