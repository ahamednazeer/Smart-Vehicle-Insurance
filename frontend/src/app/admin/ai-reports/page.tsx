'use client';

import React, { useEffect, useState } from 'react';
import { api, AIReport } from '@/lib/api';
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
      <div>
        <h1 className="text-2xl font-chivo font-bold uppercase tracking-wider">AI Reports</h1>
        <p className="text-slate-400 text-sm font-mono mt-1">Grok damage analysis outputs</p>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="p-4 border-b border-slate-700/60 flex items-center justify-between">
          <h3 className="text-lg font-chivo font-bold uppercase tracking-wider">Damage Analysis</h3>
          <span className="text-xs font-mono text-slate-500">{reports.length} reports</span>
        </div>

        {loading ? (
          <div className="p-6 text-slate-500 font-mono text-sm">Loading reports...</div>
        ) : reports.length === 0 ? (
          <div className="p-6 text-slate-500 font-mono text-sm">No AI reports found.</div>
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
