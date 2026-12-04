import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Mic, MicOff, Home, ShoppingCart, Package, BookOpen,
  RefreshCw, X, AlertTriangle, Plus, Minus, RotateCcw,
  TrendingUp, CheckCircle2, Loader2, Moon, Sun, Search,
  LogOut, FileText, Settings, Volume2, VolumeX, CloudOff, Wallet, Users, ChevronUp
} from 'lucide-react';
import { TRANSLATIONS } from './data/translations';
import {
  DEFAULT_USER, getMockProducts, getMockCustomers, getMockLedger, getMockOrders,
  deriveShopId, daysUntil, localDateStr, loadStorage, saveStorage
} from './data/mockData';
import { idbGet, idbSet } from './utils/indexedDb';
import { apiFetchWithAuth, createIdempotencyKey } from './utils/apiClient';
import { parseVoiceLocally } from './utils/voiceParser';
import {
  getSyncQueue, getFailedSyncQueue, clearFailedSyncQueue,
  enqueueSync, removeSyncByOpId, flushSyncQueue
} from './utils/offlineSync';
import {
  parseBillItems, exportBillPdf, exportAllBillsPdf, exportInventoryPdf,
  exportDayEndPdf, exportBillsCsv, exportGstr1Csv, exportInventoryCsv, exportLedgerCsv,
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
import CommandPaletteModal from './components/CommandPaletteModal';
import OperationsModal from './components/OperationsModal';
import { BrandMark, SalesAnalyticsChart, SkeletonCardGrid } from './components/PosVisuals';

const VOICE_HINTS_EN = [
  "2 kg sugar",
  "Ramesh 200 udhaar",
  "show stock"
];

const VOICE_HINTS_LOCAL = [
  "2 kg sugar",
  "20 ki chini",
  "Ramesh ke 200 udhaar"
];

function formatUnitCount(count, unit = 'unit') {
  const n = Number(count || 0);
  const clean = String(unit || 'unit').trim();
  if (n === 1) return `${n} ${clean}`;
  if (['kg', 'g', 'l', 'ltr', 'ml'].includes(clean.toLowerCase())) return `${n} ${clean}`;
  return clean.endsWith('s') ? `${n} ${clean}` : `${n} ${clean}s`;
}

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

async function pbkdf2Hash(password, existingSalt = null) {
  try {
    if (window.crypto?.subtle) {
      const saltBytes = existingSalt
        ? null
        : window.crypto.getRandomValues(new Uint8Array(16));
      const saltHex = existingSalt || Array.from(saltBytes).map(b => b.toString(16).padStart(2, '0')).join('');
      const keyMaterial = await window.crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(password),
        'PBKDF2',
        false,
        ['deriveBits']
      );
      const bits = await window.crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: new TextEncoder().encode(saltHex),
          iterations: 100000,
          hash: 'SHA-256'
        },
        keyMaterial,
        256
      );
      const digestHex = Array.from(new Uint8Array(bits)).map(b => b.toString(16).padStart(2, '0')).join('');
      return `pbkdf2_sha256$${saltHex}$${digestHex}`;
    }
  } catch {
    // WebCrypto unavailable (e.g. non-secure HTTP context)
  }
  return await sha256Hex(password);
}

async function verifyPasswordOffline(password, storedHash) {
  if (!storedHash) return false;
  if (String(storedHash).startsWith('pbkdf2_sha256$')) {
    const parts = String(storedHash).split('$');
    if (parts.length !== 3) return false;
    const candidate = await pbkdf2Hash(password, parts[1]);
    return candidate === storedHash;
  }
  const legacy = await sha256Hex(password);
  return legacy === storedHash;
}

const TAB_PATHS = {
  home: '/',
  billing: '/billing',
  orders: '/orders',
  stock: '/stock',
  udhaar: '/udhaar',
  profile: '/settings'
};

function parseTabFromPath(pathname) {
  if (!pathname) return 'home';
  const m = pathname.match(/^\/(billing|orders|stock|udhaar|settings)(?:\/|$)/);
  if (!m) return 'home';
  return m[1] === 'settings' ? 'profile' : m[1];
}

