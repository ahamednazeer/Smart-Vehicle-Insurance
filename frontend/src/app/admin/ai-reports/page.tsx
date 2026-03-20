'use client';

import React, { useEffect, useState } from 'react';
import { api, AIReport } from '@/lib/api';
import { EmptyState } from '@/components/EmptyState';
import { PageIntro } from '@/components/PageIntro';
import { PanelHeader } from '@/components/PanelHeader';
import { StatusBadge } from '@/components/StatusBadge';

export default function AIReportsPage() {
  const [reports, setReports] = useState<AIReport[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadReports() {
      try {
        const data = await api.getAdminAIReports();
        setReports(data);
      } catch (error) {
        console.error('Failed to load AI reports', error);
      } finally {
        setLoading(false);
      }
    }

    loadReports();
  }, []);

  return (
    <div className="space-y-6 animate-slide-up">
      <PageIntro
        eyebrow="Automation"
        title="AI Reports"
        description="Damage classification, severity estimation, and model output confidence for every analyzed claim."
        meta={`${reports.length} reports`}
      />

      <div className="card p-0 overflow-hidden">
        <PanelHeader
          title="Damage Analysis"
          description="AI-produced damage summaries used during claim review."
          meta={`${reports.length} reports`}
        />

        {loading ? (
          <EmptyState title="Loading Reports" description="Fetching AI analysis outputs from the processing queue." />
        ) : reports.length === 0 ? (
          <EmptyState title="No AI Reports" description="AI reports will appear after customers upload evidence and analysis completes." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/60">
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Claim ID</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Damage Type</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Severity</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Estimate</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Confidence</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Model</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report.id} className="border-b border-slate-700/30">
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">{report.claimId}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{report.damageType}</td>
                    <td className="px-4 py-3"><StatusBadge status={report.severity} /></td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-300">₹{Number(report.estimatedRepairCost).toLocaleString()}</td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">{Math.round(report.confidenceScore * 100)}%</td>
                    <td className="px-4 py-3 text-sm font-mono text-blue-300">{report.modelUsed}</td>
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
