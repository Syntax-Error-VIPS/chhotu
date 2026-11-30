import React, { useState, useEffect, useMemo } from 'react';
import {
  Mic, MicOff, Home, ShoppingCart, Package, BookOpen,
  Sparkles, RefreshCw, X, AlertTriangle, Plus, Minus,
  RotateCcw, TrendingUp, CheckCircle2, Loader2, Moon, Sun,
  LogOut, User, FileText
} from 'lucide-react';
import { TRANSLATIONS } from './data/translations';
import {
  DEFAULT_USER, deriveShopId,
  getMockProducts, getMockCustomers, getMockLedger, getMockOrders,
  loadStorage, saveStorage
} from './data/mockData';
import { parseVoiceLocally } from './utils/voiceParser';
import {
  parseBillItems, exportBillPdf, exportAllBillsPdf, exportInventoryPdf,
  shareBillOnWhatsApp, shareUdhaarReminderOnWhatsApp
} from './utils/exportBill';
import AuthScreen from './components/AuthScreen';
import BillingTab from './components/BillingTab';
import StockTab from './components/StockTab';
import OrdersTab from './components/OrdersTab';
import UdhaarTab from './components/UdhaarTab';

export default function App() {
  const [isDarkMode, setIsDarkMode] = useState(() => loadStorage('chhotu_pos_dark', false));
  const [registeredUsers, setRegisteredUsers] = useState(() => loadStorage('chhotu_pos_users', [DEFAULT_USER]));
  const [currentUser, setCurrentUser] = useState(() => loadStorage('chhotu_pos_session', null));
  const [isLoggedIn, setIsLoggedIn] = useState(() => Boolean(loadStorage('chhotu_pos_session', null)));

  const [authMode, setAuthMode] = useState('login');
  const [loginInput, setLoginInput] = useState({ identifier: '', password: '' });
  const [signupInput, setSignupInput] = useState({ name: '', shopName: '', email: '', phone: '', password: '', gstin: '' });
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState('home');
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const [currentLang, setCurrentLang] = useState(() => loadStorage('chhotu_pos_lang', 'hi'));
  const uiLabels = TRANSLATIONS[currentLang] || TRANSLATIONS.hi;

  const shopId = useMemo(() => deriveShopId(currentUser), [currentUser]);
  const storageKey = (name) => `chhotu_pos_${shopId}_${name}`;

  // Store Data State
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [bills, setBills] = useState([]);
  const [orders, setOrders] = useState([]);

  // Cart & Udhaar Forms
  const [cart, setCart] = useState([]);
  const [inventorySearch, setInventorySearch] = useState('');
  const [orderCustomer, setOrderCustomer] = useState('Cash Customer');
  const [paymentMode, setPaymentMode] = useState('cash');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [udhaarForm, setUdhaarForm] = useState({ customerName: '', amount: '', type: 'credit', note: '' });

  // Voice & Undo State
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [aiProcessing, setAiProcessing] = useState(false);
  const [confirmationPending, setConfirmationPending] = useState(null);
  const [lastAction, setLastAction] = useState(null);
  const [manualInputOpen, setManualInputOpen] = useState(false);
  const [manualText, setManualText] = useState('');

  // Persist theme, language, auth
  useEffect(() => { saveStorage('chhotu_pos_dark', isDarkMode); }, [isDarkMode]);
  useEffect(() => { saveStorage('chhotu_pos_lang', currentLang); }, [currentLang]);
  useEffect(() => { saveStorage('chhotu_pos_users', registeredUsers); }, [registeredUsers]);
  useEffect(() => { saveStorage('chhotu_pos_session', isLoggedIn ? currentUser : null); }, [isLoggedIn, currentUser]);

  // Load shop-scoped data on login/shop change
  useEffect(() => {
    if (!isLoggedIn) return;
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
    setCart([]);
    setLastAction(null);
    setConfirmationPending(null);

    fetchAllData(!cachedProducts);
  }, [isLoggedIn, shopId]);

  // Persist shop-scoped state changes
  useEffect(() => { if (isLoggedIn && products.length > 0) saveStorage(storageKey('products'), products); }, [products, isLoggedIn, shopId]);
  useEffect(() => { if (isLoggedIn && customers.length > 0) saveStorage(storageKey('customers'), customers); }, [customers, isLoggedIn, shopId]);
  useEffect(() => { if (isLoggedIn) saveStorage(storageKey('ledger'), ledger); }, [ledger, isLoggedIn, shopId]);
  useEffect(() => { if (isLoggedIn) saveStorage(storageKey('bills'), bills); }, [bills, isLoggedIn, shopId]);
  useEffect(() => { if (isLoggedIn) saveStorage(storageKey('orders'), orders); }, [orders, isLoggedIn, shopId]);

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

  // Dynamic AI Insights computed from live inventory & bills
  const dynamicSuggestions = useMemo(() => {
    const list = [];
    const lowStockItems = products.filter(p => Number(p.stock) < 10);
    lowStockItems.slice(0, 3).forEach(p => {
      list.push({
        id: `low-${p.id}`,
        type: 'restock',
        product: p,
        title: `${p.name} Low Stock`,
        desc: `Only ${p.stock} ${p.unit} remaining. Restock recommended.`
      });
    });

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
        desc: `All ${products.length} items are well stocked above alert threshold.`
      });
    }
    return list;
  }, [products, bills]);

  const notifySuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3500);
  };

  const speak = (text) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = currentLang === 'en' ? 'en-IN' : 'hi-IN';
      window.speechSynthesis.speak(utterance);
    }
  };

  const saveUndoSnapshot = (label) => {
    setLastAction({
      label,
      products: products.map(p => ({ ...p })),
      customers: customers.map(c => ({ ...c })),
      ledger: ledger.map(l => ({ ...l })),
      bills: bills.map(b => ({ ...b }))
    });
  };

  const handleUndo = () => {
    if (!lastAction) return;
    setProducts(lastAction.products);
    setCustomers(lastAction.customers);
    setLedger(lastAction.ledger);
    setBills(lastAction.bills);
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

  const handleImmediateVoiceIntent = (result) => {
    if (result.intent === 'navigate_stock') {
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
      const salesTotal = bills.reduce((s, b) => s + Number(b.total || 0), 0);
      const msg = `Today's total sales: ₹${salesTotal} (${bills.length} bills)`;
      notifySuccess(msg);
      speak(`आज की कुल बिक्री ₹${salesTotal} है।`);
      return true;
    }
    if (result.intent === 'query_udhaar') {
      const target = result.customerName;
      if (!target || target === 'ALL') {
        const totalU = customers.reduce((s, c) => s + Number(c.balance || 0), 0);
        notifySuccess(`Total outstanding Udhaar: ₹${totalU}`);
        speak(`कुल बकाया उधार ₹${totalU} है।`);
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
        setErrorMsg("Could not detect command. Try e.g. '20 ki chini', 'Ramesh ke 200 udhaar', or 'stock dikhao'.");
      }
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

  const applyUdhaarLocally = (customerName, amount, type, note, orderItems = []) => {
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
        id: Date.now(),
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
    saveUndoSnapshot(`${type === 'credit' ? 'Add Udhaar' : 'Payment'} ₹${numericAmt}`);
    try {
      await fetch('/api/ledger', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shop_id: shopId,
          customer_name: customerName.trim(),
          amount: numericAmt,
          type,
          note: note || (type === 'credit' ? 'Udhaar entry' : 'Udhaar payment')
        })
      });
    } catch (e) {
      console.error('Ledger API fallback:', e);
    }
    applyUdhaarLocally(customerName, numericAmt, type, note, orderItems);
    if (type === 'credit') {
      notifySuccess(`₹${numericAmt} udhaar added for ${customerName.trim()}.`);
      speak(`${customerName.trim()} के खाते में ₹${numericAmt} उधार लिख दिए गए।`);
    } else {
      notifySuccess(`₹${numericAmt} payment recorded for ${customerName.trim()}.`);
      speak(`${customerName.trim()} के ₹${numericAmt} जमा दर्ज हो गए।`);
    }
  };

  // Cart & Stock handlers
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
    const customerName = paymentMode === 'udhaar' && orderCustomer === 'Cash Customer'
      ? (customers[0]?.name || 'Ramesh')
      : (orderCustomer || 'Cash Customer');

    saveUndoSnapshot(`Order ₹${totalAmount} (${orderItems.length} items)`);

    try {
      await fetch('/api/bills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shop_id: shopId, customer_name: customerName, items: orderItems, total: totalAmount })
      });
    } catch (e) {
      console.error('Bill API fallback:', e);
    }

    if (paymentMode === 'udhaar') {
      await recordUdhaarTransaction({
        customerName,
        amount: totalAmount,
        type: 'credit',
        note: `Cart order (${orderItems.length} items)`,
        orderItems
      });
    } else {
      applyOrderLocally(customerName, orderItems, totalAmount);
      notifySuccess(`Order placed (${orderItems.length} items) • ₹${totalAmount}`);
      speak(`${orderItems.length} आइटम का ₹${totalAmount} का बिल बन गया है।`);
    }

    setCart([]);
    setOrderCustomer('Cash Customer');
    setPaymentMode('cash');
    setPlacingOrder(false);
  };

  const handleRestockProduct = async (product, qtyToAdd) => {
    saveUndoSnapshot(`Restock ${product.name} +${qtyToAdd}`);
    const nextStock = Number((Number(product.stock) + Number(qtyToAdd)).toFixed(2));
    setProducts(prev => prev.map(p => p.id === product.id ? { ...p, stock: nextStock } : p));
    try {
      await fetch(`/api/products/${product.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stock: nextStock })
      });
    } catch (e) { console.error(e); }
    notifySuccess(`Restocked ${product.name} (+${qtyToAdd} ${product.unit})`);
  };

  const handleUpdateProduct = async (productId, updates) => {
    saveUndoSnapshot('Update Product');
    setProducts(prev => prev.map(p => p.id === productId ? { ...p, ...updates } : p));
    try {
      await fetch(`/api/products/${productId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
    } catch (e) { console.error(e); }
    notifySuccess('Product updated.');
  };

  const handleAddProduct = async (newProd) => {
    const item = { ...newProd, id: Date.now() };
    saveUndoSnapshot(`Add ${newProd.name}`);
    setProducts(prev => [item, ...prev]);
    try {
      await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...item, shop_id: shopId })
      });
    } catch (e) { console.error(e); }
    notifySuccess(`Added ${newProd.name} to inventory.`);
  };

  const handleCompletePendingOrder = async (order) => {
    const items = parseBillItems(order.items);
    saveUndoSnapshot(`Complete Order #${order.id}`);
    setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: 'Completed' } : o));
    applyOrderLocally(order.customer_name, items, Number(order.total || 0));
    try {
      await fetch(`/api/orders/${order.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Completed' })
      });
      await fetch('/api/bills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shop_id: shopId, customer_name: order.customer_name, items, total: order.total })
      });
    } catch (e) { console.error(e); }
    notifySuccess(`Order #${order.id} delivered & billed (₹${order.total}).`);
  };

  const handleCancelPendingOrder = async (orderId) => {
    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: 'Cancelled' } : o));
    try {
      await fetch(`/api/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Cancelled' })
      });
    } catch (e) { console.error(e); }
    notifySuccess(`Order #${orderId} cancelled.`);
  };

  // Editable Confirmation Card Actions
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
        saveUndoSnapshot(`Bill ₹${finalTotal}`);
        await fetch('/api/bills', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ shop_id: shopId, customer_name: customerName, items, total: finalTotal })
        });
        applyOrderLocally(customerName, items || [], finalTotal);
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
    } catch (e) {
      setErrorMsg("Error updating data.");
    }
    setConfirmationPending(null);
  };

  // Auth handlers
  const handleSignup = (e) => {
    e.preventDefault();
    setAuthError('');
    if (!signupInput.name || !signupInput.shopName || !signupInput.phone || !signupInput.email || !signupInput.password) {
      setAuthError('Please fill in all mandatory fields.');
      return;
    }
    const newUser = { ...signupInput, shopId: deriveShopId(signupInput) };
    setRegisteredUsers(prev => [...prev, newUser]);
    setCurrentUser(newUser);
    setIsLoggedIn(true);
    notifySuccess(`Welcome, ${newUser.name}!`);
  };

  const handleLogin = (e) => {
    e.preventDefault();
    setAuthError('');
    const found = registeredUsers.find(
      u => (u.phone === loginInput.identifier || u.email === loginInput.identifier) && u.password === loginInput.password
    );
    if (found) {
      setCurrentUser(found);
      setIsLoggedIn(true);
    } else {
      setAuthError('Invalid credentials.');
    }
  };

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
      />
    );
  }

  const shellCanvas = isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-[#FAFAFA] text-[#111827]';
  const shellMain = isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-white border-slate-100 shadow-[0_0_50px_rgba(0,0,0,0.02)]';
  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100 shadow-[0_2px_8px_rgba(0,0,0,0.02)]';
  const navBg = isDarkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-white/90 border-slate-100';

  return (
    <div className={`min-h-screen ${shellCanvas} font-sans flex flex-col items-center transition-colors duration-300`}>
      <div className={`w-full max-w-md min-h-screen border-x flex flex-col relative pb-24 ${shellMain}`}>

        {/* Header */}
        <header className={`px-6 py-5 border-b flex flex-col gap-4 sticky top-0 backdrop-blur-md z-30 ${isDarkMode ? 'bg-slate-950/85 border-slate-800' : 'bg-white/85 border-slate-100'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center border ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-100'}`}>
                <User className="w-5 h-5 text-slate-400" />
              </div>
              <div>
                <h2 className="font-semibold text-sm leading-none">{currentUser?.shopName}</h2>
                <p className="text-[11px] text-slate-400 mt-1">{currentUser?.name} • {shopId}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 rounded-full hover:bg-slate-500/10 text-slate-400 transition-colors" aria-label="Toggle theme">
                {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
              <select
                value={currentLang}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className={`text-[10px] font-bold px-2 py-1 rounded-lg border appearance-none cursor-pointer focus:outline-none ${isDarkMode ? 'border-slate-800 bg-slate-900 text-slate-200' : 'border-slate-100 bg-slate-50 text-slate-600'}`}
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
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            <button onClick={handleRunDemo} className={`text-[9px] font-bold uppercase tracking-widest text-slate-400 border px-3 py-1 rounded-full whitespace-nowrap transition-all ${isDarkMode ? 'border-slate-800 hover:text-white hover:border-white' : 'border-slate-100 hover:text-black hover:border-black'}`}>
              {uiLabels.runDemo}
            </button>
            <div className={`px-3 py-1 rounded-full border text-[9px] font-bold text-slate-400 whitespace-nowrap uppercase tracking-widest ${isDarkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-100 bg-slate-50'}`}>
              GST: {currentUser?.gstin || 'N/A'}
            </div>
            {lastAction && (
              <button
                onClick={handleUndo}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-500 text-[9px] font-bold uppercase tracking-wider whitespace-nowrap"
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

        <main className="flex-1 p-6 space-y-8 overflow-y-auto">
          {errorMsg && (
            <div className="bg-red-500/10 border border-red-500/30 text-red-500 p-3 rounded-xl text-[11px] font-medium flex items-center justify-between">
              <div className="flex items-center gap-2"><AlertTriangle className="w-3.5 h-3.5 shrink-0" />{errorMsg}</div>
              <X className="w-3.5 h-3.5 cursor-pointer shrink-0" onClick={() => setErrorMsg(null)} />
            </div>
          )}
          {successMsg && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 p-3 rounded-xl text-[11px] font-medium flex items-center justify-between">
              <div className="flex items-center gap-2"><CheckCircle2 className="w-3.5 h-3.5 shrink-0" />{successMsg}</div>
              <X className="w-3.5 h-3.5 cursor-pointer shrink-0" onClick={() => setSuccessMsg(null)} />
            </div>
          )}

          {activeTab === 'home' && (
            <div className="space-y-10">
              <div className="grid grid-cols-2 gap-4">
                <div className={`p-5 border rounded-2xl ${cardBg}`}>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{uiLabels.todaySales}</span>
                  <p className="text-xl font-semibold mt-1 tabular-nums">₹{bills.reduce((s, b) => s + Number(b.total || 0), 0)}</p>
                </div>
                <div className={`p-5 border rounded-2xl ${cardBg}`}>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{uiLabels.totalUdhaar}</span>
                  <p className="text-xl font-semibold mt-1 text-red-500 tabular-nums">₹{customers.reduce((s, c) => s + Number(c.balance || 0), 0)}</p>
                </div>
              </div>

              {/* Mic Section */}
              <div className="py-10 flex flex-col items-center space-y-6">
                <button
                  onClick={startListening}
                  className={`w-24 h-24 rounded-full flex items-center justify-center transition-all duration-500 relative ${
                    isListening
                      ? (isDarkMode ? 'bg-white text-black scale-110 shadow-2xl' : 'bg-black text-white scale-110 shadow-2xl')
                      : (isDarkMode ? 'bg-slate-900 border border-slate-800 text-slate-400 hover:border-slate-700' : 'bg-slate-50 border border-slate-100 shadow-sm text-slate-400 hover:border-slate-200')
                  }`}
                  aria-label="Start voice command"
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-8 h-8 animate-pulse" />
                      <div className={`absolute inset-0 rounded-full border-4 animate-ping opacity-20 ${isDarkMode ? 'border-white' : 'border-black'}`} />
                    </>
                  ) : <Mic className="w-8 h-8" />}
                </button>
                <div className="text-center space-y-2">
                  <h3 className="font-semibold">{uiLabels.speakTitle}</h3>
                  <p className="text-xs text-slate-400 italic">"{uiLabels.speakDesc}"</p>
                </div>
                {(transcript || interimTranscript) && (
                  <div className={`px-6 py-4 rounded-2xl text-sm border max-w-[90%] text-center leading-relaxed font-medium ${isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-100 text-slate-600'}`}>
                    {interimTranscript || transcript}
                  </div>
                )}
                {aiProcessing && <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 animate-pulse"><Loader2 className="w-3 h-3 animate-spin" /> ANALYZING VOICE...</div>}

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
                      className={`flex-1 px-4 py-2.5 text-sm border rounded-xl focus:outline-none ${isDarkMode ? 'bg-slate-900 border-slate-700 text-slate-100' : 'bg-white border-slate-200 text-slate-900 focus:border-black'}`}
                    />
                    <button
                      type="submit"
                      className={`px-4 py-2.5 rounded-xl text-xs font-bold hover:opacity-90 transition-all ${isDarkMode ? 'bg-white text-black' : 'bg-black text-white'}`}
                    >
                      Parse
                    </button>
                  </form>
                )}
              </div>

              {/* Editable Confirmation Card */}
              {confirmationPending && (
                <div className={`p-6 border rounded-[24px] shadow-xl space-y-5 ${cardBg}`}>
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
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                      confirmationPending.intent === 'udhaar_add'
                        ? 'bg-red-500/10 text-red-500'
                        : confirmationPending.intent === 'udhaar_repayment'
                          ? 'bg-emerald-500/10 text-emerald-500'
                          : confirmationPending.intent === 'stock_addition'
                            ? 'bg-amber-500/10 text-amber-500'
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
                        className={`text-right text-sm font-semibold px-2 py-1 rounded-lg border w-44 focus:outline-none ${isDarkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-black'}`}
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
                              <button
                                type="button"
                                onClick={() => adjustPendingItemQty(i, -1)}
                                className={`w-5 h-5 rounded flex items-center justify-center text-xs ${isDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-600'}`}
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => adjustPendingItemQty(i, 1)}
                                className={`w-5 h-5 rounded flex items-center justify-center text-xs ${isDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-600'}`}
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                          <span className="font-semibold tabular-nums">₹{it.price}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-4 border-t border-slate-500/10 flex items-center justify-between">
                    <span className="font-bold text-lg tabular-nums">₹{confirmationPending.totalAmount || confirmationPending.total || 0}</span>
                    <div className="flex gap-2">
                      <button
                        onClick={handleConfirmHaan}
                        disabled={!confirmationPending.items?.length}
                        className={`px-5 py-2 rounded-xl text-xs font-bold hover:opacity-90 active:scale-95 disabled:opacity-40 transition-all ${isDarkMode ? 'bg-white text-black' : 'bg-black text-white'}`}
                      >
                        {uiLabels.haanBtn}
                      </button>
                      <button
                        onClick={() => setConfirmationPending(null)}
                        className="px-5 py-2 border border-slate-500/20 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-500/10 transition-all"
                      >
                        {uiLabels.nahiBtn}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Live AI Insights */}
              <div className="space-y-4 pt-2">
                <h2 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-amber-400" />
                  {uiLabels.aiInsights}
                </h2>
                <div className="space-y-3">
                  {dynamicSuggestions.map(s => (
                    <div key={s.id} className={`p-4 border rounded-2xl relative overflow-hidden group flex items-center justify-between gap-3 ${cardBg}`}>
                      <div className={`absolute left-0 top-0 w-1 h-full ${s.type === 'restock' ? 'bg-red-400' : 'bg-amber-400'}`} />
                      <div className="pl-2 min-w-0">
                        <h4 className="text-xs font-semibold mb-1 flex items-center gap-2">
                          {s.type === 'restock' ? <Package className="w-3 h-3 text-red-400 shrink-0" /> : <TrendingUp className="w-3 h-3 text-amber-400 shrink-0" />}
                          {s.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 leading-relaxed">{s.desc}</p>
                      </div>
                      {s.product && (
                        <button
                          onClick={() => handleRestockProduct(s.product, 20)}
                          className={`px-3 py-1.5 rounded-xl text-[10px] font-bold shrink-0 transition-all ${isDarkMode ? 'bg-slate-800 text-white hover:bg-white hover:text-black' : 'bg-slate-100 text-slate-800 hover:bg-black hover:text-white'}`}
                        >
                          + Restock 20
                        </button>
                      )}
                    </div>
                  ))}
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
              orderCustomer={orderCustomer}
              setOrderCustomer={setOrderCustomer}
              paymentMode={paymentMode}
              setPaymentMode={setPaymentMode}
              placingOrder={placingOrder}
              addToCart={addToCart}
              updateCartQty={updateCartQty}
              removeFromCart={removeFromCart}
              onPlaceOrder={handlePlaceCartOrder}
            />
          )}

          {activeTab === 'stock' && (
            <StockTab
              isDarkMode={isDarkMode}
              uiLabels={uiLabels}
              products={products}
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
              onDownloadBillPdf={(b) => {
                exportBillPdf(b, currentUser);
                notifySuccess(`Downloaded Bill #${b.id}.pdf`);
              }}
              onDownloadAllBillsPdf={() => {
                exportAllBillsPdf(bills, currentUser);
                notifySuccess(`Downloaded ${bills.length} bills PDF.`);
              }}
              onShareBillWhatsApp={(b) => shareBillOnWhatsApp(b, currentUser)}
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
              onDownloadBillPdf={(b) => {
                exportBillPdf(b, currentUser);
                notifySuccess(`Downloaded Bill #${b.id}.pdf`);
              }}
              onRemindWhatsApp={(c) => shareUdhaarReminderOnWhatsApp(c, currentUser)}
            />
          )}
        </main>

        {/* Bottom Tab Bar */}
        <nav className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md backdrop-blur-xl border-t px-5 py-3 flex justify-between items-center z-40 ${navBg}`}>
          {[
            { id: 'home', icon: Home, label: uiLabels.homeTab },
            { id: 'billing', icon: ShoppingCart, label: uiLabels.billingTab, badge: cart.reduce((s, it) => s + it.qty, 0) },
            { id: 'stock', icon: Package, label: uiLabels.stockTab },
            { id: 'orders', icon: FileText, label: uiLabels.ordersTab, badge: bills.length },
            { id: 'udhaar', icon: BookOpen, label: uiLabels.udhaarTab }
          ].map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center gap-1 p-1 transition-all ${
                  active
                    ? (isDarkMode ? 'text-white' : 'text-black')
                    : 'text-slate-400 hover:text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[9px] font-bold">{tab.label}</span>
                {tab.badge > 0 && (
                  <span className={`absolute -top-0.5 right-0 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center ${
                    isDarkMode ? 'bg-white text-black' : 'bg-black text-white'
                  }`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

      </div>
    </div>
  );
}
