'use client';

import React, { useEffect, useState } from 'react';
import { api, User } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadUsers() {
      try {
        const data = await api.getAdminUsers();
        setUsers(data);
      } catch (err: unknown) {
        const text = err instanceof Error ? err.message : 'Failed to load users';
        setError(text);
      } finally {
        setLoading(false);
      }
    }

    loadUsers();
  }, []);

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-chivo font-bold uppercase tracking-wider">Users</h1>
        <p className="text-slate-400 text-sm font-mono mt-1">Admin-level user management view</p>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="p-4 border-b border-slate-700/60 flex items-center justify-between">
          <h3 className="text-lg font-chivo font-bold uppercase tracking-wider">User Registry</h3>
          <span className="text-xs font-mono text-slate-500">{users.length} total</span>
        </div>

        {loading ? (
          <div className="p-6 text-slate-500 font-mono text-sm">Loading users...</div>
        ) : error ? (
          <div className="p-6 text-red-400 font-mono text-sm">{error}</div>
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
                    <td className="px-4 py-3 text-sm text-slate-200">{user.name}</td>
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
    </div>
  );
}
