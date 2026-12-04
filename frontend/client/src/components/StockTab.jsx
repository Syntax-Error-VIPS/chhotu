import React, { useState, useEffect, useRef } from 'react';
import {
  Download, Plus, Edit3, Check, X, Upload, Truck, Sparkles,
  AlertOctagon, Building2, Barcode, Printer, ChevronDown, MoreHorizontal
} from 'lucide-react';
import { PRODUCT_CATEGORIES, getItemMeta, daysUntil } from '../data/mockData';
import { triggerDownload } from '../utils/exportBill';
import { SkuBadge } from './PosVisuals';

export default function StockTab({
  isDarkMode,
  uiLabels,
  products,
  initialFilter = 'All',
  suppliersData = { suppliers: [], purchases: [], payments: [] },
  onDownloadInventoryPdf,
  onRestockProduct,
  onUpdateProduct,
  onAddProduct,
  onBulkImportProducts,
  onInstallStarterKit,
  onRecordPurchase,
  onPaySupplier,
  onRefreshSuppliers,
  onAdjustStock
}) {
  const [activePanel, setActivePanel] = useState(null); // null | 'add' | 'purchase' | 'csv' | 'suppliers' | 'adjust'
  const [moreOpen, setMoreOpen] = useState(false);
  const [showBarcodeModal, setShowBarcodeModal] = useState(false);
  const [newProd, setNewProd] = useState({
    name: '', hindi_name: '', price: '', cost_price: '', mrp: '', wholesale_price: '', unit: 'kg',
    stock: '', category: 'Staples', expiry: '', barcode: '', gst_rate: '0', hsn_code: '', image_url: ''
  });
  const [purchaseForm, setPurchaseForm] = useState({
    supplier_name: '', invoice_no: '', productName: '', qty: '', cost_price: '', paid_amount: '', note: ''
  });
  const [supPayForm, setSupPayForm] = useState({ supplier_name: '', amount: '', mode: 'cash', note: '' });
  const [adjForm, setAdjForm] = useState({ productId: '', delta: '', reason: 'damaged', note: '' });
  const [csvError, setCsvError] = useState('');
  const [editingProd, setEditingProd] = useState(null);
  const [editValues, setEditValues] = useState({
    name: '', hindi_name: '', price: '', cost_price: '', mrp: '', wholesale_price: '',
    stock: '', expiry: '', gst_rate: '0', hsn_code: '', barcode: '', image_url: ''
  });
  const [filterCat, setFilterCat] = useState(initialFilter);
  const [visibleCount, setVisibleCount] = useState(40);

  const moreMenuRef = useRef(null);

  useEffect(() => {
    setFilterCat(initialFilter);
    setVisibleCount(40);
  }, [initialFilter]);

  useEffect(() => {
    if (activePanel === 'suppliers') onRefreshSuppliers?.();
  }, [activePanel]);

  useEffect(() => {
    const onPointerDown = (e) => {
      if (moreOpen && moreMenuRef.current && !moreMenuRef.current.contains(e.target)) {
        setMoreOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (editingProd) setEditingProd(null);
      else if (showBarcodeModal) setShowBarcodeModal(false);
      else if (moreOpen) setMoreOpen(false);
      else if (activePanel) setActivePanel(null);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen, editingProd, showBarcodeModal, activePanel]);

  const filtered = products.filter(p => {
    const cat = p.category || getItemMeta(p.name).category;
    if (filterCat === 'All') return true;
    if (filterCat === 'Low Stock') return Number(p.stock) < 10;
    if (filterCat === 'Expiring') return daysUntil(p.expiry) <= 45;
    return cat === filterCat;
  });
  const pagedProducts = filtered.slice(0, visibleCount);

  const handleSkuImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        const scale = Math.min(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        setEditValues(prev => ({ ...prev, image_url: canvas.toDataURL('image/jpeg', 0.85) }));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const openEditDrawer = (p) => {
    const costPrice = p.cost_price != null ? Number(p.cost_price) : Number((Number(p.price) * 0.85).toFixed(2));
    setEditingProd(p);
    setEditValues({
      name: p.name || '',
      hindi_name: p.hindi_name || '',
      price: String(p.price ?? ''),
      cost_price: String(costPrice),
      mrp: String(p.mrp || p.price || ''),
      wholesale_price: String(p.wholesale_price || ''),
      stock: String(p.stock ?? 0),
      expiry: p.expiry || '',
      gst_rate: String(p.gst_rate ?? 0),
      hsn_code: p.hsn_code || '',
      barcode: p.barcode || '',
      image_url: p.image_url || ''
    });
  };

  const handleSaveDrawer = async (e) => {
    e.preventDefault();
    if (!editingProd) return;
    await onUpdateProduct(editingProd.id, {
      name: editValues.name.trim() || editingProd.name,
      hindi_name: editValues.hindi_name.trim(),
      price: Number(editValues.price || editingProd.price),
      cost_price: Number(editValues.cost_price || 0),
      mrp: Number(editValues.mrp || 0),
      wholesale_price: Number(editValues.wholesale_price || 0),
      stock: Number(editValues.stock ?? editingProd.stock),
      gst_rate: Number(editValues.gst_rate || 0),
      hsn_code: editValues.hsn_code.trim(),
      barcode: editValues.barcode.trim() || null,
      expiry: editValues.expiry || null,
      image_url: editValues.image_url.trim()
    });
    setEditingProd(null);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newProd.name.trim() || !newProd.price || !newProd.stock) return;
    const price = Number(newProd.price);
    const cost = newProd.cost_price ? Number(newProd.cost_price) : Number((price * 0.85).toFixed(2));
    await onAddProduct({
      name: newProd.name.trim(),
      hindi_name: newProd.hindi_name.trim(),
      price,
      cost_price: cost,
      mrp: Number(newProd.mrp || price),
      wholesale_price: Number(newProd.wholesale_price || 0),
      unit: newProd.unit,
      stock: Number(newProd.stock),
      category: newProd.category,
      expiry: newProd.expiry || null,
      barcode: newProd.barcode.trim() || null,
      gst_rate: Number(newProd.gst_rate || 0),
      hsn_code: newProd.hsn_code.trim() || '',
      image_url: newProd.image_url.trim()
    });
    setNewProd({
      name: '', hindi_name: '', price: '', cost_price: '', mrp: '', wholesale_price: '',
      unit: 'kg', stock: '', category: 'Staples', expiry: '', barcode: '', gst_rate: '0', hsn_code: '', image_url: ''
    });
    setActivePanel(null);
  };

  const handlePurchaseSubmit = async (e) => {
    e.preventDefault();
    const targetName = purchaseForm.productName || products[0]?.name || '';
    const qty = Number(purchaseForm.qty);
    const costPrice = Number(purchaseForm.cost_price);
    if (!purchaseForm.supplier_name.trim() || !targetName || !(qty > 0)) return;
    const totalAmount = Number((qty * (Number.isNaN(costPrice) ? 0 : costPrice)).toFixed(2));
    const paid = purchaseForm.paid_amount !== '' ? Number(purchaseForm.paid_amount) : totalAmount;
    await onRecordPurchase?.({
      supplier_name: purchaseForm.supplier_name.trim(),
      invoice_no: purchaseForm.invoice_no.trim(),
      items: [{ name: targetName, qty, cost_price: Number.isNaN(costPrice) ? 0 : costPrice, unit: products.find(p => p.name === targetName)?.unit || 'unit' }],
      total_amount: totalAmount,
      paid_amount: Number.isNaN(paid) ? 0 : paid,
      note: purchaseForm.note.trim()
    });
    setPurchaseForm({ supplier_name: '', invoice_no: '', productName: '', qty: '', cost_price: '', paid_amount: '', note: '' });
    setActivePanel(null);
  };

  const handleCsvUpload = async (e) => {
    setCsvError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) {
      setCsvError('CSV must have a header row and at least 1 product row.');
      return;
    }
    const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
    const idx = (k) => headers.indexOf(k);
    if (idx('name') === -1 || idx('price') === -1) {
      setCsvError('CSV must include at least "name" and "price" columns.');
      return;
    }
    const items = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',').map(c => c.trim().replace(/^"|"$/g, ''));
      const name = cols[idx('name')];
      const price = Number(cols[idx('price')]);
      if (!name || Number.isNaN(price) || price < 0) continue;
      items.push({
        name,
        hindi_name: idx('hindi_name') >= 0 ? cols[idx('hindi_name')] : '',
        price,
        cost_price: idx('cost_price') >= 0 && cols[idx('cost_price')] ? Number(cols[idx('cost_price')]) : Number((price * 0.85).toFixed(2)),
        unit: (idx('unit') >= 0 && cols[idx('unit')]) || 'unit',
        stock: idx('stock') >= 0 && cols[idx('stock')] ? Number(cols[idx('stock')]) : 10,
        category: (idx('category') >= 0 && cols[idx('category')]) || 'Staples',
        gst_rate: idx('gst_rate') >= 0 && cols[idx('gst_rate')] ? Number(cols[idx('gst_rate')]) : 0,
        hsn_code: idx('hsn_code') >= 0 ? cols[idx('hsn_code')] : '',
        barcode: idx('barcode') >= 0 ? cols[idx('barcode')] : null
      });
    }
    if (items.length === 0) {
      setCsvError('No valid product rows parsed.');
      return;
    }
    await onBulkImportProducts?.(items);
    setActivePanel(null);
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-sm font-bold">{uiLabels.currentStock}</h2>
          <p className="text-xs text-slate-500 numeral">Showing {filtered.length} of {products.length} SKUs</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActivePanel(activePanel === 'add' ? null : 'add')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg bg-brand-700 text-white hover:bg-brand-800 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {uiLabels.addProduct}
          </button>
          <button
            type="button"
            onClick={() => setActivePanel(activePanel === 'purchase' ? null : 'purchase')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-hairline bg-surface hover:bg-canvas transition-colors"
          >
            <Truck className="w-4 h-4 text-brand-700 dark:text-teal-400" />
            {uiLabels.purchaseIn || 'Purchase In'}
          </button>

          <div className="relative" ref={moreMenuRef}>
            <button
              type="button"
              onClick={() => setMoreOpen(o => !o)}
              aria-expanded={moreOpen}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border border-hairline bg-surface hover:bg-canvas transition-colors"
            >
              <MoreHorizontal className="w-4 h-4 text-slate-500" />
              <span>{uiLabels.moreTools || 'More'}</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
            </button>

            {moreOpen && (
              <div className="absolute right-0 mt-1.5 w-52 ui-surface shadow-lg z-30 py-1.5 modal-enter">
                <button
                  type="button"
                  onClick={() => { setActivePanel(activePanel === 'suppliers' ? null : 'suppliers'); setMoreOpen(false); }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium flex items-center gap-2.5 hover:bg-canvas"
                >
                  <Building2 className="w-3.5 h-3.5 text-brand-700 dark:text-teal-400" />
                  <span>{uiLabels.suppliersLabel || 'Suppliers Khata'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setActivePanel(activePanel === 'adjust' ? null : 'adjust'); setMoreOpen(false); }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium flex items-center gap-2.5 hover:bg-canvas"
                >
                  <AlertOctagon className="w-3.5 h-3.5 text-amber-600" />
                  <span>{uiLabels.wastageLabel || 'Wastage & Recount'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setActivePanel(activePanel === 'csv' ? null : 'csv'); setMoreOpen(false); }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium flex items-center gap-2.5 hover:bg-canvas"
                >
                  <Upload className="w-3.5 h-3.5 text-brand-700 dark:text-teal-400" />
                  <span>CSV Import</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setShowBarcodeModal(true); setMoreOpen(false); }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium flex items-center gap-2.5 hover:bg-canvas"
                >
                  <Barcode className="w-3.5 h-3.5 text-slate-500" />
                  <span>{uiLabels.printLabels || 'Barcode Labels'}</span>
                </button>
                <div className="my-1 border-t border-hairline" />
                <button
                  type="button"
                  onClick={() => { onDownloadInventoryPdf?.(); setMoreOpen(false); }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium flex items-center gap-2.5 hover:bg-canvas"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  <span>Inventory PDF</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {[...PRODUCT_CATEGORIES, 'Low Stock', 'Expiring'].map(cat => {
          const active = filterCat === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCat(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-colors ${
                active
                  ? (cat === 'Low Stock' || cat === 'Expiring' ? 'bg-red-600 text-white border-red-600' : 'bg-brand-700 text-white border-brand-700')
                  : 'bg-surface border-hairline text-slate-600 dark:text-slate-300 hover:bg-canvas'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {activePanel === 'add' && (
        <form onSubmit={handleCreate} className="ui-surface p-4 sm:p-5 space-y-3 modal-enter">
          <div className="flex items-center justify-between border-b border-hairline pb-2.5">
            <h3 className="text-sm font-bold">Add New Catalog Item</h3>
            <button type="button" onClick={() => setActivePanel(null)} className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
              {uiLabels.cancel || 'Cancel'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" placeholder="Item Name (e.g. Desi Ghee)" value={newProd.name} onChange={(e) => setNewProd({ ...newProd, name: e.target.value })} className="ui-input" required />
            <input type="text" placeholder="Hindi Name (optional)" value={newProd.hindi_name} onChange={(e) => setNewProd({ ...newProd, hindi_name: e.target.value })} className="ui-input" />
            <input type="url" placeholder="Product Image URL (optional)" value={newProd.image_url} onChange={(e) => setNewProd({ ...newProd, image_url: e.target.value })} className="ui-input" />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <input type="number" inputMode="decimal" min="1" step="0.01" placeholder="Sell Price (₹)" value={newProd.price} onChange={(e) => setNewProd({ ...newProd, price: e.target.value })} className="ui-input numeral" required />
            <input type="number" inputMode="decimal" min="0" step="0.01" placeholder="Cost Price (₹)" value={newProd.cost_price} onChange={(e) => setNewProd({ ...newProd, cost_price: e.target.value })} className="ui-input numeral" />
            <input type="number" inputMode="decimal" min="0" step="0.01" placeholder="MRP (₹ opt)" value={newProd.mrp} onChange={(e) => setNewProd({ ...newProd, mrp: e.target.value })} className="ui-input numeral" />
            <select value={newProd.unit} onChange={(e) => setNewProd({ ...newProd, unit: e.target.value })} className="ui-input">
              <option value="kg">kg</option><option value="packet">packet</option><option value="litre">litre</option><option value="piece">piece</option><option value="bottle">bottle</option>
            </select>
            <input type="number" inputMode="decimal" min="0" step="0.1" placeholder="Opening Stock" value={newProd.stock} onChange={(e) => setNewProd({ ...newProd, stock: e.target.value })} className="ui-input numeral" required />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <select value={newProd.category} onChange={(e) => setNewProd({ ...newProd, category: e.target.value })} className="ui-input">
              {PRODUCT_CATEGORIES.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={newProd.gst_rate} onChange={(e) => setNewProd({ ...newProd, gst_rate: e.target.value })} className="ui-input">
              <option value="0">GST 0%</option><option value="5">GST 5%</option><option value="12">GST 12%</option><option value="18">GST 18%</option>
            </select>
            <input type="text" inputMode="numeric" placeholder="HSN Code" value={newProd.hsn_code} onChange={(e) => setNewProd({ ...newProd, hsn_code: e.target.value })} className="ui-input font-mono" />
            <input type="date" value={newProd.expiry} onChange={(e) => setNewProd({ ...newProd, expiry: e.target.value })} className="ui-input" />
            <input type="text" inputMode="numeric" placeholder="Barcode (opt)" value={newProd.barcode} onChange={(e) => setNewProd({ ...newProd, barcode: e.target.value })} className="ui-input font-mono" />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setActivePanel(null)} className="px-4 py-2 text-xs font-semibold text-slate-500">{uiLabels.cancel || 'Cancel'}</button>
            <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold bg-brand-700 text-white hover:bg-brand-800">{uiLabels.save || 'Save'} Item</button>
          </div>
        </form>
      )}

      {activePanel === 'purchase' && (
        <form onSubmit={handlePurchaseSubmit} className="ui-surface p-4 sm:p-5 space-y-3 modal-enter">
          <div className="flex items-center justify-between border-b border-hairline pb-2.5">
            <h3 className="text-sm font-bold">Record Supplier Purchase (Stock-In Invoice)</h3>
            <button type="button" onClick={() => setActivePanel(null)} className="text-xs font-medium text-slate-500">{uiLabels.cancel || 'Cancel'}</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" placeholder="Wholesaler / Supplier Name" value={purchaseForm.supplier_name} onChange={(e) => setPurchaseForm({ ...purchaseForm, supplier_name: e.target.value })} className="ui-input" required />
            <input type="text" placeholder="Supplier Invoice # (opt)" value={purchaseForm.invoice_no} onChange={(e) => setPurchaseForm({ ...purchaseForm, invoice_no: e.target.value })} className="ui-input font-mono" />
            <select value={purchaseForm.productName || products[0]?.name || ''} onChange={(e) => setPurchaseForm({ ...purchaseForm, productName: e.target.value })} className="ui-input">
              {products.map(p => <option key={p.id} value={p.name}>{p.name} ({p.stock} {p.unit})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <input type="number" inputMode="decimal" min="0.5" step="0.5" placeholder="Qty Purchased" value={purchaseForm.qty} onChange={(e) => setPurchaseForm({ ...purchaseForm, qty: e.target.value })} className="ui-input numeral" required />
            <input type="number" inputMode="decimal" min="0" step="0.5" placeholder="Unit Cost (₹)" value={purchaseForm.cost_price} onChange={(e) => setPurchaseForm({ ...purchaseForm, cost_price: e.target.value })} className="ui-input numeral" required />
            <input type="number" inputMode="decimal" min="0" step="0.5" placeholder="Paid Now (₹ opt)" value={purchaseForm.paid_amount} onChange={(e) => setPurchaseForm({ ...purchaseForm, paid_amount: e.target.value })} className="ui-input numeral" />
            <input type="text" placeholder="Note (optional)" value={purchaseForm.note} onChange={(e) => setPurchaseForm({ ...purchaseForm, note: e.target.value })} className="ui-input" />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setActivePanel(null)} className="px-4 py-2 text-xs font-semibold text-slate-500">{uiLabels.cancel || 'Cancel'}</button>
            <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold bg-brand-700 text-white hover:bg-brand-800">Add Stock &amp; Record Bill</button>
          </div>
        </form>
      )}

      {activePanel === 'suppliers' && (
        <div className="ui-surface p-4 sm:p-5 space-y-4 modal-enter">
          <div className="flex items-center justify-between border-b border-hairline pb-2.5">
            <h3 className="text-sm font-bold">Supplier Khata &amp; Accounts Payable</h3>
            <button type="button" onClick={() => setActivePanel(null)} className="text-xs font-medium text-slate-500">Close</button>
          </div>
          {(suppliersData?.suppliers || []).length === 0 ? (
            <p className="text-xs text-slate-500">No supplier purchase bills recorded yet. Use &ldquo;Purchase In&rdquo; to track wholesaler dues.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(suppliersData.suppliers || []).map(sup => (
                <div key={sup.supplier_name} className="p-3.5 border border-hairline bg-canvas rounded-lg flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-sm">{sup.supplier_name}</p>
                    <p className="text-slate-500 numeral">Purchased ₹{sup.total_purchased} • Paid ₹{sup.total_paid}</p>
                  </div>
                  <div className="text-right">
                    <span className={`font-bold numeral text-sm ${sup.balance_due > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                      Due ₹{sup.balance_due}
                    </span>
                    {sup.balance_due > 0 && (
                      <button
                        type="button"
                        onClick={() => setSupPayForm({ supplier_name: sup.supplier_name, amount: String(sup.balance_due), mode: 'cash', note: 'Supplier payment' })}
                        className="block ml-auto mt-1 text-xs font-semibold text-brand-700 dark:text-teal-400 hover:underline"
                      >
                        Settle Due
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!supPayForm.supplier_name.trim() || !supPayForm.amount) return;
              await onPaySupplier?.({
                supplier_name: supPayForm.supplier_name.trim(),
                amount: Number(supPayForm.amount),
                mode: supPayForm.mode,
                note: supPayForm.note
              });
              setSupPayForm({ supplier_name: '', amount: '', mode: 'cash', note: '' });
            }}
            className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-3 border-t border-hairline"
          >
            <input type="text" placeholder="Supplier Name" value={supPayForm.supplier_name} onChange={(e) => setSupPayForm({ ...supPayForm, supplier_name: e.target.value })} className="ui-input" required />
            <input type="number" inputMode="decimal" min="1" step="0.5" placeholder="Amount Paid (₹)" value={supPayForm.amount} onChange={(e) => setSupPayForm({ ...supPayForm, amount: e.target.value })} className="ui-input numeral" required />
            <select value={supPayForm.mode} onChange={(e) => setSupPayForm({ ...supPayForm, mode: e.target.value })} className="ui-input">
              <option value="cash">Cash</option><option value="upi">UPI</option><option value="bank">Bank NEFT</option>
            </select>
            <input type="text" placeholder="Note" value={supPayForm.note} onChange={(e) => setSupPayForm({ ...supPayForm, note: e.target.value })} className="ui-input" />
            <button type="submit" className="px-4 py-2 rounded-lg bg-brand-700 text-white text-xs font-semibold hover:bg-brand-800">Record Payment</button>
          </form>
        </div>
      )}

      {activePanel === 'adjust' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const targetId = Number(adjForm.productId || products[0]?.id);
            const delta = Number(adjForm.delta);
            if (!targetId || !delta) return;
            await onAdjustStock?.({
              product_id: targetId,
              delta,
              reason: adjForm.reason,
              note: adjForm.note
            });
            setAdjForm({ productId: '', delta: '', reason: 'damaged', note: '' });
            setActivePanel(null);
          }}
          className="ui-surface p-4 sm:p-5 space-y-3 modal-enter"
        >
          <div className="flex items-center justify-between border-b border-hairline pb-2.5">
            <h3 className="text-sm font-bold">Stock Adjustment / Wastage / Physical Recount</h3>
            <button type="button" onClick={() => setActivePanel(null)} className="text-xs font-medium text-slate-500">{uiLabels.cancel || 'Cancel'}</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <select value={adjForm.productId || products[0]?.id || ''} onChange={(e) => setAdjForm({ ...adjForm, productId: e.target.value })} className="ui-input">
              {products.map(p => <option key={p.id} value={p.id}>{p.name} ({p.stock} {p.unit})</option>)}
            </select>
            <input type="number" inputMode="decimal" step="0.5" placeholder="Delta (e.g. -3 or +5)" value={adjForm.delta} onChange={(e) => setAdjForm({ ...adjForm, delta: e.target.value })} className="ui-input numeral" required />
            <select value={adjForm.reason} onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })} className="ui-input">
              <option value="damaged">Damaged</option>
              <option value="expired">Expired</option>
              <option value="shrinkage">Shrinkage / Missing</option>
              <option value="recount">Physical Audit Recount</option>
              <option value="sample">Sample / Tasting</option>
            </select>
            <input type="text" placeholder="Audit Note" value={adjForm.note} onChange={(e) => setAdjForm({ ...adjForm, note: e.target.value })} className="ui-input" />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={() => setActivePanel(null)} className="px-4 py-2 text-xs font-semibold text-slate-500">{uiLabels.cancel || 'Cancel'}</button>
            <button type="submit" className="px-4 py-2 rounded-lg text-xs font-semibold bg-amber-600 text-white hover:bg-amber-700">Apply &amp; Log Audit</button>
          </div>
        </form>
      )}

      {activePanel === 'csv' && (
        <div className="ui-surface p-4 sm:p-5 space-y-3 modal-enter">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">Bulk Catalog Onboarding (CSV Upload)</h3>
            <button
              type="button"
              onClick={() => {
                const sample = [
                  'name,hindi_name,price,cost_price,unit,stock,category,gst_rate,hsn_code,barcode',
                  'Desi Ghee,देसी घी,620,540,kg,12,Oils,12,0405,890100000101',
                  'Poha,पोहा,55,44,kg,25,Staples,0,1104,890100000102'
                ].join('\n');
                triggerDownload(new Blob([sample], { type: 'text/csv;charset=utf-8' }), 'chhotu_catalog_sample.csv');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-brand-700/30 text-brand-700 dark:text-teal-400 text-xs font-semibold hover:bg-brand-700/5"
            >
              <Download className="w-3.5 h-3.5" />
              Download Sample CSV
            </button>
          </div>
          <p className="text-xs text-slate-500">Upload a CSV file with columns: <code className="font-mono">name,hindi_name,price,cost_price,unit,stock,category,gst_rate,hsn_code,barcode</code></p>
          {csvError && <p className="text-xs text-red-500 font-semibold">{csvError}</p>}
          <input type="file" accept=".csv,text/csv" onChange={handleCsvUpload} className="text-xs" />
        </div>
      )}

      {products.length === 0 ? (
        <div className="ui-surface p-8 border-dashed text-center space-y-4">
          <Sparkles className="w-8 h-8 text-brand-700 dark:text-teal-400 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-base font-bold">Your Inventory Catalog is Empty</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">Add items manually, import a CSV price sheet, or load the standard 20-SKU Indian Kirana starter catalog to begin billing immediately.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            {onInstallStarterKit && (
              <button type="button" onClick={onInstallStarterKit} className="px-4 py-2.5 rounded-lg bg-brand-700 text-white text-xs font-semibold hover:bg-brand-800">
                Load Starter Kirana Catalog (20 SKUs)
              </button>
            )}
            <button type="button" onClick={() => setActivePanel('csv')} className="px-4 py-2.5 rounded-lg border border-hairline bg-canvas text-xs font-semibold hover:bg-surface">
              Upload CSV
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="hidden md:block ui-surface overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-hairline bg-canvas text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Price / Margin</th>
                  <th className="py-3 px-4">Tax / HSN</th>
                  <th className="py-3 px-4">Stock Level</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline text-xs">
                {pagedProducts.map(p => {
                  const pct = Math.min(100, Math.max(4, Math.round((Number(p.stock) / 50) * 100)));
                  const barColor = p.stock < 10 ? 'bg-red-500' : p.stock < 20 ? 'bg-amber-500' : 'bg-emerald-500';
                  const expDays = daysUntil(p.expiry);
                  const costPrice = p.cost_price != null ? Number(p.cost_price) : Number((Number(p.price) * 0.85).toFixed(2));
                  const margin = Math.max(0, Number((Number(p.price) - costPrice).toFixed(2)));
                  const cat = p.category || getItemMeta(p.name).category;
                  return (
                    <tr key={p.id} className="hover:bg-canvas/70 transition-colors">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-3">
                          <SkuBadge name={p.name} category={cat} imageUrl={p.image_url} />
                          <div>
                            <p className="text-sm font-semibold">{p.name}</p>
                            <p className="text-[11px] text-slate-500">{p.hindi_name || p.barcode || 'Standard SKU'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 font-medium">{cat}</td>
                      <td className="py-2.5 px-4 numeral">
                        <p className="text-sm font-bold">₹{p.price}/{p.unit}</p>
                        <p className="text-[11px] text-emerald-600">+₹{margin} margin{Number(p.wholesale_price) > 0 ? ` • WS ₹${p.wholesale_price}` : ''}</p>
                      </td>
                      <td className="py-2.5 px-4 text-slate-500 numeral">
                        <p>{Number(p.gst_rate || 0)}% GST</p>
                        <p className="text-[11px] font-mono">{p.hsn_code ? `HSN ${p.hsn_code}` : '—'}</p>
                      </td>
                      <td className="py-2.5 px-4 w-44">
                        <div className="flex items-center justify-between mb-1">
                          <span className={`font-semibold numeral ${p.stock < 10 ? 'text-red-500' : 'text-emerald-600'}`}>{p.stock} {p.unit}</span>
                          {expDays <= 45 && <span className="text-[11px] font-semibold text-amber-600 numeral">Exp {expDays}d</span>}
                        </div>
                        <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-zinc-800' : 'bg-slate-200'}`}>
                          <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-right space-x-1.5">
                        <button
                          type="button"
                          onClick={() => onRestockProduct(p, 10)}
                          className="px-2.5 py-1 rounded-md text-xs font-semibold border border-hairline bg-canvas hover:bg-brand-700 hover:text-white hover:border-brand-700 transition-colors numeral"
                        >
                          +10
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditDrawer(p)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-brand-700 dark:hover:text-teal-400"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="md:hidden ui-surface divide-y divide-hairline overflow-hidden">
            {pagedProducts.map(p => {
              const cat = p.category || getItemMeta(p.name).category;
              return (
                <div key={p.id} className="p-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <SkuBadge name={p.name} category={cat} imageUrl={p.image_url} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{p.name}</p>
                      <p className="text-xs text-slate-500 numeral">₹{p.price}/{p.unit} • GST {Number(p.gst_rate || 0)}%</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`text-xs font-semibold numeral ${p.stock < 10 ? 'text-red-500' : 'text-emerald-600'}`}>
                      {p.stock} {p.unit}
                    </span>
                    <button type="button" onClick={() => onRestockProduct(p, 10)} className="px-2 py-1 rounded-md border border-hairline bg-canvas text-xs font-semibold numeral">+10</button>
                    <button type="button" onClick={() => openEditDrawer(p)} className="p-1.5 rounded-md text-slate-400 hover:text-brand-700" aria-label={`Edit ${p.name}`}>
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {filtered.length > visibleCount && (
            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleCount(v => v + 40)}
                className="px-4 py-2 rounded-lg border border-hairline bg-surface hover:bg-canvas text-xs font-semibold numeral"
              >
                Load More SKUs ({filtered.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}

      {showBarcodeModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowBarcodeModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl ui-surface p-5 space-y-4 max-h-[82vh] overflow-y-auto modal-enter"
          >
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Barcode className="w-4 h-4 text-brand-700 dark:text-teal-400" />
                <span>Shelf &amp; Barcode Sticker Labels ({products.filter(p => p.barcode).length})</span>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-700 text-white text-xs font-semibold hover:bg-brand-800">
                  <Printer className="w-3.5 h-3.5" /> Print Labels
                </button>
                <button type="button" onClick={() => setShowBarcodeModal(false)} className="p-1.5 text-slate-400 hover:text-slate-600" aria-label="Close">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {products.slice(0, 24).map(p => (
                <div key={p.id} className="p-3 border border-dashed border-hairline rounded-lg text-center space-y-1">
                  <p className="text-xs font-bold truncate">{p.name}</p>
                  <p className="text-sm font-bold text-brand-700 dark:text-teal-400 numeral">
                    ₹{p.price} <span className="text-[10px] font-normal text-slate-500">/ {p.unit}</span>
                  </p>
                  <p className="font-mono text-[11px] tracking-widest bg-canvas py-1 rounded">{p.barcode || `CHH-${p.id}`}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {editingProd && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Product Drawer"
          onClick={() => setEditingProd(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md h-full bg-surface border-l border-hairline p-6 overflow-y-auto flex flex-col justify-between space-y-6 drawer-enter"
          >
            <form id="sku-drawer-form" onSubmit={handleSaveDrawer} className="space-y-4">
              <div className="flex items-center justify-between border-b border-hairline pb-3">
                <div className="flex items-center gap-3">
                  <SkuBadge
                    name={editValues.name || editingProd.name}
                    category={editingProd.category || getItemMeta(editingProd.name).category}
                    imageUrl={editValues.image_url}
                  />
                  <div>
                    <h3 className="text-base font-bold">Edit SKU</h3>
                    <p className="text-xs text-slate-500 numeral">ID #{editingProd.id}</p>
                  </div>
                </div>
                <button type="button" onClick={() => setEditingProd(null)} className="p-1.5 text-slate-400 hover:text-slate-600" aria-label="Close">
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Product Name</label>
                <input type="text" value={editValues.name} onChange={(e) => setEditValues({ ...editValues, name: e.target.value })} className="ui-input" required />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Local / Hindi Name</label>
                <input type="text" value={editValues.hindi_name} onChange={(e) => setEditValues({ ...editValues, hindi_name: e.target.value })} className="ui-input" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Sell Price (₹)</label>
                  <input type="number" inputMode="decimal" min="0" step="0.01" value={editValues.price} onChange={(e) => setEditValues({ ...editValues, price: e.target.value })} className="ui-input numeral" required />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Cost Price (₹)</label>
                  <input type="number" inputMode="decimal" min="0" step="0.01" value={editValues.cost_price} onChange={(e) => setEditValues({ ...editValues, cost_price: e.target.value })} className="ui-input numeral" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">MRP (₹)</label>
                  <input type="number" inputMode="decimal" min="0" step="0.01" value={editValues.mrp} onChange={(e) => setEditValues({ ...editValues, mrp: e.target.value })} className="ui-input numeral" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Wholesale Rate (₹)</label>
                  <input type="number" inputMode="decimal" min="0" step="0.01" value={editValues.wholesale_price} onChange={(e) => setEditValues({ ...editValues, wholesale_price: e.target.value })} className="ui-input numeral" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Current Stock ({editingProd.unit})</label>
                  <input type="number" inputMode="decimal" min="0" step="0.1" value={editValues.stock} onChange={(e) => setEditValues({ ...editValues, stock: e.target.value })} className="ui-input numeral" required />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">GST Slab</label>
                  <select value={editValues.gst_rate} onChange={(e) => setEditValues({ ...editValues, gst_rate: e.target.value })} className="ui-input">
                    <option value="0">0%</option><option value="5">5%</option><option value="12">12%</option><option value="18">18%</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">HSN Code</label>
                  <input type="text" inputMode="numeric" value={editValues.hsn_code} onChange={(e) => setEditValues({ ...editValues, hsn_code: e.target.value })} className="ui-input font-mono" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 block mb-1">Expiry Date</label>
                  <input type="date" value={editValues.expiry} onChange={(e) => setEditValues({ ...editValues, expiry: e.target.value })} className="ui-input" />
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Barcode (EAN / UPC)</label>
                <input type="text" inputMode="numeric" value={editValues.barcode} onChange={(e) => setEditValues({ ...editValues, barcode: e.target.value })} className="ui-input font-mono" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">Product Thumbnail (URL or Upload)</label>
                <div className="flex gap-2 items-center">
                  <input type="url" value={editValues.image_url} onChange={(e) => setEditValues({ ...editValues, image_url: e.target.value })} placeholder="https://..." className="ui-input flex-1" />
                  <label className="px-3 py-2 rounded-lg border border-hairline bg-canvas hover:bg-surface text-xs font-semibold cursor-pointer shrink-0">
                    Upload
                    <input type="file" accept="image/*" onChange={handleSkuImageUpload} className="hidden" />
                  </label>
                </div>
              </div>
            </form>

            <div className="pt-4 border-t border-hairline flex gap-2">
              <button type="button" onClick={() => setEditingProd(null)} className="flex-1 py-2.5 rounded-lg border border-hairline text-xs font-semibold hover:bg-canvas">
                {uiLabels.cancel || 'Cancel'}
              </button>
              <button type="submit" form="sku-drawer-form" className="flex-1 py-2.5 rounded-lg bg-brand-700 text-white text-xs font-semibold hover:bg-brand-800 inline-flex items-center justify-center gap-1.5">
                <Check className="w-4 h-4" /> {uiLabels.save || 'Save'} SKU
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
