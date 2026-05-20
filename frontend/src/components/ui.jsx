// ── DESIGN TOKENS ─────────────────────────────────────────────────────────────
export const C = {
  blue:    '#1a73e8',
  blueL:   '#e8f0fe',
  green:   '#1e8e3e',
  greenL:  '#e6f4ea',
  red:     '#d93025',
  redL:    '#fce8e6',
  amber:   '#f29900',
  amberL:  '#fef7e0',
  purple:  '#7b1fa2',
  purpleL: '#f3e5f5',
  teal:    '#00796b',
  tealL:   '#e0f2f1',
  text:    '#202124',
  sub:     '#5f6368',
  muted:   '#80868b',
  border:  '#e8eaed',
  surface: '#ffffff',
  bg:      '#f8f9fa',
  card:    '#ffffff',
};

// ── MODAL BOTTOM SHEET ────────────────────────────────────────────────────────
export function Sheet({ title, onClose, children }) {
  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.4)', zIndex: 200, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div style={{
        background: C.surface, borderRadius: '24px 24px 0 0',
        maxHeight: '92dvh', overflowY: 'auto',
        padding: '0 0 env(safe-area-inset-bottom, 24px)',
        boxShadow: '0 -4px 24px rgba(0,0,0,0.12)',
      }}>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 4px' }}>
          <div style={{ width: 36, height: 4, borderRadius: 2, background: C.border }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 20px 16px' }}>
          <span style={{ fontSize: 18, fontWeight: 700, color: C.text }}>{title}</span>
          <button onClick={onClose} style={{ background: C.bg, border: 'none', borderRadius: '50%', width: 32, height: 32, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: C.sub, fontSize: 16 }}>✕</button>
        </div>
        <div style={{ padding: '0 20px 32px' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

// ── FORM FIELD ────────────────────────────────────────────────────────────────
export function Field({ label, hint, children }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: C.sub, marginBottom: 5, letterSpacing: '0.03em' }}>{label}</label>
      {children}
      {hint && <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>{hint}</div>}
    </div>
  );
}

const inputBase = {
  width: '100%', background: C.bg, border: `1.5px solid ${C.border}`,
  borderRadius: 12, color: C.text, padding: '11px 14px',
  fontSize: 14, outline: 'none', transition: 'border-color 0.15s',
  fontFamily: 'inherit',
};

export function Input({ style, ...props }) {
  return (
    <input
      style={{ ...inputBase, ...style }}
      onFocus={e => e.target.style.borderColor = C.blue}
      onBlur={e => e.target.style.borderColor = C.border}
      {...props}
    />
  );
}

export function Select({ style, children, ...props }) {
  return (
    <select
      style={{ ...inputBase, cursor: 'pointer', ...style }}
      onFocus={e => e.target.style.borderColor = C.blue}
      onBlur={e => e.target.style.borderColor = C.border}
      {...props}
    >
      {children}
    </select>
  );
}

// ── BUTTONS ───────────────────────────────────────────────────────────────────
export function PrimaryBtn({ children, style, ...props }) {
  return (
    <button style={{
      width: '100%', background: C.blue, border: 'none', borderRadius: 12,
      color: '#fff', fontWeight: 700, fontSize: 15, padding: '14px',
      cursor: 'pointer', fontFamily: 'inherit', letterSpacing: '0.01em',
      transition: 'opacity 0.15s', ...style,
    }}
      onMouseDown={e => e.currentTarget.style.opacity = '0.85'}
      onMouseUp={e => e.currentTarget.style.opacity = '1'}
      {...props}
    >
      {children}
    </button>
  );
}

export function IconBtn({ children, danger, style, ...props }) {
  return (
    <button style={{
      background: danger ? C.redL : C.bg,
      border: `1px solid ${danger ? '#f5c6c4' : C.border}`,
      borderRadius: 10, color: danger ? C.red : C.sub,
      padding: '6px 10px', cursor: 'pointer', fontSize: 14,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      lineHeight: 1, transition: 'all 0.15s', ...style,
    }} {...props}>{children}</button>
  );
}

// ── CHIP / PILL ───────────────────────────────────────────────────────────────
export function Chip({ label, color, active, onClick }) {
  return (
    <button onClick={onClick} style={{
      flexShrink: 0, padding: '6px 14px', borderRadius: 20,
      border: `1.5px solid ${active ? color : C.border}`,
      background: active ? color + '18' : C.surface,
      color: active ? color : C.muted,
      fontSize: 12, fontWeight: 600, cursor: 'pointer',
      transition: 'all 0.15s', whiteSpace: 'nowrap',
      fontFamily: 'inherit',
    }}>{label}</button>
  );
}

// ── STAT CARD ─────────────────────────────────────────────────────────────────
export function StatCard({ label, value, sub, color, icon, style }) {
  return (
    <div style={{
      background: C.card, border: `1px solid ${C.border}`, borderRadius: 16,
      padding: '16px', flex: 1, minWidth: 0, ...style,
    }}>
      <div style={{ fontSize: 11, color: C.muted, marginBottom: 8, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase' }}>
        {icon} {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 800, color, lineHeight: 1.1, letterSpacing: '-0.02em', fontFamily: "'Google Sans Mono', monospace" }}>{value}</div>
      {sub && <div style={{ fontSize: 11, color: C.muted, marginTop: 5, fontFamily: "'Google Sans Mono', monospace" }}>{sub}</div>}
    </div>
  );
}

// ── CARD ──────────────────────────────────────────────────────────────────────
export function Card({ children, style }) {
  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 16, ...style }}>
      {children}
    </div>
  );
}

export function SectionTitle({ children }) {
  return <div style={{ fontSize: 14, fontWeight: 700, color: C.text, marginBottom: 14 }}>{children}</div>;
}

// ── CUSTOM TOOLTIP ────────────────────────────────────────────────────────────
export function ChartTip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10, padding: '10px 14px', boxShadow: '0 4px 12px rgba(0,0,0,0.12)', fontSize: 12 }}>
      {label && <div style={{ color: C.muted, marginBottom: 4, fontWeight: 600 }}>{label}</div>}
      {payload.map((p, i) => (
        <div key={i} style={{ color: p.color || C.blue, fontWeight: 600, fontFamily: "'Google Sans Mono', monospace" }}>
          {p.name}: {new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(p.value)}
        </div>
      ))}
    </div>
  );
}

// ── EMPTY STATE ───────────────────────────────────────────────────────────────
export function Empty({ icon, message, action }) {
  return (
    <div style={{ textAlign: 'center', padding: '60px 20px', color: C.muted }}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>{icon}</div>
      <div style={{ fontSize: 15, marginBottom: 6, color: C.sub, fontWeight: 500 }}>{message}</div>
      {action && <div style={{ fontSize: 13 }}>{action}</div>}
    </div>
  );
}

// ── FREQUENCIES ───────────────────────────────────────────────────────────────
export const FREQUENCIES = ['daily', 'weekly', 'fortnightly', 'monthly', 'quarterly', 'yearly', 'one-off'];
export const INCOME_TYPES = ['Salary', 'Contractor', 'Rental', 'Freelance', 'Investment', 'Business', 'Other'];
