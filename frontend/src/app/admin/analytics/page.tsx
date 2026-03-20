'use client';

import React, { useEffect, useState } from 'react';
import { api, AdminMetrics } from '@/lib/api';
import { DataCard } from '@/components/DataCard';
import { PageIntro } from '@/components/PageIntro';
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
      <PageIntro
        eyebrow="Performance"
        title="Analytics"
        description="Operational throughput, approval efficiency, settlement quality, and fraud exposure in one view."
        meta={`${approvalRate}% approval rate`}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <DataCard title="Approval Rate" value={`${approvalRate}%`} icon={ChartLineUp} />
        <DataCard title="Completed Claims" value={metrics.completedClaims} icon={CheckCircle} />
        <DataCard title="Rejected Claims" value={metrics.rejectedClaims} icon={XCircle} />
        <DataCard title="Pending Staff" value={metrics.pendingReviewClaims} icon={Timer} />
      </div>

      <div className="card p-6">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <div className="surface-panel">
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">Total Claims</p>
            <p className="mt-2 text-2xl font-mono text-blue-300">{metrics.totalClaims}</p>
          </div>
          <div className="surface-panel">
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">AI Completed</p>
            <p className="mt-2 text-2xl font-mono text-violet-300">{metrics.aiCompletedClaims}</p>
          </div>
          <div className="surface-panel">
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">Average Settlement</p>
            <p className="mt-2 text-2xl font-mono text-emerald-300">₹{metrics.averageSettlement.toLocaleString()}</p>
          </div>
          <div className="surface-panel">
            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">High-Risk Claims</p>
            <p className="mt-2 text-2xl font-mono text-orange-300">{metrics.highRiskClaims}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
