import { useState } from 'react';
import { api } from '../api.js';
import { Sheet, Field, Input, PrimaryBtn, IconBtn, C } from './ui.jsx';

export default function SettingsPanel({ categories, setCategories, hasApiKey, setHasApiKey, onClose }) {
  const [apiKey, setApiKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [newCat, setNewCat] = useState({ name: '', color: '#1a73e8' });
  const [addingCat, setAddingCat] = useState(false);

  async function saveKey() {
    if (!apiKey.trim()) return;
    setSaving(true);
    try {
      await api.saveSettings({ openaiKey: apiKey.trim() });
      setHasApiKey(true);
      setApiKey('');
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (e) {
      alert('Failed to save: ' + e.message);
    } finally {
      setSaving(false);
    }
  }

  async function addCategory() {
    if (!newCat.name.trim()) return;
    try {
      const cat = await api.addCategory({ name: newCat.name.trim(), color: newCat.color });
      setCategories(prev => [...prev, cat]);
      setNewCat({ name: '', color: '#1a73e8' });
      setAddingCat(false);
    } catch (e) {
      alert(e.message);
    }
  }

  async function deleteCategory(id) {
    if (!confirm('Delete this category? Existing items will keep it as a label.')) return;
    try {
      await api.deleteCategory(id);
      setCategories(prev => prev.filter(c => c.id !== id));
    } catch (e) {
      alert(e.message);
    }
  }

  async function exportData() {
    try {
      const store = await api.getStore();
      const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vault-export-${new Date().toISOString().slice(0,10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) { alert('Export failed: ' + e.message); }
  }
  return (
    <Sheet title="Settings" onClose={onClose}>
      {/* API Key */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
          🔑 OpenAI API Key
          {hasApiKey && <span style={{ background: C.greenL, color: C.green, fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 20 }}>✓ Saved</span>}
        </div>
        <Field label="Paste your key — stored securely on your server, never exposed to browser">
          <div style={{ display: 'flex', gap: 8 }}>
            <Input
              type="password"
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              placeholder={hasApiKey ? 'sk-•••• (replace existing)' : 'sk-...'}
            />
            <button onClick={saveKey} disabled={saving || !apiKey.trim()}
              style={{
                flexShrink: 0, background: C.blue, border: 'none', borderRadius: 12,
                color: '#fff', fontWeight: 700, padding: '0 16px', cursor: 'pointer',
                opacity: (saving || !apiKey.trim()) ? 0.5 : 1, fontSize: 13,
              }}>
              {saving ? '...' : saved ? '✓' : 'Save'}
            </button>
          </div>
        </Field>
        {saved && <div style={{ color: C.green, fontSize: 12, fontWeight: 600, marginTop: 4 }}>✓ API key saved to server</div>}
        <div style={{ fontSize: 11, color: C.muted, marginTop: 6, lineHeight: 1.5 }}>
          Your key lives in <code style={{ background: C.bg, padding: '1px 5px', borderRadius: 4 }}>/data/vault.json</code> on your server. It is only ever sent directly to OpenAI — never to any third party.
        </div>
      </div>

      {/* Categories */}
      <div>
        <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 12 }}>🏷️ Categories</div>
        {categories.map(c => (
          <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: `1px solid ${C.border}` }}>
            <div style={{ width: 12, height: 12, borderRadius: '50%', background: c.color, flexShrink: 0 }} />
            <span style={{ flex: 1, fontSize: 14, color: C.text }}>{c.name}</span>
            <IconBtn danger onClick={() => deleteCategory(c.id)}>✕</IconBtn>
          </div>
        ))}

        {addingCat ? (
          <div style={{ marginTop: 14, display: 'flex', gap: 8, alignItems: 'center' }}>
            <Input
              value={newCat.name}
              onChange={e => setNewCat(n => ({ ...n, name: e.target.value }))}
              placeholder="Category name..."
              style={{ flex: 1 }}
              onKeyDown={e => e.key === 'Enter' && addCategory()}
              autoFocus
            />
            <input type="color" value={newCat.color} onChange={e => setNewCat(n => ({ ...n, color: e.target.value }))}
              style={{ width: 42, height: 42, border: `1.5px solid ${C.border}`, borderRadius: 10, background: 'none', cursor: 'pointer', padding: 3 }} />
            <button onClick={addCategory}
              style={{ background: C.blue, border: 'none', borderRadius: 10, color: '#fff', fontWeight: 700, padding: '0 14px', height: 42, cursor: 'pointer', fontSize: 15 }}>+</button>
            <button onClick={() => setAddingCat(false)}
              style={{ background: C.bg, border: `1px solid ${C.border}`, borderRadius: 10, color: C.sub, padding: '0 10px', height: 42, cursor: 'pointer' }}>✕</button>
          </div>
        ) : (
          <button onClick={() => setAddingCat(true)}
            style={{
              marginTop: 14, width: '100%', background: C.blueL, border: `1.5px dashed ${C.blue}`,
              borderRadius: 12, color: C.blue, fontWeight: 700, fontSize: 14,
              padding: '12px', cursor: 'pointer',
            }}>
            + Add Category
          </button>
        )}
      </div>

      {/* Data */}
      <div style={{ marginTop: 28, paddingTop: 20, borderTop: `1px solid ${C.border}` }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 12 }}>📦 Data</div>
        <div style={{ fontSize: 12, color: C.muted, marginBottom: 12, lineHeight: 1.5 }}>
          Data is stored in <code style={{ background: C.bg, padding: '1px 5px', borderRadius: 4 }}>vault_data</code> Docker volume on your Linux Mint server. Persists across container restarts.
        </div>
        <button onClick={exportData} style={{ width: '100%', background: C.blueL, border: `1.5px solid ${C.blue}30`, borderRadius: 12, color: C.blue, padding: '12px', cursor: 'pointer', fontWeight: 700, fontSize: 14 }}>
          ⬇ Export data as JSON
        </button>
      </div>

      {/* Notifications */}
      <div style={{ marginTop: 28, paddingTop: 20, borderTop: `1px solid ${C.border}` }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginBottom: 12 }}>🔔 Notifications</div>
        <div style={{ fontSize: 12, color: C.muted, marginBottom: 12, lineHeight: 1.5 }}>
          Must be opened from home screen icon (not Safari) on iOS 16.4+
        </div>
        <button
          onClick={async () => {
            const perm = await Notification.requestPermission();
            if (perm === 'granted') {
              new Notification('Vault 🔐', {
                body: '✅ Notifications are working!',
                icon: '/icons/icon-192.png',
              });
            } else {
              alert(`Permission: ${perm}\n\nGo to iPhone Settings → Vault → Notifications → Allow`);
            }
          }}
          style={{
            width: '100%', background: C.blueL,
            border: `1.5px solid ${C.blue}30`,
            borderRadius: 12, color: C.blue,
            padding: '12px', cursor: 'pointer',
            fontWeight: 700, fontSize: 14,
          }}>
          🔔 Test Notification
        </button>
      </div>
    </Sheet>
  );
}
