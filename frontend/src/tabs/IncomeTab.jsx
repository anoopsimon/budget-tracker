import { useState } from 'react';
import { api } from '../api.js';
import { Sheet, Field, Input, Select, PrimaryBtn, IconBtn, Card, Empty, C, FREQUENCIES, INCOME_TYPES } from '../components/ui.jsx';
import { annualIncome, calcContractorIncome, calcOccurrences, fmt, totalWorkingDaysInYear } from '../utils.js';

const TYPE_COLORS = {
  Salary: C.blue, Contractor: C.teal, Rental: C.amber,
  Freelance: C.purple, Investment: C.green, Business: '#e65100', Other: C.muted,
};

const EMPTY_FORM = {
  name: '', incomeType: 'Salary', amount: '', frequency: 'monthly',
  startDate: '', endDate: '', comment: '',
  isContractor: false, dailyRate: '', unpaidLeaveWeeks: 4,
};

export default function IncomeTab({ year, income, setIncome }) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);

  const yearInc = income.filter(i => i.year === year);
  const total = yearInc.reduce((s, i) => s + annualIncome(i, year), 0);

  function openAdd() { setEditing(null); setShowForm(true); }
  function openEdit(inc) { setEditing(inc); setShowForm(true); }

  async function saveIncome(form) {
    const item = {
      ...form, year,
      amount: parseFloat(form.amount) || 0,
      dailyRate: parseFloat(form.dailyRate) || 0,
      unpaidLeaveWeeks: parseInt(form.unpaidLeaveWeeks) || 4,
    };
    try {
      if (editing) {
        const updated = await api.updateIncome(editing.id, { ...item, id: editing.id });
        setIncome(prev => prev.map(i => i.id === editing.id ? updated : i));
      } else {
        const created = await api.addIncome(item);
        setIncome(prev => [...prev, created]);
      }
      setShowForm(false);
    } catch (e) { alert(e.message); }
  }

  async function deleteIncome(id) {
    if (!confirm('Delete this income source?')) return;
    try {
      await api.deleteIncome(id);
      setIncome(prev => prev.filter(i => i.id !== id));
    } catch (e) { alert(e.message); }
  }

  return (
    <div style={{ padding: '16px 16px 100px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 11, color: C.muted, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 4 }}>Total Income {year}</div>
          <div style={{ fontSize: 32, fontWeight: 800, color: C.green, letterSpacing: '-0.03em', fontFamily: "'Google Sans Mono', monospace" }}>{fmt(total)}</div>
          <div style={{ fontSize: 12, color: C.muted, fontFamily: "'Google Sans Mono', monospace" }}>{fmt(total / 12)}/month avg</div>
        </div>
        <button onClick={openAdd} style={{
          background: C.green, border: 'none', borderRadius: 14, color: '#fff',
          fontWeight: 700, fontSize: 15, padding: '12px 20px', cursor: 'pointer',
          boxShadow: '0 2px 8px rgba(30,142,62,0.35)',
        }}>+ Add</button>
      </div>

      {/* Working days info */}
      <div style={{ background: C.tealL, borderRadius: 12, padding: '10px 14px', marginBottom: 16, border: `1px solid ${C.teal}30`, fontSize: 12, color: C.teal, fontWeight: 600 }}>
        📅 {year} has <span style={{ fontFamily: "'Google Sans Mono', monospace" }}>{totalWorkingDaysInYear(year)}</span> working days (VIC public holidays excluded)
      </div>

      {yearInc.length === 0
        ? <Empty icon="💰" message="No income sources yet" action="Tap + Add to get started" />
        : yearInc.map(inc => (
            <IncomeRow key={inc.id} inc={inc} year={year} onEdit={() => openEdit(inc)} onDelete={() => deleteIncome(inc.id)} />
          ))
      }

      {showForm && (
        <IncomeForm
          initial={editing}
          year={year}
          onSave={saveIncome}
          onClose={() => setShowForm(false)}
        />
      )}
    </div>
  );
}

function IncomeRow({ inc, year, onEdit, onDelete }) {
  const ann = annualIncome(inc, year);
  const col = TYPE_COLORS[inc.incomeType] || C.muted;

  let detail = '';
  if (inc.isContractor) {
    const { billableDays, totalWorkingDays, leaveDeduction } = calcContractorIncome(
      inc.dailyRate, inc.unpaidLeaveWeeks || 4, year, inc.startDate, inc.endDate
    );
    detail = `${fmt(inc.dailyRate)}/day × ${billableDays} days (${totalWorkingDays} working − ${leaveDeduction} leave)`;
  } else {
    const occ = calcOccurrences(inc.frequency, inc.startDate, inc.endDate, year);
    detail = `${fmt(inc.amount)} × ${occ}× (${inc.frequency})`;
  }

  return (
    <div style={{ background: '#fff', border: `1px solid ${C.border}`, borderRadius: 14, padding: '14px 16px', marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5, flexWrap: 'wrap' }}>
            <span style={{ background: col + '18', color: col, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>{inc.incomeType}</span>
            <span style={{ fontWeight: 700, fontSize: 15, color: C.text }}>{inc.name}</span>
          </div>
          <div style={{ fontSize: 12, color: C.muted, fontFamily: "'Google Sans Mono', monospace", marginBottom: 3 }}>{detail}</div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span style={{ fontSize: 15, fontWeight: 800, color: C.green, fontFamily: "'Google Sans Mono', monospace" }}>{fmt(ann)}/yr</span>
            <span style={{ fontSize: 12, color: C.muted, fontFamily: "'Google Sans Mono', monospace" }}>{fmt(ann / 12)}/mo</span>
          </div>
          {(inc.startDate || inc.endDate) && (
            <div style={{ fontSize: 11, color: C.muted, marginTop: 3, fontFamily: "'Google Sans Mono', monospace" }}>
              📅 {inc.startDate || `${year}-01-01`} → {inc.endDate || 'Dec 31'}
            </div>
          )}
          {inc.comment && <div style={{ fontSize: 12, color: C.muted, marginTop: 4, fontStyle: 'italic' }}>💬 {inc.comment}</div>}
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <IconBtn onClick={onEdit}>✏️</IconBtn>
          <IconBtn danger onClick={onDelete}>🗑</IconBtn>
        </div>
      </div>
    </div>
  );
}

function IncomeForm({ initial, year, onSave, onClose }) {
  const isEdit = !!initial;
  const [form, setForm] = useState(initial
    ? { ...initial, amount: String(initial.amount || ''), dailyRate: String(initial.dailyRate || ''), unpaidLeaveWeeks: initial.unpaidLeaveWeeks ?? 4 }
    : { ...EMPTY_FORM }
  );
  const [saving, setSaving] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const isContractor = form.incomeType === 'Contractor';

  // Preview
  let preview = null;
  if (isContractor && form.dailyRate) {
    const { annualAmount, monthlyAmount, billableDays, totalWorkingDays, leaveDeduction } =
      calcContractorIncome(parseFloat(form.dailyRate), parseInt(form.unpaidLeaveWeeks) || 4, year, form.startDate, form.endDate);
    preview = { annualAmount, monthlyAmount, billableDays, totalWorkingDays, leaveDeduction };
  } else if (!isContractor && form.amount && form.frequency) {
    const occ = calcOccurrences(form.frequency, form.startDate, form.endDate, year);
    preview = { occ, total: occ * (parseFloat(form.amount) || 0) };
  }

  async function handleSave() {
    if (!form.name.trim()) { alert('Please enter a name.'); return; }
    if (isContractor && !form.dailyRate) { alert('Please enter your daily rate.'); return; }
    if (!isContractor && !form.amount) { alert('Please enter an amount.'); return; }
    setSaving(true);
    await onSave({ ...form, isContractor });
    setSaving(false);
  }

  return (
    <Sheet title={isEdit ? 'Edit Income' : 'New Income'} onClose={onClose}>
      <Field label="Name / Source">
        <Input value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Anoop Salary, Rental Income" autoFocus />
      </Field>

      <Field label="Type">
        <Select value={form.incomeType} onChange={e => { set('incomeType', e.target.value); set('isContractor', e.target.value === 'Contractor'); }}>
          {INCOME_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
        </Select>
      </Field>

      {/* Contractor mode */}
      {isContractor ? (
        <>
          <div style={{ background: C.tealL, borderRadius: 12, padding: '12px 14px', marginBottom: 14, border: `1px solid ${C.teal}30` }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: C.teal, marginBottom: 4 }}>🦘 Australian Contractor Mode</div>
            <div style={{ fontSize: 11, color: C.teal, lineHeight: 1.5 }}>
              Enter your in-hand daily rate (after tax). We'll calculate billable days = working days − public holidays (VIC) − your unpaid leave weeks.
            </div>
          </div>
          <Field label="Daily Rate (in-hand, after tax)" hint="What you actually receive per working day">
            <Input type="number" value={form.dailyRate} onChange={e => set('dailyRate', e.target.value)} placeholder="e.g. 700" min="0" step="1" />
          </Field>
          <Field label="Unpaid Leave Weeks" hint="School holidays, personal leave, gaps between contracts">
            <Select value={form.unpaidLeaveWeeks} onChange={e => set('unpaidLeaveWeeks', parseInt(e.target.value))}>
              {[0,1,2,3,4,5,6,7,8,10,12].map(w => (
                <option key={w} value={w}>{w} week{w !== 1 ? 's' : ''} unpaid leave</option>
              ))}
            </Select>
          </Field>
        </>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <Field label="Amount ($)">
            <Input type="number" value={form.amount} onChange={e => set('amount', e.target.value)} placeholder="0.00" min="0" step="0.01" />
          </Field>
          <Field label="Frequency">
            <Select value={form.frequency} onChange={e => set('frequency', e.target.value)}>
              {FREQUENCIES.map(f => <option key={f} value={f}>{f}</option>)}
            </Select>
          </Field>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="Start Date" hint="Leave blank = Jan 1">
          <Input type="date" value={form.startDate} onChange={e => set('startDate', e.target.value)} />
        </Field>
        <Field label="End Date" hint="Leave blank = Dec 31">
          <Input type="date" value={form.endDate} onChange={e => set('endDate', e.target.value)} />
        </Field>
      </div>

      <Field label="Comment (optional)">
        <Input value={form.comment} onChange={e => set('comment', e.target.value)} placeholder="Notes..." />
      </Field>

      {/* Preview */}
      {preview && (
        <div style={{ background: C.greenL, borderRadius: 12, padding: '12px 14px', marginBottom: 16, border: `1px solid ${C.green}30` }}>
          <div style={{ fontSize: 11, color: C.green, fontWeight: 700, marginBottom: 6, letterSpacing: '0.04em', textTransform: 'uppercase' }}>Preview for {year}</div>
          {isContractor ? (
            <div style={{ fontFamily: "'Google Sans Mono', monospace", fontSize: 13, color: C.green, lineHeight: 1.7 }}>
              <div>Working days in window: <strong>{preview.totalWorkingDays}</strong></div>
              <div>Less {form.unpaidLeaveWeeks} weeks leave: −<strong>{preview.leaveDeduction} days</strong></div>
              <div>Billable days: <strong>{preview.billableDays}</strong></div>
              <div style={{ marginTop: 6, fontSize: 16, fontWeight: 800 }}>Annual: {fmt(preview.annualAmount)}</div>
              <div style={{ fontSize: 13, color: C.green + 'cc' }}>Monthly avg: {fmt(preview.monthlyAmount)}</div>
            </div>
          ) : (
            <div style={{ fontFamily: "'Google Sans Mono', monospace", color: C.green, fontWeight: 700, fontSize: 15 }}>
              {preview.occ}× {form.frequency} = {fmt(preview.total)}
            </div>
          )}
        </div>
      )}

      <PrimaryBtn onClick={handleSave} style={{ background: C.green }} disabled={saving}>
        {saving ? 'Saving…' : isEdit ? 'Update Income' : 'Add Income'}
      </PrimaryBtn>
    </Sheet>
  );
}
