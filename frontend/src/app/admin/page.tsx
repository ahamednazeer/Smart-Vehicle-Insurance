'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DataCard } from '@/components/DataCard';
import { StatusBadge } from '@/components/StatusBadge';
import { EmptyState } from '@/components/EmptyState';
import { PageIntro } from '@/components/PageIntro';
import { PanelHeader } from '@/components/PanelHeader';
import {
  Users,
  FileText,
  ClipboardText,
  Robot,
  ChartLineUp,
} from '@phosphor-icons/react';
import { api, AdminMetrics, Claim } from '@/lib/api';

const DASHBOARD_AUTO_REFRESH_MS = 5000;
const ADMIN_AUTO_REFRESH_STATUSES: Claim['status'][] = [
  'CREATED',
  'AI_PROCESSING',
  'AI_COMPLETED',
  'STAFF_REVIEW',
  'APPROVED',
  'BANK_DETAILS_PENDING',
  'BANK_DETAILS_SUBMITTED',
];

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleString();
}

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
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const backgroundRefreshInFlight = useRef(false);

  const fetchData = useCallback(async (options?: { background?: boolean }) => {
    const background = options?.background ?? false;
    if (background && backgroundRefreshInFlight.current) {
      return;
    }

    try {
      if (background) {
        backgroundRefreshInFlight.current = true;
        setIsRefreshing(true);
      }

      const [metricsData, claimsData] = await Promise.all([
        api.getAdminMetrics(),
        api.getAdminClaims(),
      ]);
      setMetrics(metricsData);
      setClaims(claimsData.slice(0, 8));
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      console.error('Failed to fetch admin data', err);
    } finally {
      if (background) {
        backgroundRefreshInFlight.current = false;
        setIsRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const shouldAutoRefresh = useMemo(
    () =>
      metrics.pendingReviewClaims > 0 ||
      metrics.totalClaims !== metrics.completedClaims + metrics.rejectedClaims ||
      claims.some((claim) => ADMIN_AUTO_REFRESH_STATUSES.includes(claim.status)),
    [claims, metrics],
  );

  useEffect(() => {
    if (!shouldAutoRefresh) {
      return;
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') {
        return;
      }

      void fetchData({ background: true });
    }, DASHBOARD_AUTO_REFRESH_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [fetchData, shouldAutoRefresh]);

  return (
    <div className="space-y-6 animate-slide-up">
      <PageIntro
        eyebrow="Control Room"
        title="Admin Overview"
        description="System monitoring, underwriting oversight, and live claims operations from one command surface."
        meta={
          <div className="space-y-1">
            <div>{claims.length} recent claims in view</div>
            <div className="text-[10px] tracking-normal normal-case text-slate-500">
              {isRefreshing
                ? 'Syncing overview...'
                : shouldAutoRefresh
                  ? 'Auto-sync every 5s'
                  : 'Sync idle'}
              {lastSyncedAt ? ` • ${formatDate(lastSyncedAt)}` : ''}
            </div>
          </div>
        }
      />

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

      <div className="notice-strip">
        <strong>Fraud Monitor</strong> {metrics.highRiskClaims} high-risk claims are currently flagged for manual attention.
      </div>

      <div className="card p-0 overflow-hidden">
        <PanelHeader
          title="Recent Claims"
          description="Latest claims entering automation and review queues."
          meta={`${claims.length} shown`}
        />

        {loading ? (
          <EmptyState title="Loading Claims" description="Pulling the latest claim traffic from the platform." />
        ) : claims.length === 0 ? (
          <EmptyState title="No Claims Yet" description="Claims will appear here as soon as customers start the process." />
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
