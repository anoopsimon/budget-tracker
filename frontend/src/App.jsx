import { useState, useEffect, useCallback, Component } from 'react';

// ── ERROR BOUNDARY ────────────────────────────────────────────────────────────
class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 32, textAlign: 'center', fontFamily: 'Roboto, sans-serif' }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>⚠️</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#d93025', marginBottom: 8 }}>Something went wrong</div>
          <div style={{ fontSize: 13, color: '#5f6368', marginBottom: 20 }}>{this.state.error.message}</div>
          <button onClick={() => { this.setState({ error: null }); window.location.reload(); }}
            style={{ background: '#1a73e8', border: 'none', borderRadius: 12, color: '#fff', fontWeight: 700, fontSize: 14, padding: '12px 24px', cursor: 'pointer' }}>
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
import { api } from './api.js';
import ExpensesTab from './tabs/ExpensesTab.jsx';
import IncomeTab from './tabs/IncomeTab.jsx';
import DashboardTab from './tabs/DashboardTab.jsx';
import AIAnalyticsTab from './tabs/AIAnalyticsTab.jsx';
import SettingsPanel from './components/SettingsPanel.jsx';

const TABS = [
  { id: 'expenses',  label: 'Expenses',  icon: ExpIcon },
  { id: 'income',    label: 'Income',    icon: IncIcon },
  { id: 'dashboard', label: 'Dashboard', icon: DashIcon },
  { id: 'ai',        label: 'AI',        icon: AIIcon },
];

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = [CURRENT_YEAR - 1, CURRENT_YEAR, CURRENT_YEAR + 1];

export default function App() {
  const [tab, setTab] = useState('expenses');
  const [year, setYear] = useState(CURRENT_YEAR);
  const [showSettings, setShowSettings] = useState(false);
  const [categories, setCategories] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [income, setIncome] = useState([]);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [store, settings] = await Promise.all([api.getStore(), api.getSettings()]);
        setCategories(store.categories || []);
        setExpenses(store.expenses || []);
        setIncome(store.income || []);
        setHasApiKey(settings.hasKey);
      } catch (e) {
        console.error('Load error', e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const refreshAll = useCallback(async () => {
    const store = await api.getStore();
    setCategories(store.categories || []);
    setExpenses(store.expenses || []);
    setIncome(store.income || []);
  }, []);

  const ActiveTab = {
    expenses:  ExpensesTab,
    income:    IncomeTab,
    dashboard: DashboardTab,
    ai:        AIAnalyticsTab,
  }[tab];

  if (loading) return <LoadScreen />;

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100dvh',
      maxWidth: 520,
      margin: '0 auto',
      background: '#f8f9fa',
      boxSizing: 'border-box',
      paddingTop: 'env(safe-area-inset-top)',
      paddingBottom: 'env(safe-area-inset-bottom)',
    }}>
      {/* Header */}
      <header style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '12px 16px 10px',
        background: '#fff',
        borderBottom: '1px solid #e8eaed',
        position: 'sticky', top: 0, zIndex: 50,
        boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'linear-gradient(135deg, #1a73e8, #0d47a1)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 18, flexShrink: 0,
          }}>🔐</div>
          <div>
            <div style={{ fontSize: 17, fontWeight: 700, color: '#202124', letterSpacing: '-0.01em', lineHeight: 1.1 }}>Vault</div>
            <div style={{ fontSize: 10, color: '#80868b', letterSpacing: '0.06em', fontFamily: "'Google Sans Mono', monospace" }}>PERSONAL FINANCE</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <select value={year} onChange={e => setYear(+e.target.value)}
            style={{
              background: '#e8f0fe', border: 'none', borderRadius: 20,
              color: '#1a73e8', padding: '6px 12px', fontSize: 13,
              fontWeight: 700, cursor: 'pointer', outline: 'none',
              fontFamily: "'Google Sans Mono', monospace",
            }}>
            {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <button onClick={() => setShowSettings(true)}
            style={{
              background: 'none', border: '1px solid #e8eaed', borderRadius: 20,
              color: '#5f6368', padding: '6px 10px', cursor: 'pointer', fontSize: 16,
              lineHeight: 1,
            }}>⚙️</button>
        </div>
      </header>

      {/* Main content */}
      <main style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
        <ActiveTab
          key={`${tab}-${year}`}
          year={year}
          categories={categories}
          setCategories={setCategories}
          expenses={expenses}
          setExpenses={setExpenses}
          income={income}
          setIncome={setIncome}
          hasApiKey={hasApiKey}
          onNeedSettings={() => setShowSettings(true)}
          onRefresh={refreshAll}
        />
      </main>

      {/* Bottom nav */}
      <nav style={{
        display: 'flex',
        background: '#fff',
        borderTop: '1px solid #e8eaed',
        paddingBottom: 'env(safe-area-inset-bottom, 8px)',
        boxShadow: '0 -2px 8px rgba(0,0,0,0.06)',
      }}>
        {TABS.map(t => {
          const active = tab === t.id;
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              style={{
                flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center',
                gap: 3, padding: '10px 0 8px',
                background: 'none', border: 'none', cursor: 'pointer',
                color: active ? '#1a73e8' : '#80868b',
                transition: 'color 0.15s',
                position: 'relative',
              }}>
              {active && (
                <div style={{
                  position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)',
                  width: 56, height: 3, background: '#1a73e8', borderRadius: '0 0 3px 3px',
                }} />
              )}
              <Icon size={22} color={active ? '#1a73e8' : '#80868b'} />
              <span style={{ fontSize: 10, fontWeight: active ? 700 : 500, letterSpacing: '0.02em' }}>{t.label}</span>
            </button>
          );
        })}
      </nav>

      {showSettings && (
        <SettingsPanel
          categories={categories}
          setCategories={setCategories}
          hasApiKey={hasApiKey}
          setHasApiKey={setHasApiKey}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}

function LoadScreen() {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100dvh',
      gap: 16,
      background: '#f8f9fa',
      boxSizing: 'border-box',
      paddingTop: 'env(safe-area-inset-top)',
      paddingBottom: 'env(safe-area-inset-bottom)',
    }}>
      <div style={{ width: 48, height: 48, borderRadius: 14, background: 'linear-gradient(135deg, #1a73e8, #0d47a1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24 }}>🔐</div>
      <div style={{ fontSize: 20, fontWeight: 700, color: '#202124' }}>Vault</div>
      <div style={{ width: 36, height: 36, border: '3px solid #e8eaed', borderTopColor: '#1a73e8', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  );
}

// ── ICONS (inline SVG) ────────────────────────────────────────────────────────
function ExpIcon({ size = 24, color = 'currentColor' }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2z"/><path d="M12 6v6l4 2"/>
  </svg>;
}
function IncIcon({ size = 24, color = 'currentColor' }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
  </svg>;
}
function DashIcon({ size = 24, color = 'currentColor' }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
  </svg>;
}
function AIIcon({ size = 24, color = 'currentColor' }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z"/><path d="M12 8v4l3 3"/>
  </svg>;
}
