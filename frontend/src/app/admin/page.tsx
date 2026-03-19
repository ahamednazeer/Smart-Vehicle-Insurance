'use client';

import React, { useEffect, useState } from 'react';
import { DataCard } from '@/components/DataCard';
import { StatusBadge } from '@/components/StatusBadge';
import {
  Users,
  FileText,
  ClipboardText,
  Robot,
  ChartLineUp,
} from '@phosphor-icons/react';
import { api, AdminMetrics, Claim } from '@/lib/api';

const initialMetrics: AdminMetrics = {
  totalUsers: 0,
  totalPolicies: 0,
  activePolicies: 0,
  totalClaims: 0,
  aiCompletedClaims: 0,
  pendingReviewClaims: 0,
  approvedClaims: 0,
  rejectedClaims: 0,
  completedClaims: 0,
  averageSettlement: 0,
  highRiskClaims: 0,
};

export default function AdminDashboard() {
  const [metrics, setMetrics] = useState<AdminMetrics>(initialMetrics);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [metricsData, claimsData] = await Promise.all([
          api.getAdminMetrics(),
          api.getAdminClaims(),
        ]);
        setMetrics(metricsData);
        setClaims(claimsData.slice(0, 8));
      } catch (err) {
        console.error('Failed to fetch admin data', err);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-chivo font-bold uppercase tracking-wider">Admin Overview</h1>
        <p className="text-slate-400 text-sm font-mono mt-1">System monitoring and operational control</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <DataCard title="Total Users" value={metrics.totalUsers} icon={Users} />
        <DataCard title="Policies" value={metrics.totalPolicies} icon={FileText} />
        <DataCard title="Claims" value={metrics.totalClaims} icon={ClipboardText} />
        <DataCard title="AI Completed" value={metrics.aiCompletedClaims} icon={Robot} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <DataCard title="Pending Review" value={metrics.pendingReviewClaims} icon={ClipboardText} />
        <DataCard title="Approved" value={metrics.approvedClaims} icon={ChartLineUp} />
        <DataCard title="Rejected" value={metrics.rejectedClaims} icon={ChartLineUp} />
        <DataCard
          title="Avg Settlement"
          value={`₹${metrics.averageSettlement.toLocaleString()}`}
          icon={ChartLineUp}
        />
      </div>

      <div className="card p-4">
        <p className="text-xs font-mono uppercase tracking-wider text-slate-500">Fraud Monitor</p>
        <p className="text-sm text-slate-300 mt-1">
          High-risk claims detected: <span className="font-mono text-orange-300">{metrics.highRiskClaims}</span>
        </p>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="p-4 border-b border-slate-700/60 flex items-center justify-between">
          <h3 className="text-lg font-chivo font-bold uppercase tracking-wider">Recent Claims</h3>
          <span className="text-xs font-mono text-slate-500">{claims.length} shown</span>
        </div>

        {loading ? (
          <div className="p-6 text-slate-500 font-mono text-sm">Loading...</div>
        ) : claims.length === 0 ? (
          <div className="p-6 text-slate-500 font-mono text-sm">No claims found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/60">
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Claim #</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">User</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">AI Cost</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Status</th>
                </tr>
              </thead>
              <tbody>
                {claims.map((claim) => (
                  <tr key={claim.id} className="border-b border-slate-700/30">
                    <td className="px-4 py-3 text-sm font-mono text-slate-300">{claim.claimNumber}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{claim.user?.name || claim.userId}</td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">
                      {claim.aiReport?.estimatedRepairCost
                        ? `₹${Number(claim.aiReport.estimatedRepairCost).toLocaleString()}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={claim.status} />
                    </td>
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
