'use client';

import React, { useEffect, useState } from 'react';
import { api, FraudAssessment } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';

export default function FraudAssessmentsPage() {
  const [assessments, setAssessments] = useState<FraudAssessment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadAssessments() {
      try {
        const data = await api.getAdminFraudAssessments();
        setAssessments(data);
      } catch (error) {
        console.error('Failed to load fraud assessments', error);
      } finally {
        setLoading(false);
      }
    }

    loadAssessments();
  }, []);

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-chivo font-bold uppercase tracking-wider">Fraud Assessments</h1>
        <p className="text-slate-400 text-sm font-mono mt-1">Risk scoring for claims</p>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="p-4 border-b border-slate-700/60 flex items-center justify-between">
          <h3 className="text-lg font-chivo font-bold uppercase tracking-wider">Assessments</h3>
          <span className="text-xs font-mono text-slate-500">{assessments.length} total</span>
        </div>

        {loading ? (
          <div className="p-6 text-slate-500 font-mono text-sm">Loading assessments...</div>
        ) : assessments.length === 0 ? (
          <div className="p-6 text-slate-500 font-mono text-sm">No fraud assessments found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/60">
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Claim ID</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Risk Level</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Risk Score</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Summary</th>
                </tr>
              </thead>
              <tbody>
                {assessments.map((assessment) => (
                  <tr key={assessment.id} className="border-b border-slate-700/30">
                    <td className="px-4 py-3 text-sm font-mono text-slate-300">{assessment.claimId}</td>
                    <td className="px-4 py-3"><StatusBadge status={assessment.riskLevel} /></td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">{Math.round(assessment.riskScore)}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{assessment.summary}</td>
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
