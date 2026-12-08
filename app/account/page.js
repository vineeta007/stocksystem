'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';

const label = { display: 'block', fontSize: 10, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#6b675e', marginBottom: 6 };
const input = { width: '100%', padding: '10px 12px', border: '1px solid #ddd6c8', borderRadius: 8, fontSize: 14, background: '#fff', color: '#111' };
const card = { background: '#fff', border: '1px solid #e5e0d5', borderRadius: 12, padding: 24 };

export default function AccountPage() {
  const { user, logout } = useAuth();
  if (!user) return null;
  return <AccountForm key={user.id || user.username} user={user} logout={logout} />;
}

function AccountForm({ user, logout }) {
  const [form, setForm] = useState({
    displayName: user.displayName || '',
    username: user.username || '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function save(e) {
    e.preventDefault();
    setMessage(null);
    if (form.newPassword && form.newPassword !== form.confirmPassword) {
      return setMessage({ type: 'error', text: 'New passwords do not match.' });
    }
    if ((form.newPassword || form.username !== user?.username) && !form.currentPassword) {
      return setMessage({ type: 'error', text: 'Enter your current password to change login details.' });
    }
    setSaving(true);
    try {
      const res = await fetch('/api/account', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save.');
      setForm((f) => ({ ...f, currentPassword: '', newPassword: '', confirmPassword: '' }));
      setMessage({ type: 'ok', text: 'Saved. Login details updated.' });
      if (json.credentialsChanged) window.location.reload();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ padding: '40px 32px', maxWidth: 760, margin: '0 auto', fontFamily: "'Sora', sans-serif" }}>
      <h1 style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 40, margin: 0 }}>My Account</h1>
      <p style={{ color: '#6b675e', margin: '6px 0 24px' }}>
        Signed in as <strong>{user?.username || '—'}</strong> · {user?.role || ''}
      </p>

      {message && (
        <div style={{
          padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 13,
          background: message.type === 'error' ? '#fef2f2' : '#f0fdf4',
          color: message.type === 'error' ? '#b91c1c' : '#15803d',
          border: `1px solid ${message.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
        }}>{message.text}</div>
      )}

      <form onSubmit={save} style={{ display: 'grid', gap: 18 }}>
        <section style={card}>
          <h2 style={{ margin: '0 0 16px', fontSize: 16 }}>Profile</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div>
              <label style={label}>Display name</label>
              <input style={input} value={form.displayName} onChange={set('displayName')} required />
            </div>
            <div>
              <label style={label}>Username</label>
              <input style={input} value={form.username} onChange={set('username')} required />
            </div>
          </div>
        </section>

        <section style={card}>
          <h2 style={{ margin: '0 0 6px', fontSize: 16 }}>Change password</h2>
          <p style={{ margin: '0 0 16px', fontSize: 12, color: '#8a857a' }}>Leave blank to keep your current password.</p>
          <div style={{ display: 'grid', gap: 14 }}>
            <div>
              <label style={label}>New password</label>
              <input style={input} type="password" value={form.newPassword} onChange={set('newPassword')} autoComplete="new-password" />
            </div>
            <div>
              <label style={label}>Confirm new password</label>
              <input style={input} type="password" value={form.confirmPassword} onChange={set('confirmPassword')} autoComplete="new-password" />
            </div>
            <div>
              <label style={label}>Current password (required to change login)</label>
              <input style={input} type="password" value={form.currentPassword} onChange={set('currentPassword')} autoComplete="current-password" />
            </div>
          </div>
        </section>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button type="submit" disabled={saving} style={{
            padding: '10px 20px', borderRadius: 8, border: '1px solid #111', background: '#111',
            color: '#fff', fontWeight: 700, fontSize: 12, letterSpacing: '0.08em', textTransform: 'uppercase',
            cursor: saving ? 'wait' : 'pointer',
          }}>{saving ? 'Saving…' : 'Save changes'}</button>
          <button type="button" onClick={logout} style={{
            padding: '10px 20px', borderRadius: 8, border: '1px solid #ddd6c8', background: 'transparent',
            color: '#a01818', fontWeight: 600, fontSize: 12, cursor: 'pointer',
          }}>Sign out</button>
        </div>
      </form>
    </div>
  );
}
