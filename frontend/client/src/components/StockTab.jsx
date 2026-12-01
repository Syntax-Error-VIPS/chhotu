import React, { useState, useEffect } from 'react';
import { Download, Plus, Edit3, Check, X, Upload, Truck } from 'lucide-react';
import { PRODUCT_CATEGORIES, getItemMeta, daysUntil } from '../data/mockData';
import { SkuBadge } from './PosVisuals';

export default function StockTab({
  isDarkMode,
  uiLabels,
  products,
  initialFilter = 'All',
  onDownloadInventoryPdf,
  onRestockProduct,
  onUpdateProduct,
  onAddProduct,
  onBulkImportProducts,
  onRecordPurchase
}) {
  const [activePanel, setActivePanel] = useState(null); // null | 'add' | 'purchase' | 'csv'
  const [newProd, setNewProd] = useState({
    name: '', hindi_name: '', price: '', cost_price: '', unit: 'kg',
    stock: '', category: 'Staples', expiry: '', barcode: '', gst_rate: '0', hsn_code: ''
  });
  const [purchaseForm, setPurchaseForm] = useState({
    supplier_name: '', invoice_no: '', productName: '', qty: '', cost_price: '', paid_amount: '', note: ''
  });
  const [csvError, setCsvError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState({ price: '', cost_price: '', stock: '', expiry: '', gst_rate: '0' });
  const [filterCat, setFilterCat] = useState(initialFilter);

  useEffect(() => {
    setFilterCat(initialFilter);
  }, [initialFilter]);

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200';
  const inputCls = isDarkMode
    ? 'w-full px-3 py-2 text-xs border border-slate-700 bg-slate-950 text-slate-100 rounded-xl focus:outline-none focus:border-teal-500'
    : 'w-full px-3 py-2 text-xs border border-slate-300 bg-white text-slate-900 rounded-xl focus:outline-none focus:border-teal-600';

  const filtered = products.filter(p => {
    const cat = p.category || getItemMeta(p.name).category;
    if (filterCat === 'All') return true;
    if (filterCat === 'Low Stock') return Number(p.stock) < 10;
    if (filterCat === 'Expiring') return daysUntil(p.expiry) <= 45;
    return cat === filterCat;
  });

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
      unit: newProd.unit,
      stock: Number(newProd.stock),
      category: newProd.category,
      expiry: newProd.expiry || null,
      barcode: newProd.barcode.trim() || null,
      gst_rate: Number(newProd.gst_rate || 0),
      hsn_code: newProd.hsn_code.trim() || ''
    });
    setNewProd({ name: '', hindi_name: '', price: '', cost_price: '', unit: 'kg', stock: '', category: 'Staples', expiry: '', barcode: '', gst_rate: '0', hsn_code: '' });
    setActivePanel(null);
  };

  const handlePurchaseSubmit = async (e) => {
    e.preventDefault();
    const targetName = purchaseForm.productName || products[0]?.name || '';
    const qty = Number(purchaseForm.qty);
    const costPrice = Number(purchaseForm.cost_price);
    if (!purchaseForm.supplier_name.trim() || !targetName || !(qty > 0)) return;
    const totalAmount = Number((qty * (Number.isNaN(costPrice) ? 0 : costPrice)).toFixed(2));
    await onRecordPurchase?.({
      supplier_name: purchaseForm.supplier_name.trim(),
      invoice_no: purchaseForm.invoice_no.trim(),
      items: [{ name: targetName, qty, cost_price: Number.isNaN(costPrice) ? 0 : costPrice, unit: products.find(p => p.name === targetName)?.unit || 'unit' }],
      total_amount: totalAmount,
      paid_amount: Number(purchaseForm.paid_amount || totalAmount),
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
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-sm font-bold">{uiLabels.currentStock}</h2>
          <p className="text-xs text-slate-500">Showing {filtered.length} of {products.length} SKUs</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActivePanel(activePanel === 'add' ? null : 'add')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl bg-teal-700 text-white hover:bg-teal-800 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {uiLabels.addProduct}
          </button>
          <button
            onClick={() => setActivePanel(activePanel === 'purchase' ? null : 'purchase')}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl border transition-colors ${isDarkMode ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}
          >
            <Truck className="w-4 h-4 text-teal-600" />
            Purchase In
          </button>
          <button
            onClick={() => setActivePanel(activePanel === 'csv' ? null : 'csv')}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl border transition-colors ${isDarkMode ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}
          >
            <Upload className="w-4 h-4 text-teal-600" />
            CSV Import
          </button>
          <button
            onClick={onDownloadInventoryPdf}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl border transition-colors ${isDarkMode ? 'border-slate-700 text-slate-200 hover:bg-slate-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'}`}
          >
            <Download className="w-4 h-4" />
            PDF
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {[...PRODUCT_CATEGORIES, 'Low Stock', 'Expiring'].map(cat => {
          const active = filterCat === cat;
          return (
            <button
              key={cat}
              onClick={() => setFilterCat(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap border transition-all ${
                active
                  ? (cat === 'Low Stock' || cat === 'Expiring' ? 'bg-red-600 text-white border-red-600' : 'bg-teal-700 text-white border-teal-700')
                  : (isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300')
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {activePanel === 'add' && (
        <form onSubmit={handleCreate} className={`p-5 border rounded-2xl space-y-3 ${cardBg}`}>
          <h3 className="text-sm font-bold">Add New Catalog Item</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="text" placeholder="Item Name (e.g. Desi Ghee)" value={newProd.name} onChange={(e) => setNewProd({ ...newProd, name: e.target.value })} className={inputCls} required />
            <input type="text" placeholder="Hindi Name (optional)" value={newProd.hindi_name} onChange={(e) => setNewProd({ ...newProd, hindi_name: e.target.value })} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <input type="number" min="1" step="0.01" placeholder="Sell Price (₹)" value={newProd.price} onChange={(e) => setNewProd({ ...newProd, price: e.target.value })} className={inputCls} required />
            <input type="number" min="0" step="0.01" placeholder="Cost Price (₹)" value={newProd.cost_price} onChange={(e) => setNewProd({ ...newProd, cost_price: e.target.value })} className={inputCls} />
            <select value={newProd.unit} onChange={(e) => setNewProd({ ...newProd, unit: e.target.value })} className={inputCls}>
              <option value="kg">kg</option><option value="packet">packet</option><option value="litre">litre</option><option value="piece">piece</option><option value="bottle">bottle</option>
            </select>
            <input type="number" min="0" step="0.1" placeholder="Opening Stock" value={newProd.stock} onChange={(e) => setNewProd({ ...newProd, stock: e.target.value })} className={inputCls} required />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <select value={newProd.category} onChange={(e) => setNewProd({ ...newProd, category: e.target.value })} className={inputCls}>
              {PRODUCT_CATEGORIES.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <select value={newProd.gst_rate} onChange={(e) => setNewProd({ ...newProd, gst_rate: e.target.value })} className={inputCls}>
              <option value="0">GST 0%</option><option value="5">GST 5%</option><option value="12">GST 12%</option><option value="18">GST 18%</option>
            </select>
            <input type="text" placeholder="HSN Code" value={newProd.hsn_code} onChange={(e) => setNewProd({ ...newProd, hsn_code: e.target.value })} className={inputCls} />
            <input type="date" value={newProd.expiry} onChange={(e) => setNewProd({ ...newProd, expiry: e.target.value })} className={inputCls} />
            <input type="text" placeholder="Barcode (opt)" value={newProd.barcode} onChange={(e) => setNewProd({ ...newProd, barcode: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setActivePanel(null)} className="px-4 py-2 text-xs font-semibold text-slate-500">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl text-xs font-bold bg-teal-700 text-white hover:bg-teal-800">Save Item</button>
          </div>
        </form>
      )}

      {activePanel === 'purchase' && (
        <form onSubmit={handlePurchaseSubmit} className={`p-5 border rounded-2xl space-y-3 ${cardBg}`}>
          <h3 className="text-sm font-bold">Record Supplier Purchase (Stock-In Invoice)</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="text" placeholder="Wholesaler / Supplier Name" value={purchaseForm.supplier_name} onChange={(e) => setPurchaseForm({ ...purchaseForm, supplier_name: e.target.value })} className={inputCls} required />
            <input type="text" placeholder="Supplier Invoice # (opt)" value={purchaseForm.invoice_no} onChange={(e) => setPurchaseForm({ ...purchaseForm, invoice_no: e.target.value })} className={inputCls} />
            <select value={purchaseForm.productName || products[0]?.name || ''} onChange={(e) => setPurchaseForm({ ...purchaseForm, productName: e.target.value })} className={inputCls}>
              {products.map(p => <option key={p.id} value={p.name}>{p.name} ({p.stock} {p.unit})</option>)}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input type="number" min="0.5" step="0.5" placeholder="Qty Purchased" value={purchaseForm.qty} onChange={(e) => setPurchaseForm({ ...purchaseForm, qty: e.target.value })} className={inputCls} required />
            <input type="number" min="0" step="0.5" placeholder="Unit Purchase Cost (₹)" value={purchaseForm.cost_price} onChange={(e) => setPurchaseForm({ ...purchaseForm, cost_price: e.target.value })} className={inputCls} required />
            <input type="text" placeholder="Note (optional)" value={purchaseForm.note} onChange={(e) => setPurchaseForm({ ...purchaseForm, note: e.target.value })} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setActivePanel(null)} className="px-4 py-2 text-xs font-semibold text-slate-500">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl text-xs font-bold bg-teal-700 text-white hover:bg-teal-800">Add Stock & Record Bill</button>
          </div>
        </form>
      )}

      {activePanel === 'csv' && (
        <div className={`p-5 border rounded-2xl space-y-3 ${cardBg}`}>
          <h3 className="text-sm font-bold">Bulk Catalog Onboarding (CSV Upload)</h3>
          <p className="text-xs text-slate-500">Upload a CSV file with columns: <code className="font-mono">name,hindi_name,price,cost_price,unit,stock,category,gst_rate,hsn_code,barcode</code></p>
          {csvError && <p className="text-xs text-red-500 font-semibold">{csvError}</p>}
          <input type="file" accept=".csv,text/csv" onChange={handleCsvUpload} className="text-xs" />
        </div>
      )}

      {/* Desktop Structured Data Table */}
      <div className={`hidden md:block border rounded-2xl overflow-hidden ${cardBg}`}>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className={`border-b text-xs font-bold uppercase tracking-wider text-slate-500 ${isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <th className="py-3.5 px-4">Product</th>
              <th className="py-3.5 px-4">Category</th>
              <th className="py-3.5 px-4">Price / Margin</th>
              <th className="py-3.5 px-4">Tax / HSN</th>
              <th className="py-3.5 px-4">Stock Level</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/15 text-xs">
            {filtered.map(p => {
              const isEditing = editingId === p.id;
              const pct = Math.min(100, Math.max(4, Math.round((Number(p.stock) / 50) * 100)));
              const barColor = p.stock < 10 ? 'bg-red-500' : p.stock < 20 ? 'bg-amber-500' : 'bg-emerald-500';
              const expDays = daysUntil(p.expiry);
              const costPrice = p.cost_price != null ? Number(p.cost_price) : Number((Number(p.price) * 0.85).toFixed(2));
              const margin = Math.max(0, Number((Number(p.price) - costPrice).toFixed(2)));
              return (
                <React.Fragment key={p.id}>
                  <tr className="hover:bg-slate-500/5 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <SkuBadge name={p.name} />
                        <div>
                          <p className="text-sm font-semibold">{p.name}</p>
                          <p className="text-xs text-slate-500">{p.hindi_name || p.barcode || 'Standard SKU'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-500 font-medium">{p.category || getItemMeta(p.name).category}</td>
                    <td className="py-3 px-4 tabular-nums">
                      <p className="text-sm font-bold">₹{p.price}/{p.unit}</p>
                      <p className="text-xs text-emerald-600">+₹{margin} margin</p>
                    </td>
                    <td className="py-3 px-4 text-slate-500 tabular-nums">
                      <p>{Number(p.gst_rate || 0)}% GST</p>
                      <p className="text-xs">{p.hsn_code ? `HSN ${p.hsn_code}` : '—'}</p>
                    </td>
                    <td className="py-3 px-4 w-44">
                      <div className="flex items-center justify-between mb-1">
                        <span className={`font-bold tabular-nums ${p.stock < 10 ? 'text-red-500' : 'text-emerald-600'}`}>{p.stock} {p.unit}</span>
                        {expDays <= 45 && <span className="text-xs font-semibold text-amber-600">Exp {expDays}d</span>}
                      </div>
                      <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-800' : 'bg-slate-200'}`}>
                        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        onClick={() => onRestockProduct(p, 10)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold ${isDarkMode ? 'bg-slate-800 hover:bg-teal-700 text-slate-200' : 'bg-slate-100 hover:bg-teal-700 hover:text-white text-slate-700'}`}
                      >
                        +10
                      </button>
                      <button
                        onClick={() => {
                          if (isEditing) setEditingId(null);
                          else {
                            setEditingId(p.id);
                            setEditValues({ price: String(p.price), cost_price: String(costPrice), stock: String(p.stock), expiry: p.expiry || '', gst_rate: String(p.gst_rate ?? 0) });
                          }
                        }}
                        className="p-2 rounded-lg text-slate-400 hover:text-teal-600"
                        aria-label={`Edit ${p.name}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                  {isEditing && (
                    <tr className={isDarkMode ? 'bg-slate-950/60' : 'bg-slate-50'}>
                      <td colSpan={6} className="p-3">
                        <div className="grid grid-cols-5 gap-2 items-center">
                          <input type="number" min="0" step="0.01" value={editValues.price} onChange={(e) => setEditValues({ ...editValues, price: e.target.value })} className={inputCls} placeholder="Sell ₹" />
                          <input type="number" min="0" step="0.01" value={editValues.cost_price} onChange={(e) => setEditValues({ ...editValues, cost_price: e.target.value })} className={inputCls} placeholder="Cost ₹" />
                          <input type="number" min="0" step="0.1" value={editValues.stock} onChange={(e) => setEditValues({ ...editValues, stock: e.target.value })} className={inputCls} placeholder="Stock" />
                          <select value={editValues.gst_rate} onChange={(e) => setEditValues({ ...editValues, gst_rate: e.target.value })} className={inputCls}>
                            <option value="0">GST 0%</option><option value="5">GST 5%</option><option value="12">GST 12%</option><option value="18">GST 18%</option>
                          </select>
                          <div className="flex gap-2 justify-end">
                            <button
                              onClick={() => {
                                onUpdateProduct(p.id, {
                                  price: Number(editValues.price || p.price),
                                  cost_price: Number(editValues.cost_price || costPrice),
                                  stock: Number(editValues.stock ?? p.stock),
                                  gst_rate: Number(editValues.gst_rate || 0),
                                  expiry: editValues.expiry || null
                                });
                                setEditingId(null);
                              }}
                              className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold inline-flex items-center gap-1"
                            >
                              <Check className="w-3.5 h-3.5" /> Save
                            </button>
                            <button onClick={() => setEditingId(null)} className="p-2 rounded-lg text-slate-400">
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Compact Cards */}
      <div className="md:hidden grid grid-cols-1 gap-3">
        {filtered.map(p => {
          const costPrice = p.cost_price != null ? Number(p.cost_price) : Number((Number(p.price) * 0.85).toFixed(2));
          return (
            <div key={p.id} className={`p-4 border rounded-xl space-y-2 ${cardBg}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <SkuBadge name={p.name} />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{p.name}</p>
                    <p className="text-xs text-slate-500">₹{p.price}/{p.unit} • Cost ₹{costPrice}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className={`text-xs font-bold tabular-nums ${p.stock < 10 ? 'text-red-500' : 'text-emerald-600'}`}>
                    {p.stock} {p.unit}
                  </span>
                  <button
                    onClick={() => onRestockProduct(p, 10)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${isDarkMode ? 'bg-slate-800 text-slate-200' : 'bg-slate-100 text-slate-800'}`}
                  >
                    +10
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
