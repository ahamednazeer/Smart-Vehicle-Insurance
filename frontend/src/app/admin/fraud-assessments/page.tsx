'use client';

import React, { useEffect, useState } from 'react';
import { api, FraudAssessment } from '@/lib/api';
import { EmptyState } from '@/components/EmptyState';
import { PageIntro } from '@/components/PageIntro';
import { PanelHeader } from '@/components/PanelHeader';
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
      <PageIntro
        eyebrow="Risk Engine"
        title="Fraud Assessments"
        description="Claim-level fraud scoring, triggered signals, and reviewer-facing risk summaries."
        meta={`${assessments.length} assessments`}
      />

      <div className="card p-0 overflow-hidden">
        <PanelHeader
          title="Assessments"
          description="Prioritized fraud scoring output used during manual review."
          meta={`${assessments.length} total`}
        />

        {loading ? (
          <EmptyState title="Loading Assessments" description="Collecting fraud scores and triggered signals." />
        ) : assessments.length === 0 ? (
          <EmptyState title="No Assessments" description="Fraud assessments will show up once claims start flowing through the rules engine." />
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