export default function App() {
  const [isDarkMode, setIsDarkMode] = useState(() => loadStorage('chhotu_pos_dark', false));
  const [isMuted, setIsMuted] = useState(() => loadStorage('chhotu_pos_muted', false));
  const [registeredUsers, setRegisteredUsers] = useState(() => loadStorage('chhotu_pos_users', []));
  const [rememberMe, setRememberMe] = useState(() => {
    try { return window.sessionStorage.getItem('chhotu_pos_remember') === '1'; } catch { return false; }
  });
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      if (window.sessionStorage.getItem('chhotu_pos_remember') === '1') {
        return JSON.parse(window.sessionStorage.getItem('chhotu_pos_session') || 'null');
      }
    } catch { /* ignore */ }
    return null;
  });
  const [authToken, setAuthToken] = useState(() => {
    try {
      if (window.sessionStorage.getItem('chhotu_pos_remember') === '1') {
        return window.sessionStorage.getItem('chhotu_pos_token') || null;
      }
    } catch { /* ignore */ }
    return null;
  });
  const [refreshToken, setRefreshToken] = useState(() => {
    try {
      if (window.sessionStorage.getItem('chhotu_pos_remember') === '1') {
        return window.sessionStorage.getItem('chhotu_pos_refresh') || null;
      }
    } catch { /* ignore */ }
    return null;
  });
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    try {
      return window.sessionStorage.getItem('chhotu_pos_remember') === '1'
        && Boolean(window.sessionStorage.getItem('chhotu_pos_session'));
    } catch {
      return false;
    }
  });

  const [authMode, setAuthMode] = useState('login');
  const [loginInput, setLoginInput] = useState({ identifier: '', password: '' });
  const [signupInput, setSignupInput] = useState({ name: '', shopName: '', email: '', phone: '', password: '', gstin: '', upiId: '' });
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState(() => parseTabFromPath(window.location.pathname));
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

  // Store Data State (IndexedDB-backed)
  const [loadingData, setLoadingData] = useState(false);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [bills, setBills] = useState([]);
  const [orders, setOrders] = useState([]);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [failedSyncCount, setFailedSyncCount] = useState(0);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [syncStatus, setSyncStatus] = useState(() => (typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'synced'));
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);

  // Operations State (Shifts, Staff, Audit, Suppliers, Command Bar)
  const [shiftInfo, setShiftInfo] = useState({ active: null, history: [], movements: [] });
  const [staffList, setStaffList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [suppliersData, setSuppliersData] = useState({ suppliers: [], purchases: [], payments: [] });
  const [opsModalMode, setOpsModalMode] = useState(null);
  const [commandOpen, setCommandOpen] = useState(false);

  // Cart, Hold Bills, Discount, GST, Receipt & Udhaar Forms
  const [cart, setCart] = useState([]);
  const [heldBills, setHeldBills] = useState([]);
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
  const [voicePhonePrompt, setVoicePhonePrompt] = useState(null);
  const [voicePhoneDraft, setVoicePhoneDraft] = useState({ name: '', phone: '' });
  const [manualInputOpen, setManualInputOpen] = useState(false);
  const [manualText, setManualText] = useState('');
  const [lastAction, setLastAction] = useState(null);

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const searchInputRef = useRef(null);
  const hydratedShopRef = useRef(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const authOpts = {
    token: authToken,
    refreshToken,
    onTokenRefreshed: (newTok, nextRef) => {
      setAuthToken(newTok);
      if (nextRef) setRefreshToken(nextRef);
    }
  };

  useEffect(() => {
    saveStorage('chhotu_pos_dark', isDarkMode);
    document.documentElement.classList.toggle('dark', Boolean(isDarkMode));
  }, [isDarkMode]);
  useEffect(() => {
    if (!isLoggedIn || customerOrderPreview) return;
    const targetPath = TAB_PATHS[activeTab] || '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ tab: activeTab }, '', targetPath);
    }
  }, [activeTab, isLoggedIn, customerOrderPreview]);
  useEffect(() => {
    const onPopState = () => {
      if (previewBill) { setPreviewBill(null); return; }
      if (commandOpen) { setCommandOpen(false); return; }
      if (opsModalMode) { setOpsModalMode(null); return; }
      if (voicePhonePrompt) { setVoicePhonePrompt(null); return; }
      setActiveTab(parseTabFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [previewBill, commandOpen, opsModalMode, voicePhonePrompt]);
  useEffect(() => { saveStorage('chhotu_pos_muted', isMuted); }, [isMuted]);
  useEffect(() => { saveStorage('chhotu_pos_lang', currentLang); }, [currentLang]);
  useEffect(() => { saveStorage('chhotu_pos_users', registeredUsers); }, [registeredUsers]);
  useEffect(() => {
    try {
      window.localStorage.removeItem('chhotu_pos_session');
      window.localStorage.removeItem('chhotu_pos_token');
      window.sessionStorage.setItem('chhotu_pos_remember', rememberMe ? '1' : '0');
      if (rememberMe && isLoggedIn && currentUser) {
        window.sessionStorage.setItem('chhotu_pos_session', JSON.stringify(currentUser));
        if (authToken) window.sessionStorage.setItem('chhotu_pos_token', authToken);
        if (refreshToken) window.sessionStorage.setItem('chhotu_pos_refresh', refreshToken);
      } else if (!rememberMe || !isLoggedIn) {
        window.sessionStorage.removeItem('chhotu_pos_session');
        window.sessionStorage.removeItem('chhotu_pos_token');
        window.sessionStorage.removeItem('chhotu_pos_refresh');
      }
    } catch {
      // Ignore sessionStorage errors
    }
  }, [rememberMe, isLoggedIn, currentUser, authToken, refreshToken]);

  useEffect(() => {
    if (!isLoggedIn && !urlOrderShopId) return;
    let active = true;
    hydratedShopRef.current = null;

    (async () => {
      const [p, c, l, b, o] = await Promise.all([
        idbGet(storageKey('products'), []),
        idbGet(storageKey('customers'), []),
        idbGet(storageKey('ledger'), []),
        idbGet(storageKey('bills'), []),
        idbGet(storageKey('orders'), [])
      ]);
      if (!active) return;
      const isDefaultShop = shopId === 'shop_01';
      setProducts(Array.isArray(p) && p.length > 0 ? p : (isDefaultShop ? getMockProducts() : []));
      setCustomers(Array.isArray(c) && c.length > 0 ? c : (isDefaultShop ? getMockCustomers() : []));
      setLedger(Array.isArray(l) && l.length > 0 ? l : (isDefaultShop ? getMockLedger() : []));
      setBills(Array.isArray(b) ? b : []);
      setOrders(Array.isArray(o) && o.length > 0 ? o : (isDefaultShop ? getMockOrders() : []));
      setPendingSyncCount(getSyncQueue(shopId).length);
      setFailedSyncCount(getFailedSyncQueue(shopId).length);
      hydratedShopRef.current = shopId;

      if (isLoggedIn) {
        const { remaining, failed } = await flushSyncQueue(shopId, authToken, authOpts).catch(() => ({
          remaining: getSyncQueue(shopId),
          failed: getFailedSyncQueue(shopId)
        }));
        if (!active) return;
        setPendingSyncCount(remaining.length);
        setFailedSyncCount((failed || []).length);
        fetchAllData();
      }
    })();

    return () => { active = false; };
  }, [shopId, isLoggedIn]);

  useEffect(() => {
    if (hydratedShopRef.current !== shopId) return;
    idbSet(storageKey('products'), products);
  }, [products, shopId]);
  useEffect(() => {
    if (hydratedShopRef.current !== shopId) return;
    idbSet(storageKey('customers'), customers);
  }, [customers, shopId]);
  useEffect(() => {
    if (hydratedShopRef.current !== shopId) return;
    idbSet(storageKey('ledger'), ledger);
  }, [ledger, shopId]);
  useEffect(() => {
    if (hydratedShopRef.current !== shopId) return;
    idbSet(storageKey('bills'), bills);
  }, [bills, shopId]);
  useEffect(() => {
    if (hydratedShopRef.current !== shopId) return;
    idbSet(storageKey('orders'), orders);
  }, [orders, shopId]);

  useEffect(() => {
    const onOnline = async () => {
      setIsOnline(true);
      const { flushed, remaining, failed } = await flushSyncQueue(shopId, authToken, authOpts);
      setPendingSyncCount(remaining.length);
      setFailedSyncCount((failed || []).length);
      if (flushed > 0) {
        notifySuccess(`Synced ${flushed} offline change(s) to server.`);
      }
      fetchAllData({ silent: true });
    };
    const onOffline = () => {
      setIsOnline(false);
      setSyncStatus('offline');
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [shopId, authToken, refreshToken]);

  // Background live poll & window focus refetch for multi-counter / storefront sync
  useEffect(() => {
    if (!isLoggedIn || customerOrderPreview || !authToken) return undefined;
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        fetchAllData({ silent: true });
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    const interval = setInterval(() => {
      if (navigator.onLine && document.visibilityState === 'visible') {
        fetchAllData({ silent: true });
      }
    }, 30000);
    return () => {
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      clearInterval(interval);
    };
  }, [isLoggedIn, customerOrderPreview, authToken, shopId]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!isLoggedIn || customerOrderPreview) return;
      if (e.key === 'Escape' && voicePhonePrompt) {
        setVoicePhonePrompt(null);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen(prev => !prev);
        return;
      }
      const tag = e.target?.tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (e.key === '/' && !typing && !commandOpen) {
        e.preventDefault();
        setActiveTab('billing');
        setTimeout(() => searchInputRef.current?.focus(), 60);
      } else if (e.code === 'Space' && !typing && activeTab === 'home' && !previewBill && !commandOpen && !opsModalMode && !voicePhonePrompt) {
        e.preventDefault();
        startListening();
      } else if (e.key === 'Enter' && !typing && confirmationPending && !commandOpen && !voicePhonePrompt) {
        e.preventDefault();
        handleConfirmHaan();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  useEffect(() => {
    if (!accountMenuOpen && !mobileMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (accountMenuOpen && accountMenuRef.current && !accountMenuRef.current.contains(e.target)) {
        setAccountMenuOpen(false);
      }
    };
    const onKeyEsc = (e) => {
      if (e.key === 'Escape') {
        setAccountMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyEsc);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyEsc);
    };
  }, [accountMenuOpen, mobileMenuOpen]);

  const fetchAllData = async ({ silent = false } = {}) => {
    if (!silent) setLoadingData(true);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSyncStatus('offline');
      if (!silent) setLoadingData(false);
      return;
    }
    if (!authToken) {
      setSyncStatus('offline');
      if (!silent) setLoadingData(false);
      return;
    }
    setSyncStatus('syncing');
    try {
      const fetchJson = async (url) => {
        const res = await apiFetchWithAuth(url, {}, authOpts);
        return { ok: res.ok, status: res.status, data: res.ok ? await res.json().catch(() => null) : null };
      };
      const [pRes, cRes, lRes, bRes, oRes, sRes, stRes, aRes] = await Promise.all([
        fetchJson('/api/products').catch(() => ({ ok: false, status: 0, data: null })),
        fetchJson('/api/customers').catch(() => ({ ok: false, status: 0, data: null })),
        fetchJson('/api/ledger').catch(() => ({ ok: false, status: 0, data: null })),
        fetchJson('/api/bills').catch(() => ({ ok: false, status: 0, data: null })),
        fetchJson('/api/orders').catch(() => ({ ok: false, status: 0, data: null })),
        fetchJson('/api/shifts/current').catch(() => ({ ok: false, status: 0, data: null })),
        fetchJson('/api/staff').catch(() => ({ ok: false, status: 0, data: null })),
        fetchJson('/api/audit-logs').catch(() => ({ ok: false, status: 0, data: null }))
      ]);
      if (Array.isArray(pRes.data)) setProducts(pRes.data);
      if (Array.isArray(cRes.data)) setCustomers(cRes.data);
      if (Array.isArray(lRes.data)) setLedger(lRes.data);
      if (Array.isArray(bRes.data)) setBills(bRes.data.map(b => ({ ...b, items: parseBillItems(b.items) })));
      if (Array.isArray(oRes.data)) setOrders(oRes.data);
      if (sRes.data) setShiftInfo(sRes.data);
      if (Array.isArray(stRes.data)) setStaffList(stRes.data);
      if (Array.isArray(aRes.data)) setAuditLogs(aRes.data);

      if (pRes.ok && bRes.ok) {
        setSyncStatus('synced');
      } else if (pRes.status === 0 || bRes.status === 0 || pRes.status === 401 || bRes.status === 401) {
        setSyncStatus('offline');
      } else {
        setSyncStatus('error');
      }
    } catch (e) {
      console.error(e);
      setSyncStatus('offline');
    } finally {
      if (!silent) setLoadingData(false);
    }
  };

  const apiWriteOrQueue = async (url, method, body, { allowQueue = true } = {}) => {
    const idempotencyKey = method === 'POST' ? createIdempotencyKey() : null;
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (idempotencyKey) headers['X-Idempotency-Key'] = idempotencyKey;
      const res = await apiFetchWithAuth(
        url,
        { method, headers, body: body ? JSON.stringify(body) : undefined },
        authOpts
      );
      if (!res.ok) {
        if (res.status >= 400 && res.status < 500) {
          const err = await res.json().catch(() => ({}));
          if (err?.detail) setErrorMsg(err.detail);
          return { data: null, opId: null, blocked: true };
        }
        throw new Error(`HTTP ${res.status}`);
      }
      return { data: await res.json(), opId: null };
    } catch {
      if (!allowQueue) return { data: null, opId: null };
      const nextQueue = enqueueSync(shopId, { url, method, body, idempotencyKey });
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
    lowStockItems.slice(0, 3).forEach(p => {
      list.push({
        id: `low-${p.id}`,
        type: 'restock',
        product: p,
        title: p.name,
        desc: `${formatUnitCount(p.stock, p.unit)} remaining · Reorder`
      });
    });

    const expiringSoon = products.filter(p => daysUntil(p.expiry) <= 45);
    if (expiringSoon.length > 0) {
      const ex = expiringSoon[0];
      list.push({
        id: `exp-${ex.id}`,
        type: 'expiry',
        title: `${ex.name} expires in ${daysUntil(ex.expiry)}d`,
        desc: `${formatUnitCount(ex.stock, ex.unit)} in batch (${ex.expiry})`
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
          title: `Top seller: ${topEntry[0]}`,
          desc: `${formatUnitCount(topEntry[1], 'unit')} billed`
        });
      }
    }

    if (list.length === 0) {
      list.push({
        id: 'healthy',
        type: 'trend',
        title: 'Stock levels healthy',
        desc: products.length > 0 ? `All ${products.length} items stocked above threshold.` : 'Load your catalog or add items to begin billing.'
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
          const res = await apiFetchWithAuth('/api/ai/parse-audio', { method: 'POST', body: fd }, authOpts);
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
      const res = await apiFetchWithAuth(
        '/api/ai/parse-voice',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rawText,
            language: LANG_BCP47[currentLang] || 'hi-IN',
            catalog: products,
            shopId
          })
        },
        authOpts
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      let aiResult = await res.json();
      if (handleImmediateVoiceIntent(aiResult)) return;
      if (!aiResult || !Array.isArray(aiResult.items) || aiResult.items.length === 0) {
        setErrorMsg(aiResult?.speakResponse || "Could not match available items in your command.");
        return;
      }
      aiResult = resolveUdhaarRepaymentAmount(aiResult);
      const matchedCust = customers.find(c => c.name.toLowerCase() === String(aiResult.customerName || '').toLowerCase());
      const resolvedPhone = aiResult.customerPhone || (matchedCust?.phone && matchedCust.phone !== 'N/A' ? matchedCust.phone : '');
      const hydratedResult = { ...aiResult, customerPhone: resolvedPhone };
      setConfirmationPending(hydratedResult);
      speak(hydratedResult.speakResponse);
    } catch {
      let localFallback = parseVoiceLocally(rawText, products, customers);
      if (handleImmediateVoiceIntent(localFallback)) return;
      if (localFallback.items.length > 0) {
        localFallback = resolveUdhaarRepaymentAmount(localFallback);
        const matchedCust = customers.find(c => c.name.toLowerCase() === String(localFallback.customerName || '').toLowerCase());
        const resolvedPhone = localFallback.customerPhone || (matchedCust?.phone && matchedCust.phone !== 'N/A' ? matchedCust.phone : '');
        const hydratedLocal = { ...localFallback, customerPhone: resolvedPhone };
        setConfirmationPending(hydratedLocal);
        speak(hydratedLocal.speakResponse);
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
    const createdBill = {
      id: extras.id || Date.now(),
      customer_name: customerName || 'Cash Customer',
      customer_phone: extras.customerPhone || '',
      items: orderItems,
      invoice_number: extras.invoice_number || undefined,
      subtotal: extras.subtotal ?? totalAmount,
      discount: extras.discount ?? 0,
      gst_rate: extras.gstRate ?? 0,
      gst_amount: extras.gstAmount ?? 0,
      cgst_amount: extras.cgst_amount ?? 0,
      sgst_amount: extras.sgst_amount ?? 0,
      igst_amount: extras.igst_amount ?? 0,
      payment_mode: extras.paymentMode || 'cash',
      paid_amount: extras.paidAmount ?? (extras.paymentMode === 'udhaar' ? 0 : totalAmount),
      udhaar_amount: extras.udhaarAmount ?? (extras.paymentMode === 'udhaar' ? totalAmount : 0),
      tendered_amount: extras.tenderedAmount ?? null,
      change_returned: extras.changeReturned ?? 0,
      is_return: Boolean(extras.is_return),
      original_bill_id: extras.original_bill_id ?? null,
      cashier_name: currentUser?.name || '',
      total: totalAmount,
      date: new Date().toISOString()
    };
    setBills(prev => [createdBill, ...prev]);
    return createdBill;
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
    if (!customerName?.trim() || Number.isNaN(numericAmt) || numericAmt <= 0) return null;
    const cleanName = customerName.trim();
    const realItems = orderItems.filter(it => it.unit !== 'entry' && it.unit !== 'payment');
    const opIds = [];

    let createdBillObj = null;
    let alreadyLedgerSynced = false;
    let syncedCustId = customerId;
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
      if (billRes.blocked) return null;
      if (billRes.opId) opIds.push(billRes.opId);
      const createdRow = Array.isArray(billRes.data) ? billRes.data[0] : billRes.data;
      const createdBillId = createdRow?.id;
      alreadyLedgerSynced = Boolean(createdRow?.ledger_synced);
      syncedCustId = createdRow?.customer_id || customerId;
      createdBillObj = applyOrderLocally(cleanName, realItems, createdRow?.total ?? numericAmt, {
        id: createdBillId,
        invoice_number: createdRow?.invoice_number,
        paymentMode: 'udhaar',
        paidAmount: 0,
        udhaarAmount: createdRow?.udhaar_amount ?? numericAmt
      });
    }

    let resolvedId = null;
    let resolvedCustId = syncedCustId;
    if (!alreadyLedgerSynced) {
      const ledgerRes = await apiWriteOrQueue('/api/ledger', 'POST', {
        shop_id: shopId,
        customer_id: syncedCustId,
        customer_name: cleanName,
        amount: numericAmt,
        type,
        note: note || (type === 'credit' ? 'Udhaar added' : 'Payment received')
      });
      if (ledgerRes.opId) opIds.push(ledgerRes.opId);
      resolvedId = ledgerRes.data?.id;
      resolvedCustId = ledgerRes.data?.customer_id || syncedCustId;
    }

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
    return createdBillObj;
  };

  const handleQuickAddCustomer = async (name, phone = '') => {
    const clean = (name || '').trim();
    if (!clean) return null;
    const existing = customers.find(c => c.name.toLowerCase() === clean.toLowerCase());
    if (existing) {
      if (phone.trim() && phone.trim() !== existing.phone) {
        await handleUpdateCustomerPhone(existing.id, phone.trim());
      }
      setOrderCustomer(existing.name);
      return existing;
    }
    const cleanPhone = phone.trim() || 'N/A';
    const res = await apiWriteOrQueue('/api/customers', 'POST', { name: clean, phone: cleanPhone });
    const created = (res.data && res.data.id)
      ? res.data
      : { id: Date.now(), name: clean, phone: cleanPhone, balance: 0 };
    setCustomers(prev => [created, ...prev.filter(c => c.id !== created.id)]);
    setOrderCustomer(created.name);
    notifySuccess(`Added customer ${created.name}`);
    return created;
  };

  const handleUpdateCustomerPhone = async (customerId, phone) => {
    setCustomers(prev => prev.map(c => c.id === customerId ? { ...c, phone } : c));
    if (customerId < 1000000000000) {
      await apiWriteOrQueue(`/api/customers/${customerId}`, 'PUT', { phone });
    }
    notifySuccess('Customer WhatsApp number saved.');
  };

  const handleUpdateCustomerDetails = async (customerId, updates) => {
    setCustomers(prev => prev.map(c => c.id === customerId ? { ...c, ...updates } : c));
    if (customerId < 1000000000000) {
      const res = await apiWriteOrQueue(`/api/customers/${customerId}`, 'PUT', updates);
      if (res.blocked) return;
    }
    notifySuccess('Customer details & credit settings saved.');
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

  const handleHoldCurrentBill = () => {
    if (cart.length === 0) return;
    setHeldBills(prev => [...prev, { id: Date.now(), cart: [...cart], orderCustomer }]);
    setCart([]);
    setOrderCustomer('Cash Customer');
    notifySuccess('Bill parked on Hold. Serve next customer.');
  };

  const handleResumeHeldBill = (holdId) => {
    const target = heldBills.find(h => h.id === holdId);
    if (!target) return;
    if (cart.length > 0) {
      setHeldBills(prev => [
        ...prev.filter(h => h.id !== holdId),
        { id: Date.now(), cart: [...cart], orderCustomer }
      ]);
    } else {
      setHeldBills(prev => prev.filter(h => h.id !== holdId));
    }
    setCart(target.cart);
    setOrderCustomer(target.orderCustomer || 'Cash Customer');
    notifySuccess('Resumed parked bill.');
  };

  const upsertCustomerPhone = async (rawName, rawPhone) => {
    const cleanName = String(rawName || '').trim();
    const cleanPhone = String(rawPhone || '').trim();
    if (!cleanPhone && (!cleanName || cleanName === 'Cash Customer')) return;
    const effectiveName = cleanName && cleanName !== 'Cash Customer' ? cleanName : `Customer ${cleanPhone.slice(-4)}`;
    const existing = customers.find(c => c.name.toLowerCase() === effectiveName.toLowerCase());
    if (existing) {
      if (cleanPhone && cleanPhone !== existing.phone) {
        await handleUpdateCustomerPhone(existing.id, cleanPhone);
      }
      return existing;
    }
    return handleQuickAddCustomer(effectiveName, cleanPhone || 'N/A');
  };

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
      hsn_code: item.hsn_code || '',
      is_wholesale: Boolean(item.is_wholesale)
    }));

    const totalAmount = totals?.total ?? Number(orderItems.reduce((sum, it) => sum + it.price, 0).toFixed(2));
    const mode = totals?.paymentMode || paymentMode;
    const paidAmount = totals?.paidAmount ?? (mode === 'udhaar' ? 0 : totalAmount);
    const udhaarAmount = totals?.udhaarAmount ?? (mode === 'udhaar' ? totalAmount : 0);

    const requestedName = totals?.customerName || orderCustomer || 'Cash Customer';
    const customerName = (mode === 'udhaar' || mode === 'split') && requestedName === 'Cash Customer'
      ? (customers[0]?.name || 'Credit Customer')
      : requestedName;
    const customerPhone = (totals?.customerPhone || '').trim();
    const persistedCust = customerPhone ? await upsertCustomerPhone(customerName, customerPhone) : null;
    const selectedCustObj = persistedCust || customers.find(c => c.name.toLowerCase() === customerName.toLowerCase());

    const billRes = await apiWriteOrQueue('/api/bills', 'POST', {
      shop_id: shopId,
      customer_name: customerName,
      customer_id: (selectedCustObj?.id && selectedCustObj.id < 1000000000000) ? selectedCustObj.id : null,
      items: orderItems,
      subtotal: totals?.subtotal ?? totalAmount,
      discount: totals?.discount ?? 0,
      gst_rate: totals?.gstRate ?? 0,
      gst_amount: totals?.gstAmount ?? 0,
      tax_inclusive: Boolean(totals?.taxInclusive),
      upi_ref: totals?.upiRef || '',
      payment_mode: mode,
      paid_amount: paidAmount,
      udhaar_amount: udhaarAmount,
      tendered_amount: totals?.tenderedAmount ?? null,
      change_returned: totals?.changeReturned ?? 0,
      cashier_name: currentUser?.name || '',
      total: totalAmount
    });
      const createdRow = Array.isArray(billRes.data) ? billRes.data[0] : billRes.data;
      const createdBillId = createdRow?.id;
      if (billRes.blocked) {
        setPlacingOrder(false);
        return;
      }

    saveUndoSnapshot(
      `Bill ₹${totalAmount} (${orderItems.length} items)`,
      createdBillId ? { method: 'DELETE', url: `/api/bills/${createdBillId}` } : null,
      [billRes.opId]
    );

    const createdBillObj = applyOrderLocally(customerName, orderItems, createdRow?.total ?? totalAmount, {
      ...totals,
      id: createdBillId,
      customerPhone,
      invoice_number: createdRow?.invoice_number,
      cgst_amount: createdRow?.cgst_amount,
      sgst_amount: createdRow?.sgst_amount,
      igst_amount: createdRow?.igst_amount,
      upi_ref: createdRow?.upi_ref || totals?.upiRef || '',
      tax_inclusive: Boolean(createdRow?.tax_inclusive ?? totals?.taxInclusive),
      paymentMode: mode,
      paidAmount,
      udhaarAmount
    });

    if (mode === 'udhaar' || (mode === 'split' && udhaarAmount > 0)) {
      const creditAmt = mode === 'udhaar' ? (createdRow?.total ?? totalAmount) : udhaarAmount;
      if (createdRow?.ledger_synced) {
        applyUdhaarLocally(
          customerName,
          creditAmt,
          'credit',
          `Bill ${createdRow?.invoice_number || `#${createdBillId}`}`,
          null,
          createdRow?.customer_id || selectedCustObj?.id || null
        );
        notifySuccess(`Bill generated & added ₹${creditAmt} Udhaar for ${customerName}`);
        speak(`${customerName} के खाते में ₹${creditAmt} उधार जोड़ा गया।`);
      } else {
        await recordUdhaarTransaction({
          customerId: selectedCustObj?.id || null,
          customerName,
          amount: creditAmt,
          type: 'credit',
          note: mode === 'split' ? `Split Bill #${createdBillId || 'POS'} (Paid ₹${paidAmount})` : `Bill #${createdBillId || 'POS'} (${orderItems.length} items)`,
          orderItems,
          skipBillCreation: true
        });
      }
    } else {
      notifySuccess(`Bill generated (${orderItems.length} items) • ₹${totalAmount}`);
      speak(`${orderItems.length} आइटम का ₹${totalAmount} का बिल बन गया है।`);
    }

    setPreviewBill(createdBillObj);
    setCart([]);
    setDiscountInput('');
    setSplitCashAmount('');
    setGstRate(0);
    setOrderCustomer('Cash Customer');
    setPaymentMode('cash');
    setPlacingOrder(false);
  };

  const handleReturnBill = async (origBill, selectedItems = null) => {
    const items = selectedItems && selectedItems.length > 0 ? selectedItems : parseBillItems(origBill.items);
    if (items.length === 0) return;
    const returnTotal = Number(items.reduce((s, it) => s + Number(it.price || 0), 0).toFixed(2));
    const res = await apiWriteOrQueue('/api/bills', 'POST', {
      shop_id: shopId,
      customer_name: origBill.customer_name || 'Cash Customer',
      customer_id: origBill.customer_id || null,
      items,
      total: returnTotal,
      payment_mode: origBill.payment_mode || 'cash',
      is_return: true,
      original_bill_id: origBill.id
    });
    if (res.blocked) return;
    const createdRow = Array.isArray(res.data) ? res.data[0] : res.data;
    applyOrderLocally(origBill.customer_name, items, returnTotal, {
      id: createdRow?.id,
      invoice_number: createdRow?.invoice_number,
      is_return: true,
      original_bill_id: origBill.id,
      paymentMode: origBill.payment_mode || 'cash'
    });
    if (origBill.payment_mode === 'udhaar' || origBill.payment_mode === 'split') {
      const creditBack = origBill.payment_mode === 'udhaar' ? returnTotal : Math.min(returnTotal, Number(origBill.udhaar_amount || 0));
      if (creditBack > 0 && origBill.customer_name) {
        await recordUdhaarTransaction({
          customerId: origBill.customer_id || null,
          customerName: origBill.customer_name,
          amount: creditBack,
          type: 'payment',
          note: `Credit Note Return for ${origBill.invoice_number || `Bill #${origBill.id}`}`,
          skipBillCreation: true
        });
      }
    }
    notifySuccess(`Recorded Credit Note / Return (₹${returnTotal}) for Bill #${origBill.id}`);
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

  const handleInstallStarterKit = async () => {
    const res = await apiWriteOrQueue('/api/products/starter-kit', 'POST', {});
    if (res.data?.products) {
      setProducts(res.data.products);
      notifySuccess(`Loaded ${res.data.products.length} starter SKUs into your catalog.`);
    }
  };

  const handleBulkImportProducts = async (items) => {
    const res = await apiWriteOrQueue('/api/products/bulk', 'POST', { items });
    if (res.blocked) return;
    const importedList = res.data?.products || items.map((it, idx) => ({ ...it, id: Date.now() + idx }));
    setProducts(prev => [...importedList, ...prev]);
    notifySuccess(`Imported ${importedList.length} product(s) into catalog.`);
  };

  const handleRecordPurchase = async (purchasePayload) => {
    const res = await apiWriteOrQueue('/api/purchases', 'POST', purchasePayload);
    if (res.blocked) return;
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

  const handleRefreshSuppliers = async () => {
    try {
      const res = await apiFetchWithAuth('/api/suppliers', {}, authOpts);
      if (res.ok) setSuppliersData(await res.json());
    } catch {
      // Ignore offline fetch
    }
  };

  const handlePaySupplier = async (payload) => {
    const res = await apiWriteOrQueue('/api/suppliers/pay', 'POST', payload, { allowQueue: false });
    if (res.blocked) return;
    notifySuccess(`Recorded ₹${payload.amount} payment to ${payload.supplier_name}.`);
    await handleRefreshSuppliers();
  };

  const handleAdjustStock = async (payload) => {
    const res = await apiWriteOrQueue('/api/stock-adjustments', 'POST', payload, { allowQueue: false });
    if (res.blocked) return;
    setProducts(prev => prev.map(p => (
      p.id === payload.product_id
        ? { ...p, stock: res.data?.new_stock ?? Math.max(0, Number((Number(p.stock) + Number(payload.delta)).toFixed(3))) }
        : p
    )));
    notifySuccess(`Adjusted stock (${payload.delta > 0 ? `+${payload.delta}` : payload.delta} • ${payload.reason}).`);
  };

  const handleRecordCashMovement = async (payload) => {
    const res = await apiWriteOrQueue('/api/shifts/movements', 'POST', payload, { allowQueue: false });
    if (res.data) {
      const delta = payload.movement_type === 'cash_in' ? Number(payload.amount) : -Number(payload.amount);
      setShiftInfo(prev => ({
        ...prev,
        active: prev.active
          ? { ...prev.active, expected_cash: Number((Number(prev.active.expected_cash || 0) + delta).toFixed(2)) }
          : null,
        movements: [res.data, ...(prev.movements || [])]
      }));
      notifySuccess(`Logged petty cash movement (₹${payload.amount})`);
    }
  };

  const handleOpenShift = async (payload) => {
    const res = await apiWriteOrQueue('/api/shifts/open', 'POST', payload, { allowQueue: false });
    if (res.data) {
      setShiftInfo(prev => ({ ...prev, active: res.data }));
      notifySuccess(`Cash drawer opened with ₹${res.data.opening_float}`);
    }
  };

  const handleCloseShift = async (payload) => {
    const res = await apiWriteOrQueue('/api/shifts/close', 'POST', payload, { allowQueue: false });
    if (res.data) {
      setShiftInfo(prev => ({ ...prev, active: null, history: [res.data, ...(prev.history || [])] }));
      notifySuccess(`Shift closed • Variance ₹${res.data.variance}`);
      setOpsModalMode(null);
    }
  };

  const handleAddStaff = async (payload) => {
    const res = await apiWriteOrQueue('/api/staff', 'POST', payload, { allowQueue: false });
    if (res.data) {
      setStaffList(prev => [...prev, res.data]);
      notifySuccess(`Added ${res.data.name} (${res.data.role})`);
    }
  };

  const handleSwitchPin = async (pin) => {
    const res = await apiWriteOrQueue('/api/staff/switch-pin', 'POST', { pin }, { allowQueue: false });
    if (res.data?.token && res.data?.staff) {
      setAuthToken(res.data.token);
      if (res.data.refreshToken) setRefreshToken(res.data.refreshToken);
      setCurrentUser(prev => ({ ...prev, name: res.data.staff.name, role: res.data.staff.role }));
      notifySuccess(`Counter switched to ${res.data.staff.name} (${res.data.staff.role})`);
      setOpsModalMode(null);
    }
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
    const orderObj = {
      id: created?.id || Date.now(),
      tracking_code: created?.tracking_code || `ORD-${Date.now().toString().slice(-4)}`,
      customer_name: orderPayload.customer_name,
      phone: orderPayload.phone,
      delivery_address: orderPayload.delivery_address || '',
      delivery_slot: orderPayload.delivery_slot || '',
      items: orderPayload.items,
      total: orderPayload.total,
      status: 'Pending',
      created_at: new Date().toISOString()
    };
    setOrders(prev => [orderObj, ...prev]);
    notifySuccess(`New storefront order received from ${orderPayload.customer_name}!`);
    return orderObj;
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

  const executeVoiceConfirm = async (pendingObj) => {
    if (!pendingObj) return;
    const { intent, items, total, customerName, customerPhone, totalAmount, rawText } = pendingObj;
    const voicePayMode = pendingObj.paymentMode || 'cash';
    const finalTotal = Number(total || totalAmount || 0);
    const cleanPhone = String(customerPhone || '').trim();
    const cleanName = String(customerName || '').trim() || 'Cash Customer';
    try {
      if ((intent === 'billing' || intent === 'udhaar_add') && cleanPhone) {
        await upsertCustomerPhone(cleanName, cleanPhone);
      }

      if (intent === 'billing' && voicePayMode === 'udhaar') {
        const custTarget = (!cleanName || cleanName === 'Cash Customer') ? (customers[0]?.name || 'Credit Customer') : cleanName;
        const createdBillObj = await recordUdhaarTransaction({
          customerName: custTarget,
          amount: finalTotal,
          type: 'credit',
          note: rawText || 'Voice Udhaar Bill',
          orderItems: items || []
        });
        if (createdBillObj) setPreviewBill({ ...createdBillObj, customer_phone: cleanPhone });
      } else if (intent === 'billing') {
        const matchedCust = customers.find(c => c.name.toLowerCase() === cleanName.toLowerCase());
        const billRes = await apiWriteOrQueue('/api/bills', 'POST', {
          shop_id: shopId,
          customer_name: cleanName,
          customer_id: matchedCust?.id || null,
          items,
          total: finalTotal,
          payment_mode: voicePayMode,
          cashier_name: currentUser?.name || ''
        });
        const createdRow = Array.isArray(billRes.data) ? billRes.data[0] : billRes.data;
        const createdId = createdRow?.id;
        saveUndoSnapshot(
          `Bill ₹${finalTotal}`,
          createdId ? { method: 'DELETE', url: `/api/bills/${createdId}` } : null,
          [billRes.opId]
        );
        const createdBillObj = applyOrderLocally(cleanName, items || [], createdRow?.total ?? finalTotal, {
          id: createdId,
          invoice_number: createdRow?.invoice_number,
          cgst_amount: createdRow?.cgst_amount,
          sgst_amount: createdRow?.sgst_amount,
          igst_amount: createdRow?.igst_amount,
          customerPhone: cleanPhone,
          paymentMode: voicePayMode
        });
        setPreviewBill(createdBillObj);
        notifySuccess(`Bill of ₹${createdBillObj.total} generated for ${cleanName}.`);
        speak(`${cleanName === 'Cash Customer' ? 'आपका' : cleanName + ' का'} ₹${createdBillObj.total} का बिल बन गया है।`);
      } else if (intent === 'udhaar_add') {
        const createdBillObj = await recordUdhaarTransaction({
          customerName: cleanName,
          amount: finalTotal,
          type: 'credit',
          note: rawText || 'Voice Udhaar',
          orderItems: items || []
        });
        if (createdBillObj) setPreviewBill({ ...createdBillObj, customer_phone: cleanPhone });
      } else if (intent === 'udhaar_repayment') {
        await recordUdhaarTransaction({
          customerName: cleanName,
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

  const handleConfirmHaan = async () => {
    if (!confirmationPending) return;
    if (confirmationPending.intent === 'billing' || confirmationPending.intent === 'udhaar_add') {
      const digits = String(confirmationPending.customerPhone || '').replace(/\D/g, '');
      if (digits.length < 10) {
        setVoicePhoneDraft({
          name: confirmationPending.customerName === 'Cash Customer' ? '' : (confirmationPending.customerName || ''),
          phone: confirmationPending.customerPhone || ''
        });
        setVoicePhonePrompt(confirmationPending);
        return;
      }
    }
    await executeVoiceConfirm(confirmationPending);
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

  const handleImportBackupJson = async (data) => {
    saveUndoSnapshot('Restore JSON Backup');
    if (Array.isArray(data.products)) setProducts(data.products);
    if (Array.isArray(data.customers)) setCustomers(data.customers);
    if (Array.isArray(data.ledger)) setLedger(data.ledger);
    if (Array.isArray(data.bills)) setBills(data.bills);
    if (Array.isArray(data.orders)) setOrders(data.orders);
    await apiWriteOrQueue('/api/backup/restore', 'POST', {
      products: Array.isArray(data.products) ? data.products : [],
      customers: Array.isArray(data.customers) ? data.customers : [],
      ledger: Array.isArray(data.ledger) ? data.ledger : [],
      bills: Array.isArray(data.bills) ? data.bills : [],
      orders: Array.isArray(data.orders) ? data.orders : []
    });
    notifySuccess('Store backup restored & synced!');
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
        const pwHash = await pbkdf2Hash(signupInput.password);
        const user = { ...data.user, passwordHash: pwHash };
        setRegisteredUsers(prev => [...prev, user]);
        setCurrentUser(user);
        setAuthToken(data.token || null);
        setRefreshToken(data.refreshToken || null);
        setIsLoggedIn(true);
        notifySuccess(`Welcome, ${user.name}!`);
        return;
      }
      if (res.status >= 400 && res.status < 500) {
        const err = await res.json().catch(() => ({}));
        const msg = Array.isArray(err?.detail)
          ? err.detail.map(d => d.msg).join(', ')
          : (err?.detail || (res.status === 409 ? 'Account already exists with this phone or email.' : 'Unable to register account.'));
        setAuthError(msg);
        return;
      }
    } catch {
      // Offline fallback below
    }

    const pwHash = await pbkdf2Hash(signupInput.password);
    const newUser = {
      name: signupInput.name.trim(),
      shopName: signupInput.shopName.trim(),
      email: signupInput.email.trim().toLowerCase(),
      phone: signupInput.phone.trim(),
      passwordHash: pwHash,
      role: 'owner',
      gstin: signupInput.gstin || '',
      upiId: signupInput.upiId || `${signupInput.phone}@upi`,
      address: '',
      shopId: deriveShopId(signupInput)
    };
    setRegisteredUsers(prev => [...prev, newUser]);
    setCurrentUser(newUser);
    setAuthToken(null);
    setRefreshToken(null);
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
        setRefreshToken(data.refreshToken || null);
        setIsLoggedIn(true);
        return;
      }
      if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 422 || res.status === 429) {
        const err = await res.json().catch(() => ({}));
        setAuthError(err.detail || 'Invalid credentials.');
        return;
      }
    } catch {
      // Offline fallback below
    }

    const ident = loginInput.identifier.trim().toLowerCase();
    const candidates = [...registeredUsers, DEFAULT_USER];
    let found = null;
    for (const u of candidates) {
      const matchIdent = u.phone === loginInput.identifier.trim() || u.email?.toLowerCase() === ident;
      if (!matchIdent) continue;
      if (u.passwordHash && (await verifyPasswordOffline(loginInput.password, u.passwordHash))) {
        found = u;
        break;
      }
    }
    if (found) {
      const { passwordHash: _omitHash, ...safeUser } = found;
      setCurrentUser(safeUser);
      setIsLoggedIn(true);
    } else {
      setAuthError('Invalid credentials.');
    }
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
        setAuthError(data.detail || 'Unable to generate verification code');
        return null;
      }
      return data;
    } catch {
      setAuthError('Server unavailable for verification while offline.');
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
        setAuthError(data.detail || 'Invalid code or password');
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
    if (authToken) {
      fetch('/api/auth/logout', { method: 'POST', headers: { Authorization: `Bearer ${authToken}` } }).catch(() => {});
    }
    setIsLoggedIn(false);
    setAuthToken(null);
    setRefreshToken(null);
    setCurrentUser(null);
    try {
      window.sessionStorage.removeItem('chhotu_pos_session');
      window.sessionStorage.removeItem('chhotu_pos_token');
      window.sessionStorage.removeItem('chhotu_pos_refresh');
    } catch {
      // Ignore storage error
    }
  };

  const handleLogoutAllDevices = async () => {
    if (authToken) {
      await fetch('/api/auth/logout-all', { method: 'POST', headers: { Authorization: `Bearer ${authToken}` } }).catch(() => {});
    }
    notifySuccess('Signed out across all active counters and devices.');
    handleSignOut();
  };

  if (customerOrderPreview) {
    return (
      <CustomerOrderView
        shopName={currentUser?.shopName || 'Storefront'}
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
        currentLang={currentLang}
        onChangeLang={handleLanguageChange}
        authMode={authMode}
        setAuthMode={setAuthMode}
        authError={authError}
        setAuthError={setAuthError}
        loginInput={loginInput}
        setLoginInput={setLoginInput}
        signupInput={signupInput}
        setSignupInput={setSignupInput}
        rememberMe={rememberMe}
        setRememberMe={setRememberMe}
        onLogin={handleLogin}
        onSignup={handleSignup}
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

  const pendingOrderCount = orders.filter(o => (o.status || 'Pending') === 'Pending').length;
  const mobileBottomNav = [
    { id: 'home', icon: Home, label: uiLabels.homeTab },
    { id: 'billing', icon: ShoppingCart, label: uiLabels.billingTab, badge: cart.reduce((s, it) => s + it.qty, 0) },
    { id: 'orders', icon: FileText, label: uiLabels.ordersTab, badge: pendingOrderCount },
    { id: 'stock', icon: Package, label: uiLabels.stockTab, badge: lowStockCount > 0 ? lowStockCount : 0 },
    { id: 'udhaar', icon: BookOpen, label: uiLabels.udhaarTab }
  ];

  const showOnboarding = !onboardingDismissed && (products.length === 0 || bills.length === 0);

  return (
    <div className="min-h-screen bg-canvas text-slate-900 dark:text-slate-100 md:flex transition-colors duration-200">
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
      <aside className="hidden md:flex md:w-60 lg:w-64 md:flex-col md:sticky md:top-0 md:h-screen bg-elevated/60 dark:bg-surface border-r border-hairline shrink-0">
        <div className="px-4 py-4 flex items-center gap-3">
          <BrandMark logoUrl={currentUser?.logoUrl || ''} />
          <div className="min-w-0">
            <h1 className="text-sm font-semibold truncate text-zinc-900 dark:text-zinc-100">{currentUser?.shopName || 'Chhotu POS'}</h1>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">Counter &amp; Khata</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-1 space-y-0.5 overflow-y-auto">
          {sidebarNav.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'stock') setStockInitialFilter('All');
                  setActiveTab(tab.id);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${
                  active
                    ? 'bg-surface shadow-xs border border-hairline text-zinc-900 dark:text-zinc-100 font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 font-medium hover:bg-surface/60 hover:text-zinc-900 dark:hover:text-zinc-100 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${active ? 'text-brand-700 dark:text-teal-400' : ''}`} />
                  <span>{tab.label}</span>
                </span>
                {tab.badge > 0 && (
                  <span className={`text-[11px] font-semibold numeral ${
                    active
                      ? 'px-1.5 py-0.5 rounded-md bg-brand-700 text-white'
                      : 'text-zinc-400 dark:text-zinc-500'
                  }`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div ref={accountMenuRef} className="p-3 border-t border-hairline relative">
          {accountMenuOpen && (
            <div className="absolute bottom-full left-3 right-3 mb-2 rounded-xl border border-hairline bg-surface shadow-xl p-1.5 z-40 space-y-1">
              <button
                type="button"
                onClick={() => { setAccountMenuOpen(false); setOpsModalMode('shift'); }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-elevated transition-colors"
              >
                <span className="flex items-center gap-2">
                  <Wallet className="w-3.5 h-3.5 text-brand-700 dark:text-teal-400" />
                  <span>{uiLabels.cashDrawer || 'Cash Drawer'}</span>
                </span>
                <span className={`inline-flex items-center gap-1 text-[10px] font-semibold ${shiftInfo?.active ? 'text-emerald-600 dark:text-emerald-400' : 'text-zinc-400'}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${shiftInfo?.active ? 'bg-emerald-500' : 'bg-zinc-400'}`} />
                  {shiftInfo?.active ? 'Open' : 'Closed'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => { setAccountMenuOpen(false); setOpsModalMode('staff'); }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-elevated transition-colors"
              >
                <Users className="w-3.5 h-3.5 text-brand-700 dark:text-teal-400" />
                <span>{uiLabels.staffPin || 'Staff & PIN'}</span>
              </button>

              <div className="my-1 border-t border-hairline" />

              <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-zinc-500 dark:text-zinc-400">Language</span>
                <select
                  value={currentLang}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="ui-input !py-1 !px-2 !text-xs font-medium"
                >
                  <option value="hi">Hindi (HI)</option>
                  <option value="en">English (EN)</option>
                  <option value="mr">Marathi (MR)</option>
                  <option value="gu">Gujarati (GU)</option>
                  <option value="ta">Tamil (TA)</option>
                  <option value="Bhojpuri">Bhojpuri (BH)</option>
                  <option value="Maithili">Maithili (MA)</option>
                </select>
              </div>

              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-elevated transition-colors"
              >
                <span className="flex items-center gap-2">
                  {isMuted ? <VolumeX className="w-3.5 h-3.5 text-zinc-400" /> : <Volume2 className="w-3.5 h-3.5 text-zinc-500" />}
                  <span>Voice prompts</span>
                </span>
                <span className="text-[11px] text-zinc-500">{isMuted ? 'Muted' : 'On'}</span>
              </button>

              <button
                type="button"
                onClick={() => setIsDarkMode(!isDarkMode)}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-elevated transition-colors"
              >
                <span className="flex items-center gap-2">
                  {isDarkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-zinc-500" />}
                  <span>Appearance</span>
                </span>
                <span className="text-[11px] text-zinc-500">{isDarkMode ? 'Dark' : 'Light'}</span>
              </button>

              <div className="my-1 border-t border-hairline" />

              <button
                type="button"
                onClick={() => { setAccountMenuOpen(false); handleSignOut(); }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{uiLabels.signOut || 'Sign Out'}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setAccountMenuOpen(prev => !prev)}
            aria-expanded={accountMenuOpen}
            className="w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl hover:bg-surface transition-colors text-left"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-brand-700/12 text-brand-700 dark:text-teal-300 font-semibold text-xs flex items-center justify-center shrink-0">
                {(currentUser?.name || 'OP').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate text-zinc-900 dark:text-zinc-100">{currentUser?.name || 'Owner'}</p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate capitalize">
                  {currentUser?.role || 'owner'} · Drawer {shiftInfo?.active ? 'open' : 'closed'}
                </p>
              </div>
            </div>
            <ChevronUp className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${accountMenuOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </aside>

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col pb-24 md:pb-6">
        <header className="sticky top-0 z-30 bg-surface/95 border-b border-hairline px-4 md:px-8 h-14 flex items-center justify-between gap-3 backdrop-blur-md">
          <div className="flex items-center gap-3 min-w-0">
            <div className="md:hidden"><BrandMark size="sm" logoUrl={currentUser?.logoUrl || ''} /></div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold truncate text-zinc-900 dark:text-zinc-100">
                {sidebarNav.find(t => t.id === activeTab)?.label || 'Counter'}
              </h2>
              <p className="text-xs text-zinc-500 truncate md:hidden">{currentUser?.shopName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-hairline bg-elevated/60 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-zinc-400" />
              <span>{uiLabels.quickJump || 'Quick Jump'}</span>
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface border border-hairline text-zinc-400">Ctrl+K</kbd>
            </button>

            {failedSyncCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  const failedList = getFailedSyncQueue(shopId);
                  setErrorMsg(failedList.map(f => `${f.url}: ${f.error}`).join(' | '));
                  clearFailedSyncQueue(shopId);
                  setFailedSyncCount(0);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-red-500/12 text-red-600 dark:text-red-400 text-xs font-medium numeral"
                title="View rejected offline mutations & dismiss"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Failed ({failedSyncCount})
              </button>
            ) : pendingSyncCount > 0 ? (
              <button
                type="button"
                onClick={async () => {
                  const { flushed, remaining, failed } = await flushSyncQueue(shopId, authToken, authOpts);
                  setPendingSyncCount(remaining.length);
                  setFailedSyncCount((failed || []).length);
                  if (flushed > 0) notifySuccess(`Synced ${flushed} item(s).`);
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-500/12 text-amber-700 dark:text-amber-300 text-xs font-medium numeral"
              >
                <CloudOff className="w-3.5 h-3.5" />
                Pending ({pendingSyncCount})
              </button>
            ) : !isOnline ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-amber-600 bg-amber-500/10">
                <CloudOff className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            ) : !authToken || syncStatus === 'offline' ? (
              <button
                type="button"
                onClick={() => fetchAllData()}
                title="Running on local browser storage"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-hairline bg-elevated/50 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-zinc-400" />
                <span className="hidden sm:inline">Local Mode</span>
                <RefreshCw className={`w-3 h-3 text-zinc-400 ${loadingData ? 'animate-spin' : ''}`} />
              </button>
            ) : syncStatus === 'error' ? (
              <button
                type="button"
                onClick={() => fetchAllData()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-600 bg-red-500/10 hover:bg-red-500/15"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Retry Sync</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => fetchAllData()}
                title="Refresh store data"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-hairline bg-elevated/50 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                <span className="hidden sm:inline">{uiLabels.syncedLabel || 'Synced'}</span>
                <RefreshCw className={`w-3 h-3 text-zinc-400 ${loadingData ? 'animate-spin' : ''}`} />
              </button>
            )}

            {lastAction && (
              <button
                type="button"
                onClick={handleUndo}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-brand-700/30 bg-brand-700/10 text-brand-700 dark:text-teal-300 text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {uiLabels.undoBtn}
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden w-9 h-9 rounded-full bg-brand-700/12 border border-hairline text-brand-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center shrink-0"
              aria-label="Open store menu"
            >
              {(currentUser?.name || 'OP').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()}
            </button>
          </div>
        </header>

        <main className={`flex-1 w-full mx-auto space-y-5 sm:space-y-6 ${activeTab === 'billing' ? 'px-3.5 py-3.5 md:p-5 max-w-[1440px]' : 'px-3.5 py-4 sm:p-5 md:px-8 md:py-6 max-w-[1440px]'}`}>
          {loadingData && products.length === 0 ? (
            <SkeletonCardGrid
              isDarkMode={isDarkMode}
              count={4}
              variant={activeTab === 'stock' ? 'table' : activeTab === 'billing' ? 'split' : 'cards'}
            />
          ) : (
            <>
              {activeTab === 'home' && (
                <div className="space-y-5">
                  {showOnboarding && (
                    <div className="ui-surface overflow-hidden">
                      <div className="px-4 py-3 border-b border-hairline bg-brand-700/5 flex items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold">Store Setup Checklist</h3>
                          <p className="text-xs text-slate-500">Complete these steps to launch your counter</p>
                        </div>
                        <button type="button" onClick={() => setOnboardingDismissed(true)} className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
                          Dismiss
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-hairline text-xs">
                        <div className="p-4 space-y-1.5">
                          <p className="font-bold">1. Tax &amp; UPI Details</p>
                          <p className="text-slate-500">{currentUser?.upiId ? `UPI set (${currentUser.upiId})` : 'Set GSTIN & UPI ID for QR invoices'}</p>
                          <button type="button" onClick={() => setActiveTab('profile')} className="text-brand-700 dark:text-teal-400 font-semibold hover:underline">
                            Configure Profile
                          </button>
                        </div>
                        <div className="p-4 space-y-1.5">
                          <p className="font-bold numeral">2. Inventory Catalog ({products.length} SKUs)</p>
                          <p className="text-slate-500">{products.length > 0 ? 'Catalog ready' : 'Load 20 Kirana SKUs or upload CSV'}</p>
                          {products.length === 0 ? (
                            <button type="button" onClick={handleInstallStarterKit} className="text-brand-700 dark:text-teal-400 font-semibold hover:underline">
                              Load Starter Catalog
                            </button>
                          ) : (
                            <button type="button" onClick={() => setActiveTab('stock')} className="text-brand-700 dark:text-teal-400 font-semibold hover:underline">
                              Manage Stock
                            </button>
                          )}
                        </div>
                        <div className="p-4 space-y-1.5">
                          <p className="font-bold">3. Cash Drawer &amp; First Bill</p>
                          <p className="text-slate-500">{shiftInfo?.active ? 'Cash shift open' : 'Open galla float & create first bill'}</p>
                          <button type="button" onClick={() => setActiveTab('billing')} className="text-brand-700 dark:text-teal-400 font-semibold hover:underline">
                            Open POS Register
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Mobile-First Counter Stack (Voice Hero first on phones, KPI strip top on desktop) */}
                  {(() => {
                    const activeUdhaarCount = customers.filter(c => Number(c.balance || 0) > 0).length;
                    const pendingHomeOrders = orders.filter(o => (o.status || 'Pending') === 'Pending');
                    const overdueHomeCustomers = customers
                      .filter(c => Number(c.balance || 0) > 0)
                      .sort((a, b) => Number(b.balance || 0) - Number(a.balance || 0))
                      .slice(0, 3);
                    const recentHomeBills = bills.slice(0, 4);
                    const voiceHints = currentLang === 'en' ? VOICE_HINTS_EN : VOICE_HINTS_LOCAL;

                    const confirmationCard = confirmationPending ? (
                      <div aria-live="polite" className="ui-surface p-4 sm:p-5 border-2 border-brand-700/70 shadow-sm space-y-4 modal-enter">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                            {confirmationPending.intent === 'udhaar_add'
                              ? 'Confirm udhaar debit'
                              : confirmationPending.intent === 'udhaar_repayment'
                                ? 'Confirm udhaar payment'
                                : confirmationPending.intent === 'stock_addition'
                                  ? 'Confirm stock addition'
                                  : uiLabels.confirmTitle}
                          </span>
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                            confirmationPending.intent === 'udhaar_add'
                              ? 'bg-red-500/12 text-red-600'
                              : confirmationPending.intent === 'udhaar_repayment'
                                ? 'bg-emerald-500/12 text-emerald-600'
                                : confirmationPending.intent === 'stock_addition'
                                  ? 'bg-amber-500/12 text-amber-600'
                                  : 'bg-brand-700/12 text-brand-700 dark:text-teal-300'
                          }`}>
                            {confirmationPending.intent === 'udhaar_add' ? 'Udhaar' : confirmationPending.intent === 'udhaar_repayment' ? 'Payment' : confirmationPending.intent === 'stock_addition' ? 'Restock' : 'Bill'}
                          </span>
                        </div>

                        <div className="space-y-3">
                          <div className="space-y-2 pb-2 border-b border-hairline">
                            <div className="flex justify-between items-center gap-2">
                              <span className="text-xs font-medium text-zinc-500">Customer</span>
                              <input
                                type="text"
                                value={confirmationPending.customerName || ''}
                                onChange={(e) => setConfirmationPending({ ...confirmationPending, customerName: e.target.value })}
                                className="ui-input !w-44 text-right font-semibold"
                              />
                            </div>
                            {(confirmationPending.intent === 'billing' || confirmationPending.intent === 'udhaar_add') && (
                              <div className="flex justify-between items-center gap-2">
                                <span className="text-xs font-medium text-zinc-500">Mobile no.</span>
                                <input
                                  type="tel"
                                  inputMode="tel"
                                  placeholder="WhatsApp / Mobile"
                                  value={confirmationPending.customerPhone || ''}
                                  onChange={(e) => setConfirmationPending({ ...confirmationPending, customerPhone: e.target.value })}
                                  className="ui-input !w-44 text-right font-semibold numeral"
                                />
                              </div>
                            )}
                          </div>

                          {confirmationPending.items?.map((it, i) => (
                            <div key={i} className="flex items-center justify-between text-sm gap-2">
                              <span className="font-medium truncate">
                                {it.name} <span className="text-xs text-zinc-500 numeral">({it.qty} {it.unit || 'unit'})</span>
                              </span>
                              <div className="flex items-center gap-2 shrink-0">
                                {confirmationPending.intent !== 'udhaar_repayment' && it.unit !== 'entry' && (
                                  <div className="flex items-center gap-1">
                                    <button type="button" onClick={() => adjustPendingItemQty(i, -1)} className="w-8 h-8 sm:w-7 sm:h-7 rounded-md border border-hairline bg-elevated flex items-center justify-center"><Minus className="w-3.5 h-3.5" /></button>
                                    <button type="button" onClick={() => adjustPendingItemQty(i, 1)} className="w-8 h-8 sm:w-7 sm:h-7 rounded-md border border-hairline bg-elevated flex items-center justify-center"><Plus className="w-3.5 h-3.5" /></button>
                                  </div>
                                )}
                                <span className="font-bold numeral">₹{it.price}</span>
                              </div>
                            </div>
                          ))}

                          {Array.isArray(confirmationPending.unavailableItems) && confirmationPending.unavailableItems.length > 0 && (
                            <div className="p-2.5 rounded-lg border border-red-500/30 bg-red-500/10 text-red-600 text-xs">
                              <p className="font-semibold">Unavailable / Insufficient stock: {confirmationPending.unavailableItems.join(', ')}</p>
                            </div>
                          )}

                          {confirmationPending.intent === 'billing' && (
                            <div className="grid grid-cols-3 gap-1.5 pt-1">
                              {[
                                { id: 'cash', label: 'Cash' },
                                { id: 'upi', label: 'UPI QR' },
                                { id: 'udhaar', label: 'Udhaar' }
                              ].map(pm => (
                                <button
                                  key={pm.id}
                                  type="button"
                                  onClick={() => setConfirmationPending({ ...confirmationPending, paymentMode: pm.id })}
                                  className={`py-2 sm:py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                                    (confirmationPending.paymentMode || 'cash') === pm.id
                                      ? 'bg-brand-700 text-white border-brand-700'
                                      : 'border-hairline bg-elevated/60 text-zinc-600 dark:text-zinc-300'
                                  }`}
                                >
                                  {pm.label}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="pt-3 border-t border-hairline flex items-center justify-between">
                          <span className="font-bold text-lg numeral">₹{confirmationPending.totalAmount || confirmationPending.total || 0}</span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={handleConfirmHaan}
                              disabled={!confirmationPending.items?.length}
                              className="px-4 py-2.5 sm:py-2 rounded-lg text-xs font-semibold bg-brand-700 text-white hover:bg-brand-800 disabled:opacity-40"
                            >
                              {uiLabels.haanBtn}
                            </button>
                            <button type="button" onClick={() => setConfirmationPending(null)} className="px-4 py-2.5 sm:py-2 border border-hairline rounded-lg text-xs font-semibold text-zinc-500 hover:bg-elevated">
                              {uiLabels.nahiBtn}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : null;

                    return (
                      <div className="flex flex-col gap-5 sm:gap-6">
                        <div className="order-2 lg:order-1 ui-surface grid grid-cols-3 divide-x divide-hairline overflow-hidden">
                          <button
                            type="button"
                            onClick={() => setActiveTab('orders')}
                            className="p-3 sm:p-5 text-left hover:bg-elevated/50 transition-colors min-w-0"
                          >
                            <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400 block truncate">
                              {currentLang === 'en' ? "Today's sales" : uiLabels.todaySales}
                            </span>
                            <p className="text-lg sm:text-2xl font-bold mt-1 numeral tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
                              ₹{dayEndSummary.salesTotal}
                            </p>
                            <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 sm:mt-1 numeral truncate">
                              {dayEndSummary.estProfit > 0 ? (
                                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                  Profit ₹{dayEndSummary.estProfit}
                                </span>
                              ) : (
                                <span>{dayEndSummary.billCount} {dayEndSummary.billCount === 1 ? 'bill' : 'bills'}</span>
                              )}
                              {dayEndSummary.estProfit > 0 && (
                                <span className="hidden sm:inline"> · {dayEndSummary.billCount} {dayEndSummary.billCount === 1 ? 'bill' : 'bills'}</span>
                              )}
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveTab('udhaar')}
                            className="p-3 sm:p-5 text-left hover:bg-elevated/50 transition-colors min-w-0"
                          >
                            <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400 block truncate">
                              {currentLang === 'en' ? 'Udhaar' : uiLabels.totalUdhaar}
                            </span>
                            <p className={`text-lg sm:text-2xl font-bold mt-1 numeral tracking-tight truncate ${dayEndSummary.totalOutstanding > 0 ? 'text-red-600 dark:text-red-400' : 'text-zinc-900 dark:text-zinc-100'}`}>
                              ₹{dayEndSummary.totalOutstanding}
                            </p>
                            <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 sm:mt-1 numeral truncate">
                              {activeUdhaarCount} {activeUdhaarCount === 1 ? 'account' : 'accounts'}
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setStockInitialFilter('Low Stock');
                              setActiveTab('stock');
                            }}
                            className="p-3 sm:p-5 text-left hover:bg-elevated/50 transition-colors min-w-0"
                          >
                            <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400 block truncate">
                              {currentLang === 'en' ? 'Low stock' : uiLabels.lowStock}
                            </span>
                            <p className={`text-lg sm:text-2xl font-bold mt-1 numeral tracking-tight truncate ${lowStockCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                              {lowStockCount} {lowStockCount === 1 ? 'item' : 'items'}
                            </p>
                            <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 sm:mt-1 truncate">
                              {lowStockCount > 0 ? 'Reorder' : 'Stocked'}
                            </p>
                          </button>
                        </div>

                        {/* Balanced 2-Column Voice-First Workspace */}
                        <div className="order-1 lg:order-2 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
                          <div className="lg:col-span-6 space-y-5 sm:space-y-6">
                            {/* HERO: Voice-First Billing & Khata Console (Primary USP) */}
                            <section className="ui-surface overflow-hidden">
                              <div className="px-4 py-2.5 border-b border-hairline bg-elevated/40 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-300">
                                  <span className={`w-2 h-2 rounded-full shrink-0 ${isListening ? 'bg-red-500 animate-ping' : 'bg-emerald-500'}`} />
                                  <span>{isListening ? 'Listening now · tap Stop when done' : 'Voice Counter · Hindi & English'}</span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('billing')}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-teal-400 hover:underline shrink-0"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>{uiLabels.billingTab || 'New Bill'}</span>
                                </button>
                              </div>

                              <div className="px-5 py-7 sm:py-9 flex flex-col items-center text-center space-y-4 sm:space-y-5">
                                <div className={`p-3 rounded-full transition-all duration-300 ${
                                  isListening
                                    ? 'bg-red-500/15 ring-4 ring-red-500/25'
                                    : 'bg-brand-700/10 ring-1 ring-brand-700/20 hover:bg-brand-700/15'
                                }`}>
                                  <button
                                    type="button"
                                    onClick={startListening}
                                    aria-label="Toggle voice listening"
                                    className={`w-28 h-28 rounded-full flex flex-col items-center justify-center gap-1 transition-all duration-200 relative shadow-lg ${
                                      isListening
                                        ? 'bg-red-600 text-white shadow-red-600/30 scale-105'
                                        : 'bg-brand-700 text-white shadow-brand-700/25 hover:bg-brand-800 hover:scale-[1.03] active:scale-95'
                                    }`}
                                  >
                                    {isListening ? (
                                      <>
                                        <MicOff className="w-10 h-10" />
                                        <span className="text-[11px] font-semibold tracking-wide uppercase">Stop</span>
                                        <span className="absolute inset-0 rounded-full border-2 border-red-400 animate-ping opacity-35" />
                                      </>
                                    ) : (
                                      <>
                                        <Mic className="w-11 h-11" strokeWidth={2} />
                                        <span className="text-[11px] font-semibold tracking-wide">
                                          {currentLang === 'en' ? 'Tap to Speak' : 'बोलें'}
                                        </span>
                                      </>
                                    )}
                                  </button>
                                </div>

                                {isListening && (
                                  <div className="flex items-center gap-1.5 h-4">
                                    {[0, 0.15, 0.3, 0.15, 0].map((delay, idx) => (
                                      <span key={idx} className="w-1 h-4 bg-red-500 rounded-full voice-bar" style={{ animationDelay: `${delay}s` }} />
                                    ))}
                                  </div>
                                )}

                                <div className="space-y-1.5 max-w-md">
                                  <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                                    {uiLabels.speakTitle}
                                  </h3>
                                  <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                                    Try:{' '}
                                    {voiceHints.map((hint, idx) => (
                                      <React.Fragment key={hint}>
                                        {idx > 0 && <span className="mx-1.5 text-zinc-300 dark:text-zinc-700">·</span>}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setTranscript(hint);
                                            processVoiceInput(hint);
                                          }}
                                          className="hover:text-brand-700 dark:hover:text-teal-300 underline decoration-dotted underline-offset-4 transition-colors"
                                        >
                                          &ldquo;{hint}&rdquo;
                                        </button>
                                      </React.Fragment>
                                    ))}
                                  </p>
                                </div>

                                {(transcript || interimTranscript || aiProcessing) && (
                                  <div aria-live="polite" className="w-full px-3.5 py-2.5 rounded-lg border border-hairline bg-elevated/60 flex items-center justify-between gap-2 text-xs">
                                    <div className="flex items-center gap-2 min-w-0">
                                      {aiProcessing && (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-700 dark:text-teal-400 shrink-0" />
                                      )}
                                      <span className="font-medium truncate text-zinc-800 dark:text-zinc-200">
                                        {aiProcessing ? 'Processing command…' : (interimTranscript || transcript)}
                                      </span>
                                    </div>
                                    {!aiProcessing && (
                                      <button
                                        type="button"
                                        onClick={() => { setTranscript(''); setInterimTranscript(''); }}
                                        className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0"
                                      >
                                        Clear
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>

                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  if (!manualText.trim()) return;
                                  setTranscript(manualText);
                                  processVoiceInput(manualText);
                                  setManualText('');
                                }}
                                className="border-t border-hairline bg-elevated/35 px-3.5 py-2 flex items-center gap-2"
                              >
                                <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-zinc-400 shrink-0" />
                                <input
                                  type="text"
                                  value={manualText}
                                  onChange={(e) => setManualText(e.target.value)}
                                  placeholder={currentLang === 'en'
                                    ? 'Or type bill / udhaar (e.g. "2 kg sugar")…'
                                    : `या लिखकर बिल बनाएं — "${uiLabels.speakDesc}"`}
                                  className="flex-1 min-w-0 bg-transparent border-0 text-base sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none py-1.5"
                                />
                                <button
                                  type="submit"
                                  disabled={!manualText.trim()}
                                  className="h-9 sm:h-8 px-3.5 rounded-lg bg-brand-700 text-white hover:bg-brand-800 text-xs font-semibold disabled:opacity-35 transition-colors shrink-0"
                                >
                                  Go
                                </button>
                              </form>
                            </section>

                            <div className="lg:hidden">{confirmationCard}</div>

                            {/* Priority First-Screen Widget: Pending Storefront Orders */}
                            <section className="space-y-2.5">
                              <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                  Storefront orders
                                  {pendingHomeOrders.length > 0 && (
                                    <span className="ml-2 text-xs font-medium text-amber-600 dark:text-amber-400 numeral">
                                      ({pendingHomeOrders.length} pending)
                                    </span>
                                  )}
                                </h3>
                                <button
                                  type="button"
                                  onClick={() => setActiveTab('orders')}
                                  className="text-xs font-medium text-zinc-500 hover:text-brand-700 dark:hover:text-teal-400"
                                >
                                  View all
                                </button>
                              </div>

                              <div className="ui-surface divide-y divide-hairline overflow-hidden">
                                {pendingHomeOrders.length > 0 ? pendingHomeOrders.slice(0, 4).map(order => {
                                  const orderItems = parseBillItems(order.items);
                                  return (
                                    <div key={order.id} className="px-4 py-3 flex items-center justify-between gap-3">
                                      <div className="min-w-0">
                                        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                                          {order.customer_name || 'Customer'}
                                          <span className="ml-2 text-xs font-normal text-zinc-400 numeral">#{order.id}</span>
                                        </p>
                                        <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate numeral">
                                          {orderItems.length} {orderItems.length === 1 ? 'item' : 'items'} · ₹{order.total}
                                        </p>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleCompletePendingOrder(order)}
                                        className="px-3.5 py-2 sm:py-1.5 rounded-lg text-xs font-semibold bg-brand-700 text-white hover:bg-brand-800 transition-colors shrink-0"
                                      >
                                        Deliver &amp; Bill
                                      </button>
                                    </div>
                                  );
                                }) : (
                                  <div className="px-4 py-3.5 flex items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                                    <span>No pending online storefront orders.</span>
                                    <button
                                      type="button"
                                      onClick={() => setCustomerOrderPreview(true)}
                                      className="font-medium text-brand-700 dark:text-teal-400 hover:underline shrink-0"
                                    >
                                      Preview storefront
                                    </button>
                                  </div>
                                )}
                              </div>
                            </section>
                          </div>

                          <div className="lg:col-span-6 space-y-5 sm:space-y-6">
                            <div className="hidden lg:block">{confirmationCard}</div>

                            {/* Clean Action Needed / Low Stock List */}
                            <section className="space-y-2.5">
                              <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                  {uiLabels.aiInsights}
                                </h3>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStockInitialFilter('Low Stock');
                                    setActiveTab('stock');
                                  }}
                                  className="text-xs font-medium text-zinc-500 hover:text-brand-700 dark:hover:text-teal-400"
                                >
                                  Manage stock
                                </button>
                              </div>

                              <div className="ui-surface divide-y divide-hairline overflow-hidden">
                                {dynamicSuggestions.map(s => (
                                  <div key={s.id} className="px-4 py-3 flex items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0">
                                      <span className={`w-2 h-2 rounded-full shrink-0 ${
                                        s.type === 'restock' ? 'bg-amber-500' : s.type === 'expiry' ? 'bg-red-500' : 'bg-emerald-500'
                                      }`} />
                                      <div className="min-w-0">
                                        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">{s.title}</p>
                                        <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">{s.desc}</p>
                                      </div>
                                    </div>
                                    {s.product && (
                                      <button
                                        type="button"
                                        onClick={() => handleRestockProduct(s.product, 20)}
                                        className="px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-lg border border-hairline bg-elevated/70 hover:border-brand-700/50 hover:text-brand-700 dark:hover:text-teal-300 text-xs font-medium text-zinc-700 dark:text-zinc-200 transition-colors shrink-0 numeral"
                                      >
                                        Restock +20
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </section>

                            <SalesAnalyticsChart bills={bills} isDarkMode={isDarkMode} />

                            {/* Recent Bills / Active Khata Balances */}
                            <section className="space-y-2.5">
                              <div className="flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                  {recentHomeBills.length > 0 ? 'Recent bills' : 'Active khata balances'}
                                </h3>
                                <button
                                  type="button"
                                  onClick={() => setActiveTab(recentHomeBills.length > 0 ? 'orders' : 'udhaar')}
                                  className="text-xs font-medium text-zinc-500 hover:text-brand-700 dark:hover:text-teal-400"
                                >
                                  View ledger
                                </button>
                              </div>

                              <div className="ui-surface divide-y divide-hairline overflow-hidden">
                                {recentHomeBills.length > 0 ? recentHomeBills.map(b => (
                                  <button
                                    key={b.id}
                                    type="button"
                                    onClick={() => setPreviewBill(b)}
                                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-elevated/50 transition-colors"
                                  >
                                    <div className="min-w-0">
                                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">
                                        {b.customer_name || 'Walk-in Customer'}
                                        <span className="ml-2 text-xs font-normal text-zinc-400 numeral">#{b.id}</span>
                                      </p>
                                      <p className="text-xs text-zinc-500 dark:text-zinc-400 capitalize">
                                        {b.payment_mode || 'cash'}{b.is_return ? ' · Return' : ''}
                                      </p>
                                    </div>
                                    <span className={`text-sm font-semibold numeral shrink-0 ${b.is_return ? 'text-red-600' : 'text-zinc-900 dark:text-zinc-100'}`}>
                                      {b.is_return ? `-₹${b.total}` : `₹${b.total}`}
                                    </span>
                                  </button>
                                )) : overdueHomeCustomers.length > 0 ? overdueHomeCustomers.map(c => (
                                  <button
                                    key={c.id}
                                    type="button"
                                    onClick={() => setActiveTab('udhaar')}
                                    className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-elevated/50 transition-colors"
                                  >
                                    <div className="min-w-0">
                                      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">{c.name}</p>
                                      <p className="text-xs text-zinc-500 dark:text-zinc-400 numeral">{c.phone || 'No phone on file'}</p>
                                    </div>
                                    <span className="text-sm font-semibold text-red-600 dark:text-red-400 numeral shrink-0">
                                      ₹{c.balance}
                                    </span>
                                  </button>
                                )) : (
                                  <div className="px-4 py-3.5 text-xs text-zinc-500 dark:text-zinc-400">
                                    No bills recorded yet. Tap the mic above to speak your first bill.
                                  </div>
                                )}
                              </div>
                            </section>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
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
                  heldBills={heldBills}
                  onHoldCurrentBill={handleHoldCurrentBill}
                  onResumeHeldBill={handleResumeHeldBill}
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
                  onQuickAddCustomer={handleQuickAddCustomer}
                  onNotify={notifySuccess}
                />
              )}

              {activeTab === 'stock' && (
                <StockTab
                  isDarkMode={isDarkMode}
                  uiLabels={uiLabels}
                  products={products}
                  initialFilter={stockInitialFilter}
                  suppliersData={suppliersData}
                  onDownloadInventoryPdf={() => {
                    exportInventoryPdf(products, currentUser);
                    notifySuccess('Inventory PDF downloaded.');
                  }}
                  onRestockProduct={handleRestockProduct}
                  onUpdateProduct={handleUpdateProduct}
                  onAddProduct={handleAddProduct}
                  onBulkImportProducts={handleBulkImportProducts}
                  onInstallStarterKit={handleInstallStarterKit}
                  onRecordPurchase={handleRecordPurchase}
                  onPaySupplier={handlePaySupplier}
                  onRefreshSuppliers={handleRefreshSuppliers}
                  onAdjustStock={handleAdjustStock}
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
                  onUpdateCustomerDetails={handleUpdateCustomerDetails}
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
                  uiLabels={uiLabels}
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
                  onExportGstr1Csv={() => { exportGstr1Csv(bills); notifySuccess('GSTR-1 CSV downloaded.'); }}
                  onExportInventoryCsv={() => { exportInventoryCsv(products); notifySuccess('Inventory CSV downloaded.'); }}
                  onExportLedgerCsv={() => { exportLedgerCsv(customers, ledger); notifySuccess('Udhaar CSV downloaded.'); }}
                  onExportBackupJson={() => {
                    exportFullBackupJson({ shopId, user: currentUser, products, customers, ledger, bills, orders });
                    notifySuccess('Full store JSON backup downloaded.');
                  }}
                  onImportBackupJson={handleImportBackupJson}
                  onOpenCustomerOrderView={() => setCustomerOrderPreview(true)}
                  onOpenOpsModal={(mode) => setOpsModalMode(mode)}
                  onNotifyError={(msg) => setErrorMsg(msg)}
                  onLogout={handleSignOut}
                  onLogoutAllDevices={handleLogoutAllDevices}
                />
              )}
            </>
          )}
        </main>

        {/* Mobile Bottom Tab Bar (5 primary mobile tabs) */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface/95 border-t border-hairline px-2 py-1.5 flex justify-around items-center z-40 backdrop-blur-lg">
          {mobileBottomNav.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'stock') setStockInitialFilter('All');
                  setActiveTab(tab.id);
                }}
                className={`relative flex-1 min-h-[48px] px-1 flex flex-col items-center justify-center gap-0.5 rounded-lg transition-colors ${
                  active ? 'text-brand-700 dark:text-teal-400' : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold truncate max-w-full">{tab.label}</span>
                {tab.badge > 0 && (
                  <span className="absolute top-1 right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-brand-700 text-white text-[10px] font-bold flex items-center justify-center numeral">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Mobile Store & Account Bottom Sheet */}
        {mobileMenuOpen && (
          <div
            className="md:hidden fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex flex-col justify-end"
            role="dialog"
            aria-modal="true"
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full bg-surface rounded-t-2xl shadow-2xl p-4 pb-6 space-y-3 modal-enter"
            >
              <div className="flex justify-center pb-1">
                <span className="w-10 h-1 rounded-full bg-zinc-300 dark:bg-zinc-700" />
              </div>
              <div className="flex items-center justify-between gap-3 pb-2 border-b border-hairline">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-brand-700/12 text-brand-700 dark:text-teal-300 font-bold text-xs flex items-center justify-center shrink-0">
                    {(currentUser?.name || 'OP').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{currentUser?.name || 'Owner'}</p>
                    <p className="text-xs text-zinc-500 truncate">{currentUser?.shopName}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-lg text-zinc-500 hover:bg-elevated"
                  aria-label="Close menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => { setMobileMenuOpen(false); setOpsModalMode('shift'); }}
                  className="w-full min-h-[44px] flex items-center justify-between px-3 rounded-xl text-sm font-medium hover:bg-elevated"
                >
                  <span className="flex items-center gap-2.5">
                    <Wallet className="w-4 h-4 text-brand-700 dark:text-teal-400" />
                    <span>{uiLabels.cashDrawer || 'Cash Drawer'}</span>
                  </span>
                  <span className={`text-xs font-semibold ${shiftInfo?.active ? 'text-emerald-600' : 'text-zinc-400'}`}>
                    {shiftInfo?.active ? 'Open' : 'Closed'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => { setMobileMenuOpen(false); setOpsModalMode('staff'); }}
                  className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded-xl text-sm font-medium hover:bg-elevated"
                >
                  <Users className="w-4 h-4 text-brand-700 dark:text-teal-400" />
                  <span>{uiLabels.staffPin || 'Staff & PIN'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => { setMobileMenuOpen(false); setActiveTab('profile'); }}
                  className="w-full min-h-[44px] flex items-center gap-2.5 px-3 rounded-xl text-sm font-medium hover:bg-elevated"
                >
                  <Settings className="w-4 h-4 text-zinc-500" />
                  <span>{uiLabels.profileTab || 'Settings'}</span>
                </button>
              </div>

              <div className="pt-2 border-t border-hairline space-y-2">
                <div className="flex items-center justify-between gap-2 px-3">
                  <span className="text-xs font-medium text-zinc-500">Language</span>
                  <select
                    value={currentLang}
                    onChange={(e) => handleLanguageChange(e.target.value)}
                    className="ui-input !h-10 !text-sm font-medium"
                  >
                    <option value="hi">Hindi (HI)</option>
                    <option value="en">English (EN)</option>
                    <option value="mr">Marathi (MR)</option>
                    <option value="gu">Gujarati (GU)</option>
                    <option value="ta">Tamil (TA)</option>
                    <option value="Bhojpuri">Bhojpuri (BH)</option>
                    <option value="Maithili">Maithili (MA)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2 px-1">
                  <button
                    type="button"
                    onClick={() => setIsMuted(!isMuted)}
                    className="h-11 px-3 rounded-xl border border-hairline bg-elevated/60 flex items-center justify-center gap-2 text-xs font-medium"
                  >
                    {isMuted ? <VolumeX className="w-4 h-4 text-zinc-400" /> : <Volume2 className="w-4 h-4 text-brand-700 dark:text-teal-400" />}
                    <span>{isMuted ? 'Voice Muted' : 'Voice On'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsDarkMode(!isDarkMode)}
                    className="h-11 px-3 rounded-xl border border-hairline bg-elevated/60 flex items-center justify-center gap-2 text-xs font-medium"
                  >
                    {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-zinc-600" />}
                    <span>{isDarkMode ? 'Dark Mode' : 'Light Mode'}</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => { setMobileMenuOpen(false); handleSignOut(); }}
                className="w-full h-11 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 text-sm font-semibold flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>{uiLabels.signOut || 'Sign Out'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      <CommandPaletteModal
        open={commandOpen}
        uiLabels={uiLabels}
        isDarkMode={isDarkMode}
        products={products}
        customers={customers}
        bills={bills}
        onClose={() => setCommandOpen(false)}
        onAddToCart={addToCart}
        onNavigate={(tab) => setActiveTab(tab)}
        onOpenShiftModal={() => setOpsModalMode('shift')}
        onPreviewBill={(b) => setPreviewBill(b)}
      />

      <OperationsModal
        mode={opsModalMode}
        isDarkMode={isDarkMode}
        shiftInfo={shiftInfo}
        staffList={staffList}
        auditLogs={auditLogs}
        currentRole={currentUser?.role || 'owner'}
        onClose={() => setOpsModalMode(null)}
        onOpenShift={handleOpenShift}
        onCloseShift={handleCloseShift}
        onRecordCashMovement={handleRecordCashMovement}
        onAddStaff={handleAddStaff}
        onSwitchPin={handleSwitchPin}
      />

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

      {voicePhonePrompt && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setVoicePhonePrompt(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              const nextPending = {
                ...voicePhonePrompt,
                customerName: voicePhoneDraft.name.trim() || voicePhonePrompt.customerName || 'Cash Customer',
                customerPhone: voicePhoneDraft.phone.trim()
              };
              setVoicePhonePrompt(null);
              await executeVoiceConfirm(nextPending);
            }}
            className="w-full max-w-sm ui-surface p-5 space-y-4 shadow-2xl modal-enter"
          >
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <h3 className="text-sm font-bold">Customer Number Before Billing</h3>
              <button type="button" onClick={() => setVoicePhonePrompt(null)} className="p-1 text-slate-400 hover:text-slate-600" aria-label="Close"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-500">Ask the customer&apos;s mobile number before generating the bill.</p>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Customer Name</label>
                <input
                  type="text"
                  autoComplete="name"
                  placeholder="Customer Name"
                  value={voicePhoneDraft.name}
                  onChange={(e) => setVoicePhoneDraft({ ...voicePhoneDraft, name: e.target.value })}
                  className="ui-input !py-2.5 !text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Mobile / WhatsApp Number</label>
                <input
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  autoFocus
                  placeholder="10-digit WhatsApp / Mobile number"
                  value={voicePhoneDraft.phone}
                  onChange={(e) => setVoicePhoneDraft({ ...voicePhoneDraft, phone: e.target.value })}
                  className="ui-input !py-2.5 !text-sm numeral"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  const nextPending = {
                    ...voicePhonePrompt,
                    customerName: voicePhoneDraft.name.trim() || voicePhonePrompt.customerName || 'Cash Customer',
                    customerPhone: ''
                  };
                  setVoicePhonePrompt(null);
                  await executeVoiceConfirm(nextPending);
                }}
                className="flex-1 py-2.5 rounded-lg border border-hairline text-xs font-semibold hover:bg-canvas"
              >
                Skip Number
              </button>
              <button type="submit" className="flex-1 py-2.5 rounded-lg bg-brand-700 text-white text-xs font-semibold hover:bg-brand-800">
                Save &amp; Generate Bill
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
