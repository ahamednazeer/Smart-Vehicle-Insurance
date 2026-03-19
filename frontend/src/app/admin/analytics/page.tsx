'use client';

import React, { useEffect, useState } from 'react';
import { api, AdminMetrics } from '@/lib/api';
import { DataCard } from '@/components/DataCard';
import { ChartLineUp, CheckCircle, XCircle, Timer } from '@phosphor-icons/react';

const emptyMetrics: AdminMetrics = {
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

export default function AnalyticsPage() {
  const [metrics, setMetrics] = useState<AdminMetrics>(emptyMetrics);

  useEffect(() => {
    async function loadMetrics() {
      try {
        const data = await api.getAdminMetrics();
        setMetrics(data);
      } catch (error) {
        console.error('Failed to load metrics', error);
      }
    }

    loadMetrics();
  }, []);

  const approvalRate =
    metrics.totalClaims === 0
      ? 0
      : Math.round((metrics.approvedClaims / metrics.totalClaims) * 100);

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-chivo font-bold uppercase tracking-wider">Analytics</h1>
        <p className="text-slate-400 text-sm font-mono mt-1">Operational claim-processing metrics</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <DataCard title="Approval Rate" value={`${approvalRate}%`} icon={ChartLineUp} />
        <DataCard title="Completed Claims" value={metrics.completedClaims} icon={CheckCircle} />
        <DataCard title="Rejected Claims" value={metrics.rejectedClaims} icon={XCircle} />
        <DataCard title="Pending Staff" value={metrics.pendingReviewClaims} icon={Timer} />
      </div>

      <div className="card p-6 space-y-3">
        <h3 className="text-lg font-chivo font-bold uppercase tracking-wider">Snapshot</h3>
        <p className="text-sm text-slate-300">
          Total claims: <span className="font-mono text-blue-300">{metrics.totalClaims}</span>
        </p>
        <p className="text-sm text-slate-300">
          AI completed claims: <span className="font-mono text-purple-300">{metrics.aiCompletedClaims}</span>
        </p>
        <p className="text-sm text-slate-300">
          Average settlement amount:{' '}
          <span className="font-mono text-green-300">₹{metrics.averageSettlement.toLocaleString()}</span>
        </p>
        <p className="text-sm text-slate-300">
          High-risk claims:{' '}
          <span className="font-mono text-orange-300">{metrics.highRiskClaims}</span>
        </p>
      </div>
    </div>
  );
}
