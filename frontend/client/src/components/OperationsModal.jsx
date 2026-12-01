import React, { useState } from 'react';
import { X, Wallet, Users, ShieldCheck, KeyRound, History, ArrowDownUp } from 'lucide-react';

export default function OperationsModal({
  mode, // null | 'shift' | 'staff' | 'audit'
  isDarkMode,
  shiftInfo,
  staffList,
  auditLogs,
  currentRole,
  onClose,
  onOpenShift,
  onCloseShift,
  onRecordCashMovement,
  onAddStaff,
  onSwitchPin
}) {
  const [openingFloat, setOpeningFloat] = useState('500');
  const [countedCash, setCountedCash] = useState('');
  const [shiftNote, setShiftNote] = useState('');
  const [moveForm, setMoveForm] = useState({ movement_type: 'paid_out', amount: '', reason: '' });
  const [staffForm, setStaffForm] = useState({ name: '', role: 'cashier', pin: '' });
  const [pinInput, setPinInput] = useState('');

  if (!mode) return null;

  const surface = isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-900';
  const inputCls = isDarkMode
    ? 'w-full px-3.5 py-2.5 text-xs border border-slate-700 bg-slate-950 text-slate-100 rounded-xl focus:outline-none focus:border-teal-500'
    : 'w-full px-3.5 py-2.5 text-xs border border-slate-300 bg-white text-slate-900 rounded-xl focus:outline-none focus:border-teal-600';

  const activeShift = shiftInfo?.active;
  const movements = shiftInfo?.movements || [];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className={`w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden ${surface}`}>
        <div className={`px-5 py-4 border-b flex items-center justify-between ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="flex items-center gap-2 text-sm font-extrabold">
            {mode === 'shift' && <><Wallet className="w-4 h-4 text-teal-600" /><span>Cash Drawer Shift &amp; Petty Cash</span></>}
            {mode === 'staff' && <><Users className="w-4 h-4 text-teal-600" /><span>Counter Staff &amp; Role Switching</span></>}
            {mode === 'audit' && <><History className="w-4 h-4 text-teal-600" /><span>Immutable Store Audit Log</span></>}
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600" aria-label="Close modal">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 max-h-[75vh] overflow-y-auto space-y-5">
          {mode === 'shift' && (
            <>
              {activeShift ? (
                <div className="space-y-4">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await onCloseShift({ counted_cash: Number(countedCash || 0), notes: shiftNote });
                      setCountedCash('');
                      setShiftNote('');
                    }}
                    className="space-y-4"
                  >
                    <div className={`p-4 rounded-xl border grid grid-cols-2 gap-3 text-xs ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-teal-50/70 border-teal-200'}`}>
                      <div>
                        <span className="text-slate-500 block">Opened By</span>
                        <span className="font-bold text-sm">{activeShift.opened_by}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Opening Cash Float</span>
                        <span className="font-bold text-sm tabular-nums">₹{activeShift.opening_float}</span>
                      </div>
                      <div className="col-span-2 pt-2 border-t border-slate-500/15 flex justify-between items-center">
                        <span className="font-bold">Expected Cash in Galla (incl. Paid-Out):</span>
                        <span className="text-lg font-extrabold text-teal-600 tabular-nums">₹{activeShift.expected_cash}</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-bold block">Physical Counted Cash (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        required
                        value={countedCash}
                        onChange={(e) => setCountedCash(e.target.value)}
                        placeholder="Count notes & coins in drawer"
                        className={inputCls}
                      />
                      {countedCash !== '' && (
                        <p className={`text-xs font-bold ${Number(countedCash) - Number(activeShift.expected_cash) === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                          Variance: ₹{(Number(countedCash) - Number(activeShift.expected_cash)).toFixed(2)}
                        </p>
                      )}
                    </div>
                    <input
                      type="text"
                      value={shiftNote}
                      onChange={(e) => setShiftNote(e.target.value)}
                      placeholder="Closing notes (optional)"
                      className={inputCls}
                    />
                    <button type="submit" className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold">
                      Close Shift &amp; Lock Tally
                    </button>
                  </form>

                  {/* Petty Cash / Drawer Expense Movement */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!moveForm.amount || !moveForm.reason.trim()) return;
                      await onRecordCashMovement?.({
                        movement_type: moveForm.movement_type,
                        amount: Number(moveForm.amount),
                        reason: moveForm.reason.trim()
                      });
                      setMoveForm({ movement_type: 'paid_out', amount: '', reason: '' });
                    }}
                    className={`p-3.5 rounded-xl border space-y-2.5 ${isDarkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'}`}
                  >
                    <p className="text-xs font-bold flex items-center gap-1.5">
                      <ArrowDownUp className="w-3.5 h-3.5 text-teal-600" />
                      Log Petty Cash / Drawer Paid-Out
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={moveForm.movement_type}
                        onChange={(e) => setMoveForm({ ...moveForm, movement_type: e.target.value })}
                        className={inputCls}
                      >
                        <option value="paid_out">Paid Out (-)</option>
                        <option value="expense">Shop Expense (-)</option>
                        <option value="cash_in">Cash Added (+)</option>
                      </select>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        placeholder="Amount (₹)"
                        value={moveForm.amount}
                        onChange={(e) => setMoveForm({ ...moveForm, amount: e.target.value })}
                        className={inputCls}
                        required
                      />
                      <input
                        type="text"
                        placeholder="Reason (e.g. Ice/Tea)"
                        value={moveForm.reason}
                        onChange={(e) => setMoveForm({ ...moveForm, reason: e.target.value })}
                        className={inputCls}
                        required
                      />
                    </div>
                    <button type="submit" className="px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold">
                      Record Cash Movement
                    </button>
                  </form>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await onOpenShift({ opening_float: Number(openingFloat || 0), notes: shiftNote });
                    setShiftNote('');
                  }}
                  className="space-y-3.5"
                >
                  <label className="text-xs font-bold block">Opening Cash Float (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={openingFloat}
                    onChange={(e) => setOpeningFloat(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    value={shiftNote}
                    onChange={(e) => setShiftNote(e.target.value)}
                    placeholder="Shift label (e.g. Morning Counter)"
                    className={inputCls}
                  />
                  <button type="submit" className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold">
                    Open Cash Drawer Shift
                  </button>
                </form>
              )}

              {movements.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-500/15">
                  <p className="text-xs font-bold text-slate-500 uppercase">Recent Petty Cash Movements</p>
                  {movements.slice(0, 5).map(m => (
                    <div key={m.id} className={`p-2.5 rounded-xl border text-xs flex justify-between items-center ${isDarkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'}`}>
                      <div>
                        <p className="font-bold">{m.reason}</p>
                        <p className="text-slate-500">{m.movement_type.replace('_', ' ')} • {m.actor_name}</p>
                      </div>
                      <span className={`font-extrabold tabular-nums ${m.movement_type === 'cash_in' ? 'text-emerald-600' : 'text-red-600'}`}>
                        {m.movement_type === 'cash_in' ? '+' : '-'}₹{m.amount}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {Array.isArray(shiftInfo?.history) && shiftInfo.history.filter(s => s.status === 'closed').length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-500/15">
                  <p className="text-xs font-bold text-slate-500 uppercase">Recent Closed Shifts</p>
                  {shiftInfo.history.filter(s => s.status === 'closed').slice(0, 4).map(s => (
                    <div key={s.id} className={`p-3 rounded-xl border text-xs flex justify-between items-center ${isDarkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'}`}>
                      <div>
                        <p className="font-bold">{s.closed_by || s.opened_by}</p>
                        <p className="text-slate-500">Expected ₹{s.expected_cash} • Counted ₹{s.counted_cash}</p>
                      </div>
                      <span className={`font-extrabold ${Number(s.variance) === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                        {Number(s.variance) >= 0 ? `+₹${s.variance}` : `-₹${Math.abs(s.variance)}`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {mode === 'staff' && (
            <>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!pinInput.trim()) return;
                  await onSwitchPin(pinInput.trim());
                  setPinInput('');
                }}
                className={`p-4 rounded-xl border space-y-3 ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <KeyRound className="w-4 h-4 text-teal-600" />
                  <span>Quick Switch Cashier via PIN (Current role: <span className="uppercase text-teal-600">{currentRole || 'owner'}</span>)</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="password"
                    maxLength={6}
                    placeholder="Enter 4-6 digit staff PIN"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    className={`flex-1 ${inputCls}`}
                    required
                  />
                  <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold">Switch</button>
                </div>
              </form>

              {(currentRole === 'owner' || currentRole === 'manager') && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await onAddStaff(staffForm);
                    setStaffForm({ name: '', role: 'cashier', pin: '' });
                  }}
                  className="space-y-3"
                >
                  <p className="text-xs font-bold uppercase text-slate-500">Add Staff Member</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input type="text" placeholder="Staff Name" value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} className={inputCls} required />
                    <select value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })} className={inputCls}>
                      <option value="cashier">Cashier</option>
                      <option value="manager">Manager</option>
                    </select>
                    <input type="text" maxLength={6} pattern="\d{4,6}" placeholder="PIN (4-6 digits)" value={staffForm.pin} onChange={(e) => setStaffForm({ ...staffForm, pin: e.target.value })} className={inputCls} required />
                  </div>
                  <button type="submit" className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold">Create Staff PIN</button>
                </form>
              )}

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-500 uppercase">Registered Staff ({staffList.length})</p>
                {staffList.length === 0 ? (
                  <p className="text-xs text-slate-500">No cashiers added yet. Owner account has full privileges.</p>
                ) : staffList.map(st => (
                  <div key={st.id} className={`p-3 rounded-xl border text-xs flex items-center justify-between ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
                    <span className="font-bold">{st.name}</span>
                    <span className="px-2 py-0.5 rounded bg-teal-600/15 text-teal-600 font-bold uppercase">{st.role}</span>
                  </div>
                ))}
              </div>
            </>
          )}

          {mode === 'audit' && (
            <div className="space-y-2">
              {auditLogs.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 space-y-2">
                  <ShieldCheck className="w-7 h-7 mx-auto text-slate-400" />
                  <p>No audit events recorded in this session yet.</p>
                </div>
              ) : auditLogs.map(log => (
                <div key={log.id} className={`p-3 rounded-xl border text-xs flex justify-between gap-2 ${isDarkMode ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'}`}>
                  <div className="min-w-0">
                    <p className="font-bold">{log.action} <span className="text-slate-500 font-normal">({log.entity_type} {log.entity_id ? `#${log.entity_id}` : ''})</span></p>
                    <p className="text-slate-500 truncate">{log.actor_name} ({log.actor_role})</p>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">{(log.created_at || '').slice(11, 19)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
