'use client';

import React, { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { api, User } from '@/lib/api';
import { EmptyState } from '@/components/EmptyState';
import Modal from '@/components/Modal';
import { PageIntro } from '@/components/PageIntro';
import { PanelHeader } from '@/components/PanelHeader';
import { StatusBadge } from '@/components/StatusBadge';

const initialForm: {
  name: string;
  email: string;
  phone: string;
  password: string;
  address: string;
  role: 'CUSTOMER' | 'STAFF';
} = {
  name: '',
  email: '',
  phone: '',
  password: '',
  address: '',
  role: 'CUSTOMER',
};

type PendingUserReview = {
  name: string;
  email: string;
  phone: string;
  password: string;
  address?: string;
  role: 'CUSTOMER' | 'STAFF';
};

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [form, setForm] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pendingReview, setPendingReview] = useState<PendingUserReview | null>(null);

  const customerCount = useMemo(
    () => users.filter((user) => user.role === 'CUSTOMER').length,
    [users],
  );
  const staffCount = useMemo(
    () => users.filter((user) => user.role === 'STAFF').length,
    [users],
  );
  const passwordStrengthLabel = useMemo(() => {
    if (form.password.length >= 12) return 'strong';
    if (form.password.length >= 8) return 'acceptable';
    return 'needs attention';
  }, [form.password.length]);

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.getAdminUsers();
      setUsers(data);
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : 'Failed to load users';
      setError(text);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setPendingReview({
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      password: form.password,
      address: form.address.trim() || undefined,
      role: form.role,
    });
  }

  function closePendingReview() {
    if (submitting) {
      return;
    }

    setPendingReview(null);
  }

  async function confirmCreateUser() {
    if (!pendingReview) {
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      await api.createAdminUser(pendingReview);
      setPendingReview(null);
      setForm(initialForm);
      await loadUsers();
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : 'Failed to create user';
      setError(text);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <PageIntro
        eyebrow="Onboarding"
        title="Users"
        description="Create customer and staff accounts before assigning vehicles, policies, and claim access."
        meta={`${users.length} users`}
      />

      <div className="card p-6">
        <div className="info-grid mb-4">
          <div className="info-tile">
            <p className="info-kicker">Create User</p>
            <p className="info-value text-base">Access + Identity</p>
            <p className="info-caption">Set up customers and staff before onboarding assets.</p>
          </div>
          <div className="info-tile">
            <p className="info-kicker">Customers</p>
            <p className="info-value">{customerCount}</p>
            <p className="info-caption">Users available for vehicle and policy assignment.</p>
          </div>
          <div className="info-tile">
            <p className="info-kicker">Staff</p>
            <p className="info-value">{staffCount}</p>
            <p className="info-caption">Internal operators available for review workflows.</p>
          </div>
          <div className="info-tile md:col-span-1 xl:col-span-3">
            <p className="info-kicker">Policy</p>
            <p className="info-caption">Temporary passwords must follow the existing strength rule, and customer records created here are immediately available to vehicle and policy flows.</p>
          </div>
        </div>

        {error && <div className="feedback-error mt-4">{error}</div>}

        <form
          className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.1fr),minmax(0,0.9fr)]"
          onSubmit={handleSubmit}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="field-label">Full Name</label>
              <input
                className="input-modern"
                placeholder="Full Name"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                required
              />
            </div>
            <div>
              <label className="field-label">Email</label>
              <input
                className="input-modern"
                placeholder="Email"
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                required
              />
            </div>
            <div>
              <label className="field-label">Phone</label>
              <input
                className="input-modern"
                placeholder="Phone"
                value={form.phone}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
                required
              />
            </div>
            <div>
              <label className="field-label">Temporary Password</label>
              <input
                className="input-modern"
                placeholder="Temporary Password"
                type="password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                required
              />
            </div>
            <div className="md:col-span-2">
              <label className="field-label">Address</label>
              <input
                className="input-modern"
                placeholder="Address (Optional)"
                value={form.address}
                onChange={(event) => setForm({ ...form, address: event.target.value })}
              />
            </div>
            <div>
              <label className="field-label">Role</label>
              <select
                className="input-modern"
                value={form.role}
                onChange={(event) =>
                  setForm({
                    ...form,
                    role: event.target.value as 'CUSTOMER' | 'STAFF',
                  })
                }
              >
                <option value="CUSTOMER">Customer</option>
                <option value="STAFF">Staff</option>
              </select>
            </div>
            <div className="flex items-end">
              <button className="btn-primary w-full" disabled={submitting} type="submit">
                Review User Creation
              </button>
            </div>
          </div>

          <div className="surface-panel space-y-4">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                Preflight Review
              </p>
              <p className="mt-2 text-sm text-slate-300">
                Confirm the role, primary contact, and temporary access before committing the new
                identity.
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="info-tile">
                <p className="info-kicker">Role</p>
                <div className="mt-2">
                  <StatusBadge status={form.role} />
                </div>
                <p className="info-caption">
                  {form.role === 'CUSTOMER'
                    ? 'Will be available for vehicle and policy onboarding.'
                    : 'Will be able to operate internal review workflows.'}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Password State</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {form.password ? `${form.password.length} characters` : 'Not entered'}
                </p>
                <p className="info-caption">Strength: {passwordStrengthLabel}</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Primary Contact</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {form.name || 'Pending name'}
                </p>
                <p className="info-caption">{form.email || 'Pending email'}</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Address</p>
                <p className="mt-2 text-sm text-slate-100">
                  {form.address || 'No address supplied'}
                </p>
                <p className="info-caption">{form.phone || 'Pending phone number'}</p>
              </div>
            </div>

            <div className="notice-strip">
              Customer users become immediately selectable in vehicle and policy assignment forms.
            </div>
          </div>
        </form>
      </div>

      <div className="card p-0 overflow-hidden">
        <PanelHeader
          title="User Registry"
          description="Current active identities available inside the insurance platform."
          meta={`${users.length} total`}
        />

        {loading ? (
          <EmptyState title="Loading Users" description="Fetching the latest user registry from the platform." />
        ) : error ? (
          <div className="p-6"><div className="feedback-error">{error}</div></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/60">
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Name</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Email</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Phone</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Role</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Status</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className="border-b border-slate-700/30">
                    <td className="px-4 py-3 text-sm text-slate-200">
                      <div className="space-y-1">
                        <p>{user.name}</p>
                        <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">ID {user.id}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">{user.email}</td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">{user.phone}</td>
                    <td className="px-4 py-3"><StatusBadge status={user.role} /></td>
                    <td className="px-4 py-3"><StatusBadge status={user.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={!!pendingReview}
        onClose={closePendingReview}
        title="Confirm User Creation"
        size="lg"
      >
        {pendingReview && (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div className="info-tile">
                <p className="info-kicker">Name</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {pendingReview.name}
                </p>
                <p className="info-caption">Identity will be created with this display name.</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Role</p>
                <div className="mt-2">
                  <StatusBadge status={pendingReview.role} />
                </div>
                <p className="info-caption">
                  {pendingReview.role === 'CUSTOMER'
                    ? 'Eligible for vehicle, policy, and claim flows.'
                    : 'Eligible for staff-side review actions.'}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Email</p>
                <p className="mt-2 text-sm font-mono text-slate-100">
                  {pendingReview.email}
                </p>
                <p className="info-caption">Primary login identifier.</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Password</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {pendingReview.password.length} characters
                </p>
                <p className="info-caption">Temporary access credential for first login.</p>
              </div>
            </div>

            <div className="surface-panel">
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                Contact Record
              </p>
              <div className="mt-3 space-y-2 text-sm text-slate-300">
                <p>
                  Phone: <span className="font-mono text-slate-100">{pendingReview.phone}</span>
                </p>
                <p>
                  Address:{' '}
                  <span className="text-slate-100">
                    {pendingReview.address || 'No address supplied'}
                  </span>
                </p>
              </div>
            </div>

            <div className="notice-strip">
              <strong>Creation is immediate.</strong> The new user will appear in downstream admin
              workflows as soon as this is confirmed.
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-700/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-mono text-slate-500">
                Review the role and contact fields carefully before creating the account.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closePendingReview}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={confirmCreateUser}
                  disabled={submitting}
                >
                  {submitting ? 'Creating...' : 'Confirm User'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
