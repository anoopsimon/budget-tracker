import { useState } from 'react';
import { api } from '../api.js';
import { Sheet, Field, Input, Select, PrimaryBtn, IconBtn, Chip, Card, Empty, C, FREQUENCIES } from '../components/ui.jsx';
import { annualExpense, calcOccurrences, fmt } from '../utils.js';

const EMPTY_FORM = {
  name: '', categoryId: '', amount: '', frequency: 'monthly',
  startDate: '', endDate: '', comment: '',
};

export default function ExpensesTab({ year, categories, setCategories, expenses, setExpenses }) {
  const [filterCat, setFilterCat] = useState('all');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);

  const yearExp = expenses.filter(e => e.year === year);
  const filtered = filterCat === 'all' ? yearExp : yearExp.filter(e => e.categoryId === filterCat);
  const total = yearExp.reduce((s, e) => s + annualExpense(e, year), 0);
  const catMap = Object.fromEntries(categories.map(c => [c.id, c]));

  function openAdd() { setEditing(null); setShowForm(true); }
  function openEdit(exp) { setEditing(exp); setShowForm(true); }

  async function saveExpense(form) {
    const item = { ...form, year, amount: parseFloat(form.amount) };
    try {
      if (editing) {
        const updated = await api.updateExpense(editing.id, { ...item, id: editing.id });
        setExpenses(prev => prev.map(e => e.id === editing.id ? updated : e));
      } else {
        const created = await api.addExpense(item);
        setExpenses(prev => [...prev, created]);
      }
      setShowForm(false);
    } catch (e) { alert(e.message); }
  }

  async function deleteExpense(id) {
    if (!confirm('Delete this expense?')) return;
    try {
      await api.deleteExpense(id);
      setExpenses(prev => prev.filter(e => e.id !== id));
    } catch (e) { alert(e.message); }
  }

  return (
    <div style={{ padding: '16px 16px 100px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
        <div>
          <div style={{ fontSize: 11, color: C.muted, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 4 }}>Total Expenses {year}</div>
          <div style={{ fontSize: 32, fontWeight: 800, color: C.red, letterSpacing: '-0.03em', fontFamily: "'Google Sans Mono', monospace" }}>{fmt(total)}</div>
          <div style={{ fontSize: 12, color: C.muted, fontFamily: "'Google Sans Mono', monospace" }}>{fmt(total / 12)}/month avg</div>
        </div>
        <button onClick={openAdd} style={{
          background: C.blue, border: 'none', borderRadius: 14, color: '#fff',
          fontWeight: 700, fontSize: 15, padding: '12px 20px', cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 6, boxShadow: '0 2px 8px rgba(26,115,232,0.35)',
        }}>+ Add</button>
      </div>

      {/* Filter chips */}
      <div style={{ display: 'flex', gap: 7, overflowX: 'auto', paddingBottom: 10, marginBottom: 16, scrollbarWidth: 'none' }}>
        <Chip label="All" color={C.blue} active={filterCat === 'all'} onClick={() => setFilterCat('all')} />
        {categories.map(c => (
          <Chip key={c.id} label={c.name} color={c.color} active={filterCat === c.id} onClick={() => setFilterCat(c.id)} />
        ))}
      </div>

      {/* List */}
      {filtered.length === 0
        ? <Empty icon="💸" message="No expenses yet" action="Tap + Add to start tracking" />
        : filtered.map(exp => <ExpenseRow key={exp.id} exp={exp} cat={catMap[exp.categoryId]} year={year} onEdit={() => openEdit(exp)} onDelete={() => deleteExpense(exp.id)} />)
      }

      {showForm && (
        <ExpenseForm
          initial={editing}
          year={year}
          categories={categories}
          setCategories={setCategories}
          onSave={saveExpense}
          onClose={() => setShowForm(false)}
        />
      )}
    </div>
  );
}

function ExpenseRow({ exp, cat, year, onEdit, onDelete }) {
  const ann = annualExpense(exp, year);
  const occ = calcOccurrences(exp.frequency, exp.startDate, exp.endDate, year);
  return (
    <div style={{ background: '#fff', border: `1px solid ${C.border}`, borderRadius: 14, padding: '14px 16px', marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 9, height: 9, borderRadius: '50%', background: cat?.color || C.muted, flexShrink: 0 }} />
              <span style={{ fontWeight: 700, fontSize: 15, color: C.text }}>{exp.name}</span>
            </div>
            {cat && (
              <span style={{ background: cat.color + '18', color: cat.color, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>
                {cat.name}
              </span>
            )}
          </div>
          <div style={{ fontSize: 12, color: C.muted, fontFamily: "'Google Sans Mono', monospace", marginBottom: 3 }}>
            {fmt(exp.amount)} × {occ}× ({exp.frequency})
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span style={{ fontSize: 15, fontWeight: 800, color: C.red, fontFamily: "'Google Sans Mono', monospace" }}>{fmt(ann)}/yr</span>
            <span style={{ fontSize: 12, color: C.muted, fontFamily: "'Google Sans Mono', monospace" }}>{fmt(ann / 12)}/mo</span>
          </div>
          {(exp.startDate || exp.endDate) && (
            <div style={{ fontSize: 11, color: C.muted, marginTop: 3, fontFamily: "'Google Sans Mono', monospace" }}>
              📅 {exp.startDate || `${exp.year || ''}-01-01`} → {exp.endDate || 'Dec 31'}
            </div>
          )}
          {exp.comment && (
            <div style={{ fontSize: 12, color: C.muted, marginTop: 4, fontStyle: 'italic' }}>💬 {exp.comment}</div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          <IconBtn onClick={onEdit}>✏️</IconBtn>
          <IconBtn danger onClick={onDelete}>🗑</IconBtn>
        </div>
      </div>
    </div>
  );
}

function ExpenseForm({ initial, year, categories, setCategories, onSave, onClose }) {
  const [form, setForm] = useState(initial
    ? { ...initial, amount: String(initial.amount) }
    : { ...EMPTY_FORM, categoryId: categories[0]?.id || '' }
  );
  const [newCatMode, setNewCatMode] = useState(false);
  const [newCat, setNewCat] = useState({ name: '', color: '#1a73e8' });
  const [saving, setSaving] = useState(false);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const occ = (form.amount && form.frequency)
    ? calcOccurrences(form.frequency, form.startDate, form.endDate, year) : 0;
  const preview = occ * (parseFloat(form.amount) || 0);

  async function handleNewCat() {
    if (!newCat.name.trim()) return;
    const cat = await api.addCategory({ name: newCat.name.trim(), color: newCat.color });
    setCategories(prev => [...prev, cat]);
    set('categoryId', cat.id);
    setNewCatMode(false);
    setNewCat({ name: '', color: '#1a73e8' });
  }

  async function handleSave() {
    if (!form.name.trim() || !form.amount || !form.categoryId) {
      alert('Please fill in Name, Amount, and Category.');
      return;
    }
    setSaving(true);
    await onSave(form);
    setSaving(false);
  }

  return (
    <Sheet title={initial ? 'Edit Expense' : 'New Expense'} onClose={onClose}>
      <Field label="Name">
        <Input value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g. Netflix, Mortgage" autoFocus />
      </Field>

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

      <Field label="Category">
        {!newCatMode ? (
          <Select value={form.categoryId} onChange={e => {
            if (e.target.value === '__new__') { setNewCatMode(true); }
            else { set('categoryId', e.target.value); }
          }}>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            <option value="__new__">＋ New category…</option>
          </Select>
        ) : (
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <Input value={newCat.name} onChange={e => setNewCat(n => ({ ...n, name: e.target.value }))}
              placeholder="Category name..." style={{ flex: 1 }} autoFocus
              onKeyDown={e => e.key === 'Enter' && handleNewCat()} />
            <input type="color" value={newCat.color} onChange={e => setNewCat(n => ({ ...n, color: e.target.value }))}
              style={{ width: 42, height: 42, border: `1.5px solid ${C.border}`, borderRadius: 10, background: 'none', cursor: 'pointer', padding: 3 }} />
            <button onClick={handleNewCat} style={{ background: C.blue, border: 'none', borderRadius: 10, color: '#fff', fontWeight: 700, padding: '0 14px', height: 42, cursor: 'pointer', fontSize: 15 }}>✓</button>
            <button onClick={() => setNewCatMode(false)} style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 10, color: C.sub, padding: '0 10px', height: 42, cursor: 'pointer' }}>✕</button>
          </div>
        )}
      </Field>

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
      {form.amount && occ > 0 && (
        <div style={{ background: C.blueL, borderRadius: 12, padding: '12px 14px', marginBottom: 16, border: `1px solid ${C.blue}30` }}>
          <div style={{ fontSize: 11, color: C.blue, fontWeight: 600, marginBottom: 3, letterSpacing: '0.04em', textTransform: 'uppercase' }}>Preview for {year}</div>
          <div style={{ fontFamily: "'Google Sans Mono', monospace", color: C.blue, fontWeight: 700, fontSize: 15 }}>
            {occ}× {form.frequency} = {fmt(preview)}
          </div>
        </div>
      )}

      <PrimaryBtn onClick={handleSave} disabled={saving}>
        {saving ? 'Saving…' : initial ? 'Update Expense' : 'Add Expense'}
      </PrimaryBtn>
    </Sheet>
  );
}
