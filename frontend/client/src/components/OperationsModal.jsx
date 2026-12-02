import React, { useEffect, useState } from 'react';
import { X, Wallet, Users, ShieldCheck, KeyRound, History, ArrowDownUp } from 'lucide-react';

export default function OperationsModal({
  mode, // null | 'shift' | 'staff' | 'audit'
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

  useEffect(() => {
    if (!mode) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onClose]);

  if (!mode) return null;

  const activeShift = shiftInfo?.active;
  const movements = shiftInfo?.movements || [];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg ui-surface rounded-xl shadow-2xl overflow-hidden modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-hairline flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold">
            {mode === 'shift' && <><Wallet className="w-4 h-4 text-brand-600" /><span>Cash Drawer &amp; Petty Cash</span></>}
            {mode === 'staff' && <><Users className="w-4 h-4 text-brand-600" /><span>Counter Staff &amp; Roles</span></>}
            {mode === 'audit' && <><History className="w-4 h-4 text-brand-600" /><span>Store Activity Log</span></>}
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600" aria-label="Close modal">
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
                    className="space-y-3.5"
                  >
                    <div className="rounded-lg border border-hairline bg-elevated/60 grid grid-cols-2 divide-x divide-hairline text-xs">
                      <div className="p-3">
                        <span className="text-zinc-500 block">Opened By</span>
                        <span className="font-semibold text-sm">{activeShift.opened_by}</span>
                      </div>
                      <div className="p-3">
                        <span className="text-zinc-500 block">Opening Float</span>
                        <span className="font-semibold text-sm numeral">₹{activeShift.opening_float}</span>
                      </div>
                    </div>
                    <div className="px-3.5 py-2.5 rounded-lg border border-brand-600/25 bg-brand-700/5 flex justify-between items-center text-xs">
                      <span className="font-semibold">Expected Drawer Cash:</span>
                      <span className="text-base font-bold text-brand-700 dark:text-teal-300 numeral">₹{activeShift.expected_cash}</span>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-medium block">Physical Counted Cash (₹)</label>
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="1"
                        required
                        value={countedCash}
                        onChange={(e) => setCountedCash(e.target.value)}
                        placeholder="Count notes & coins in drawer"
                        className="ui-input w-full"
                      />
                      {countedCash !== '' && (
                        <p className={`text-xs font-semibold numeral ${Number(countedCash) - Number(activeShift.expected_cash) === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                          Variance: ₹{(Number(countedCash) - Number(activeShift.expected_cash)).toFixed(2)}
                        </p>
                      )}
                    </div>
                    <input
                      type="text"
                      value={shiftNote}
                      onChange={(e) => setShiftNote(e.target.value)}
                      placeholder="Closing notes (optional)"
                      className="ui-input w-full"
                    />
                    <button type="submit" className="w-full h-10 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold">
                      Close Shift &amp; Lock Tally
                    </button>
                  </form>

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
                    className="p-3.5 rounded-lg border border-hairline bg-elevated/40 space-y-2.5"
                  >
                    <p className="text-xs font-semibold flex items-center gap-1.5">
                      <ArrowDownUp className="w-3.5 h-3.5 text-brand-600" />
                      Petty Cash / Paid-Out
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={moveForm.movement_type}
                        onChange={(e) => setMoveForm({ ...moveForm, movement_type: e.target.value })}
                        className="ui-input"
                      >
                        <option value="paid_out">Paid Out (-)</option>
                        <option value="expense">Expense (-)</option>
                        <option value="cash_in">Cash In (+)</option>
                      </select>
                      <input
                        type="number"
                        inputMode="decimal"
                        min="1"
                        step="1"
                        placeholder="Amount (₹)"
                        value={moveForm.amount}
                        onChange={(e) => setMoveForm({ ...moveForm, amount: e.target.value })}
                        className="ui-input"
                        required
                      />
                      <input
                        type="text"
                        placeholder="Reason (e.g. Tea/Ice)"
                        value={moveForm.reason}
                        onChange={(e) => setMoveForm({ ...moveForm, reason: e.target.value })}
                        className="ui-input"
                        required
                      />
                    </div>
                    <button type="submit" className="px-3.5 h-8 rounded-lg bg-brand-700 text-white text-xs font-semibold">
                      Log Movement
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
                  className="space-y-3"
                >
                  <label className="text-xs font-medium block">Opening Cash Float (₹)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="1"
                    required
                    value={openingFloat}
                    onChange={(e) => setOpeningFloat(e.target.value)}
                    className="ui-input w-full"
                  />
                  <input
                    type="text"
                    value={shiftNote}
                    onChange={(e) => setShiftNote(e.target.value)}
                    placeholder="Shift label (e.g. Morning Counter)"
                    className="ui-input w-full"
                  />
                  <button type="submit" className="w-full h-10 rounded-lg bg-brand-700 hover:bg-brand-800 text-white text-xs font-semibold">
                    Open Cash Shift
                  </button>
                </form>
              )}

              {movements.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-hairline">
                  <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Petty Cash Log</p>
                  <div className="divide-y divide-hairline border border-hairline rounded-lg overflow-hidden">
                    {movements.slice(0, 5).map(m => (
                      <div key={m.id} className="px-3 py-2 text-xs flex justify-between items-center">
                        <div>
                          <p className="font-medium">{m.reason}</p>
                          <p className="text-[11px] text-zinc-500">{m.movement_type.replace('_', ' ')} • {m.actor_name}</p>
                        </div>
                        <span className={`font-semibold numeral ${m.movement_type === 'cash_in' ? 'text-emerald-600' : 'text-red-600'}`}>
                          {m.movement_type === 'cash_in' ? '+' : '-'}₹{m.amount}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(shiftInfo?.history) && shiftInfo.history.filter(s => s.status === 'closed').length > 0 && (
                <div className="space-y-2 pt-2 border-t border-hairline">
                  <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Recent Closed Shifts</p>
                  <div className="divide-y divide-hairline border border-hairline rounded-lg overflow-hidden">
                    {shiftInfo.history.filter(s => s.status === 'closed').slice(0, 4).map(s => (
                      <div key={s.id} className="px-3 py-2 text-xs flex justify-between items-center">
                        <div>
                          <p className="font-semibold">{s.closed_by || s.opened_by}</p>
                          <p className="text-[11px] text-zinc-500 numeral">Exp ₹{s.expected_cash} • Counted ₹{s.counted_cash}</p>
                        </div>
                        <span className={`font-bold numeral ${Number(s.variance) === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
                          {Number(s.variance) >= 0 ? `+₹${s.variance}` : `-₹${Math.abs(s.variance)}`}
                        </span>
                      </div>
                    ))}
                  </div>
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
                className="p-3.5 rounded-lg border border-hairline bg-elevated/50 space-y-2.5"
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <KeyRound className="w-3.5 h-3.5 text-brand-600" />
                  <span>Switch Cashier PIN (Current: <span className="uppercase text-brand-600">{currentRole || 'owner'}</span>)</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="4–6 digit PIN"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    className="ui-input flex-1"
                    required
                  />
                  <button type="submit" className="px-4 h-[38px] rounded-lg bg-brand-700 text-white text-xs font-semibold">Switch</button>
                </div>
              </form>

              {(currentRole === 'owner' || currentRole === 'manager') && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await onAddStaff(staffForm);
                    setStaffForm({ name: '', role: 'cashier', pin: '' });
                  }}
                  className="space-y-2.5"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Add Staff</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input type="text" placeholder="Name" value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} className="ui-input" required />
                    <select value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })} className="ui-input">
                      <option value="cashier">Cashier</option>
                      <option value="manager">Manager</option>
                    </select>
                    <input type="text" inputMode="numeric" maxLength={6} pattern="\d{4,6}" placeholder="4–6 digit PIN" value={staffForm.pin} onChange={(e) => setStaffForm({ ...staffForm, pin: e.target.value })} className="ui-input" required />
                  </div>
                  <button type="submit" className="px-4 h-9 rounded-lg bg-brand-700 text-white text-xs font-semibold">Add Staff</button>
                </form>
              )}

              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-zinc-500 uppercase tracking-wider">Registered Staff ({staffList.length})</p>
                {staffList.length === 0 ? (
                  <p className="text-xs text-zinc-500">No cashiers added yet. Owner account has full privileges.</p>
                ) : (
                  <div className="divide-y divide-hairline border border-hairline rounded-lg overflow-hidden">
                    {staffList.map(st => (
                      <div key={st.id} className="px-3 py-2 text-xs flex items-center justify-between">
                        <span className="font-semibold">{st.name}</span>
                        <span className="px-2 py-0.5 rounded bg-brand-700/10 text-brand-700 dark:text-teal-300 font-semibold uppercase text-[11px]">{st.role}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {mode === 'audit' && (
            <div className="space-y-2">
              {auditLogs.length === 0 ? (
                <div className="py-8 text-center text-xs text-zinc-500 space-y-2">
                  <ShieldCheck className="w-6 h-6 mx-auto text-zinc-400" />
                  <p>No activity recorded yet.</p>
                </div>
              ) : (
                <div className="divide-y divide-hairline border border-hairline rounded-lg overflow-hidden">
                  {auditLogs.map(log => (
                    <div key={log.id} className="px-3 py-2.5 text-xs flex justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold">{log.action} <span className="text-zinc-500 font-normal">({log.entity_type} {log.entity_id ? `#${log.entity_id}` : ''})</span></p>
                        <p className="text-[11px] text-zinc-500 truncate">{log.actor_name} ({log.actor_role})</p>
                      </div>
                      <span className="text-[11px] text-zinc-400 numeral shrink-0">{(log.created_at || '').slice(11, 19)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
