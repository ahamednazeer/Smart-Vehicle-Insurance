'use client';

import React, { useEffect, useState } from 'react';
import { api, Policy } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';

export default function AdminPoliciesPage() {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadPolicies() {
      try {
        const data = await api.getAdminPolicies();
        setPolicies(data);
      } catch (error) {
        console.error('Failed to load policies', error);
      } finally {
        setLoading(false);
      }
    }

    loadPolicies();
  }, []);

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-chivo font-bold uppercase tracking-wider">Policies</h1>
        <p className="text-slate-400 text-sm font-mono mt-1">Company-wide policy records</p>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="p-4 border-b border-slate-700/60 flex items-center justify-between">
          <h3 className="text-lg font-chivo font-bold uppercase tracking-wider">Policies</h3>
          <span className="text-xs font-mono text-slate-500">{policies.length} total</span>
        </div>

        {loading ? (
          <div className="p-6 text-slate-500 font-mono text-sm">Loading policies...</div>
        ) : policies.length === 0 ? (
          <div className="p-6 text-slate-500 font-mono text-sm">No policies found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/60">
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Policy #</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Customer</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Vehicle</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Premium</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Coverage</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Status</th>
                </tr>
              </thead>
              <tbody>
                {policies.map((policy) => (
                  <tr key={policy.id} className="border-b border-slate-700/30">
                    <td className="px-4 py-3 text-sm font-mono text-slate-200">{policy.policyNumber}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{policy.user?.name || policy.userId}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{policy.vehicle?.vehicleNumber || policy.vehicleId}</td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">₹{Number(policy.premiumAmount).toLocaleString()}</td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">₹{Number(policy.coverageAmount).toLocaleString()}</td>
                    <td className="px-4 py-3"><StatusBadge status={policy.status} /></td>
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
