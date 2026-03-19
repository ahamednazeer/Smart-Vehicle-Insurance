'use client';

import React, { useEffect, useState } from 'react';
import { api, Claim } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';

export default function AdminClaimsPage() {
  const [reviewClaims, setReviewClaims] = useState<Claim[]>([]);
  const [allClaims, setAllClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [workingId, setWorkingId] = useState<number | null>(null);

  async function loadClaims() {
    try {
      setLoading(true);
      const [reviewQueue, claims] = await Promise.all([
        api.getReviewQueue(),
        api.getAdminClaims(),
      ]);
      setReviewClaims(reviewQueue);
      setAllClaims(claims);
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : 'Failed to load claims';
      setError(text);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadClaims();
  }, []);

  async function decide(claimId: number, decision: 'APPROVED' | 'REJECTED') {
    setError('');
    setWorkingId(claimId);
    try {
      const note =
        decision === 'APPROVED'
          ? window.prompt('Reviewer note (required for high-risk approvals):') || undefined
          : window.prompt('Optional rejection note:') || undefined;
      await api.submitClaimDecision(claimId, decision, note);
      await loadClaims();
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : 'Decision failed';
      setError(text);
    } finally {
      setWorkingId(null);
    }
  }

  async function settle(claimId: number) {
    setError('');
    setWorkingId(claimId);
    try {
      await api.settleClaim(claimId);
      await loadClaims();
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : 'Settlement failed';
      setError(text);
    } finally {
      setWorkingId(null);
    }
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-chivo font-bold uppercase tracking-wider">Claims Review</h1>
        <p className="text-slate-400 text-sm font-mono mt-1">Staff queue, approvals, and settlement</p>
      </div>

      {error && <div className="text-sm text-red-400">{error}</div>}

      <div className="card p-0 overflow-hidden">
        <div className="p-4 border-b border-slate-700/60 flex items-center justify-between">
          <h3 className="text-lg font-chivo font-bold uppercase tracking-wider">Pending Review Queue</h3>
          <span className="text-xs font-mono text-slate-500">{reviewClaims.length} pending</span>
        </div>

        {loading ? (
          <div className="p-6 text-slate-500 font-mono text-sm">Loading queue...</div>
        ) : reviewClaims.length === 0 ? (
          <div className="p-6 text-slate-500 font-mono text-sm">No claims waiting for review.</div>
        ) : (
          <div className="divide-y divide-slate-700/40">
            {reviewClaims.map((claim) => (
              <div key={claim.id} className="p-4 flex flex-col lg:flex-row lg:items-center gap-3 lg:justify-between">
                <div>
                  <p className="font-mono text-sm text-slate-200">{claim.claimNumber}</p>
                  <p className="text-xs text-slate-400">{claim.user?.name || claim.userId} • {claim.vehicle?.vehicleNumber || claim.vehicleId}</p>
                  {(() => {
                    const rawAiEstimate =
                      claim.aiReport?.estimatedRepairCost ?? claim.aiEstimatedAmount ?? null;
                    const coverageLimit = claim.policy?.coverageAmount ?? null;
                    const cappedPayable =
                      rawAiEstimate !== null && coverageLimit !== null
                        ? Math.min(rawAiEstimate, coverageLimit)
                        : rawAiEstimate;
                    const exceedsCoverage =
                      rawAiEstimate !== null &&
                      coverageLimit !== null &&
                      rawAiEstimate > coverageLimit;

                    return (
                      <>
                        <p className="text-xs text-slate-500 mt-1">
                          AI: {claim.aiReport?.damageType || 'Pending'}{' '}
                          {rawAiEstimate !== null
                            ? `• ₹${Number(rawAiEstimate).toLocaleString()}`
                            : ''}
                        </p>
                        {exceedsCoverage && (
                          <p className="text-xs text-amber-300 mt-1">
                            Coverage cap applies: payable max ₹{Number(cappedPayable).toLocaleString()}
                          </p>
                        )}
                      </>
                    );
                  })()}
                  <p className="text-xs text-slate-500 mt-1">
                    Fraud: {claim.fraudAssessment ? `${claim.fraudAssessment.riskLevel} (${Math.round(claim.fraudAssessment.riskScore)})` : 'Not assessed'}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <StatusBadge status={claim.status} />
                  <button
                    className="btn-success"
                    disabled={workingId === claim.id}
                    onClick={() => decide(claim.id, 'APPROVED')}
                  >
                    Approve
                  </button>
                  <button
                    className="btn-danger"
                    disabled={workingId === claim.id}
                    onClick={() => decide(claim.id, 'REJECTED')}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="p-4 border-b border-slate-700/60 flex items-center justify-between">
          <h3 className="text-lg font-chivo font-bold uppercase tracking-wider">All Claims</h3>
          <span className="text-xs font-mono text-slate-500">{allClaims.length} total</span>
        </div>

        {loading ? (
          <div className="p-6 text-slate-500 font-mono text-sm">Loading claims...</div>
        ) : allClaims.length === 0 ? (
          <div className="p-6 text-slate-500 font-mono text-sm">No claims found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/60">
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Claim #</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Customer</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Final Amount</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Fraud</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Status</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Action</th>
                </tr>
              </thead>
              <tbody>
                {allClaims.map((claim) => (
                  <tr key={claim.id} className="border-b border-slate-700/30">
                    <td className="px-4 py-3 text-sm font-mono text-slate-200">{claim.claimNumber}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{claim.user?.name || claim.userId}</td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">
                      {claim.finalAmount !== undefined && claim.finalAmount !== null
                        ? `₹${Number(claim.finalAmount).toLocaleString()}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {claim.fraudAssessment ? (
                        <StatusBadge status={claim.fraudAssessment.riskLevel} />
                      ) : (
                        <span className="text-xs text-slate-500 font-mono">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={claim.status} /></td>
                    <td className="px-4 py-3">
                      {(() => {
                        const canSettle =
                          claim.status === 'REJECTED' ||
                          claim.status === 'BANK_DETAILS_SUBMITTED' ||
                          (claim.status === 'APPROVED' && !!claim.bankDetailsSubmittedAt);

                        if (canSettle) {
                          return (
                            <button
                              className="btn-secondary"
                              disabled={workingId === claim.id}
                              onClick={() => settle(claim.id)}
                            >
                              Mark Completed
                            </button>
                          );
                        }

                        if (['APPROVED', 'BANK_DETAILS_PENDING'].includes(claim.status)) {
                          return (
                            <span className="text-xs text-amber-300 font-mono">
                              Waiting bank details
                            </span>
                          );
                        }

                        return <span className="text-xs text-slate-500 font-mono">—</span>;
                      })()}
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
