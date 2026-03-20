'use client';

import React, { FormEvent, useEffect, useState } from 'react';
import { api, User } from '@/lib/api';
import { PageIntro } from '@/components/PageIntro';
import { StatusBadge } from '@/components/StatusBadge';

export default function ProfilePage() {
  const [user, setUser] = useState<User | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    async function loadUser() {
      try {
        const me = await api.getMe();
        setUser(me);
        setName(me.name || '');
        setPhone(me.phone || '');
        setAddress(me.address || '');
      } catch (err: unknown) {
        const text = err instanceof Error ? err.message : 'Failed to load profile';
        setError(text);
      }
    }

    loadUser();
  }, []);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);

    try {
      const updated = await api.updateMe({ name, phone, address });
      setUser(updated);
      setMessage('Profile updated successfully.');
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : 'Failed to save profile';
      setError(text);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <PageIntro
        eyebrow="Identity"
        title="Profile"
        description="Keep your contact details accurate so policy issuance, claim processing, and payout updates stay aligned."
        meta={user?.email || 'Loading account'}
      />

      <div className="card p-6">
        <div className="flex items-center gap-3 mb-5">
          <div className="surface-panel flex h-12 w-12 items-center justify-center p-0 font-bold text-white bg-blue-700">
            {user?.name?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div>
            <p className="font-chivo font-bold uppercase tracking-wider">{user?.name || 'User'}</p>
            <p className="text-xs font-mono text-slate-400">{user?.email}</p>
          </div>
          {user && <StatusBadge status={user.role} className="ml-auto" />}
        </div>

        {error && <div className="feedback-error mb-3">{error}</div>}
        {message && <div className="feedback-success mb-3">{message}</div>}

        <form className="space-y-4" onSubmit={handleSave}>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Name</label>
            <input className="input-modern" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>

          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Phone</label>
            <input className="input-modern" value={phone} onChange={(e) => setPhone(e.target.value)} required />
          </div>

          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Address</label>
            <textarea className="input-modern min-h-[90px]" value={address} onChange={(e) => setAddress(e.target.value)} />
          </div>

          <button className="btn-primary" type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>
    </div>
  );
}
