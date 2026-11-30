import React, { useState, useEffect } from 'react';
import { Download, Plus, Edit3, Check, X } from 'lucide-react';
import { PRODUCT_CATEGORIES, getItemMeta } from '../data/mockData';

export default function StockTab({
  isDarkMode,
  uiLabels,
  products,
  initialFilter = 'All',
  onDownloadInventoryPdf,
  onRestockProduct,
  onUpdateProduct,
  onAddProduct
}) {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newProd, setNewProd] = useState({ name: '', hindi_name: '', price: '', unit: 'kg', stock: '', category: 'Staples' });
  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState({ price: '', stock: '' });
  const [filterCat, setFilterCat] = useState(initialFilter);

  useEffect(() => {
    setFilterCat(initialFilter);
  }, [initialFilter]);

  const cardBg = isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-100';
  const inputCls = isDarkMode
    ? 'px-3 py-2 text-xs border border-slate-700 bg-slate-800 text-slate-100 rounded-xl focus:outline-none'
    : 'px-3 py-2 text-xs border border-slate-200 bg-white text-slate-900 rounded-xl focus:outline-none';

  const filtered = products.filter(p => {
    const cat = p.category || getItemMeta(p.name).category;
    if (filterCat === 'All') return true;
    if (filterCat === 'Low Stock') return Number(p.stock) < 10;
    return cat === filterCat;
  });

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newProd.name.trim() || !newProd.price || !newProd.stock) return;
    await onAddProduct({
      name: newProd.name.trim(),
      hindi_name: newProd.hindi_name.trim(),
      price: Number(newProd.price),
      unit: newProd.unit,
      stock: Number(newProd.stock),
      category: newProd.category
    });
    setNewProd({ name: '', hindi_name: '', price: '', unit: 'kg', stock: '', category: 'Staples' });
    setShowAddForm(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center gap-2">
        <h2 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          {uiLabels.currentStock} ({filtered.length}/{products.length})
        </h2>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowAddForm(!showAddForm)}
            className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors"
          >
            <Plus className="w-3 h-3" />
            {uiLabels.addProduct}
          </button>
          <button
            onClick={onDownloadInventoryPdf}
            className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1.5 rounded-lg border transition-colors ${isDarkMode ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
          >
            <Download className="w-3 h-3" />
            PDF
          </button>
        </div>
      </div>

      {/* Category & Low Stock Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {[...PRODUCT_CATEGORIES, 'Low Stock'].map(cat => {
          const active = filterCat === cat;
          return (
            <button
              key={cat}
              onClick={() => setFilterCat(cat)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap border transition-all ${
                active
                  ? (cat === 'Low Stock' ? 'bg-red-500 text-white border-red-500' : 'bg-amber-500 text-slate-950 border-amber-500')
                  : (isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white' : 'bg-white border-slate-200 text-slate-500 hover:text-black')
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {showAddForm && (
        <form onSubmit={handleCreate} className={`p-4 border rounded-2xl space-y-3 ${cardBg}`}>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              placeholder="Item Name (e.g. Ghee)"
              value={newProd.name}
              onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
              className={inputCls}
              required
            />
            <input
              type="text"
              placeholder="Hindi Name (optional)"
              value={newProd.hindi_name}
              onChange={(e) => setNewProd({ ...newProd, hindi_name: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-4 gap-2">
            <input
              type="number"
              min="1"
              step="0.01"
              placeholder="Price (₹)"
              value={newProd.price}
              onChange={(e) => setNewProd({ ...newProd, price: e.target.value })}
              className={inputCls}
              required
            />
            <select
              value={newProd.unit}
              onChange={(e) => setNewProd({ ...newProd, unit: e.target.value })}
              className={inputCls}
            >
              <option value="kg">kg</option>
              <option value="packet">packet</option>
              <option value="litre">litre</option>
              <option value="piece">piece</option>
              <option value="bottle">bottle</option>
            </select>
            <input
              type="number"
              min="0"
              step="0.1"
              placeholder="Stock"
              value={newProd.stock}
              onChange={(e) => setNewProd({ ...newProd, stock: e.target.value })}
              className={inputCls}
              required
            />
            <select
              value={newProd.category}
              onChange={(e) => setNewProd({ ...newProd, category: e.target.value })}
              className={inputCls}
            >
              {PRODUCT_CATEGORIES.filter(c => c !== 'All').map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddForm(false)} className="px-3 py-1.5 text-xs text-slate-400">
              Cancel
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-xl text-xs font-bold bg-amber-500 text-slate-950">
              Save Item
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.map(p => {
          const isEditing = editingId === p.id;
          const meta = getItemMeta(p.name);
          const pct = Math.min(100, Math.max(4, Math.round((Number(p.stock) / 50) * 100)));
          const barColor = p.stock < 10 ? 'bg-red-500' : p.stock < 20 ? 'bg-amber-400' : 'bg-emerald-500';

          return (
            <div key={p.id} className={`p-4 border rounded-2xl space-y-2.5 ${cardBg}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg shrink-0 ${isDarkMode ? 'bg-slate-800' : 'bg-slate-50'}`}>
                    {meta.emoji}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {p.name}{' '}
                      {p.hindi_name && <span className="text-[11px] font-normal text-slate-400">({p.hindi_name})</span>}
                    </p>
                    <p className="text-[10px] text-slate-400 font-medium">₹{p.price} per {p.unit}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`text-xs font-bold tabular-nums ${p.stock < 10 ? 'text-red-500' : 'text-emerald-500'}`}>
                    {p.stock} {p.unit}
                  </span>
                  <button
                    onClick={() => onRestockProduct(p, 10)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${isDarkMode ? 'bg-slate-800 hover:bg-amber-500 hover:text-slate-950 text-slate-200' : 'bg-slate-100 hover:bg-amber-500 hover:text-slate-950 text-slate-700'}`}
                    title="Add +10 stock"
                  >
                    +10
                  </button>
                  <button
                    onClick={() => {
                      if (isEditing) {
                        setEditingId(null);
                      } else {
                        setEditingId(p.id);
                        setEditValues({ price: String(p.price), stock: String(p.stock) });
                      }
                    }}
                    className="p-1.5 text-slate-400 hover:text-amber-500 transition-colors"
                    aria-label={`Edit ${p.name}`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Slim Stock Health Progress Bar */}
              <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-800' : 'bg-slate-100'}`}>
                <div className={`h-full rounded-full transition-all duration-300 ${barColor}`} style={{ width: `${pct}%` }} />
              </div>

              {isEditing && (
                <div className="pt-2 border-t border-slate-500/10 flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={editValues.price}
                    onChange={(e) => setEditValues({ ...editValues, price: e.target.value })}
                    className={`w-24 ${inputCls}`}
                    placeholder="Price"
                  />
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={editValues.stock}
                    onChange={(e) => setEditValues({ ...editValues, stock: e.target.value })}
                    className={`w-24 ${inputCls}`}
                    placeholder="Stock"
                  />
                  <button
                    onClick={() => {
                      onUpdateProduct(p.id, {
                        price: Number(editValues.price || p.price),
                        stock: Number(editValues.stock ?? p.stock)
                      });
                      setEditingId(null);
                    }}
                    className="p-2 rounded-lg bg-emerald-500 text-white"
                    aria-label="Save changes"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="p-2 rounded-lg text-slate-400"
                    aria-label="Cancel edit"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
