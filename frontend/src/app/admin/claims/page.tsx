/* eslint-disable @next/next/no-img-element */
'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, Claim, ClaimFile, getAssetUrl } from '@/lib/api';
import { EmptyState } from '@/components/EmptyState';
import Modal from '@/components/Modal';
import { PageIntro } from '@/components/PageIntro';
import { PanelHeader } from '@/components/PanelHeader';
import { StatusBadge } from '@/components/StatusBadge';

const CLAIM_STATUS_AUTO_REFRESH_MS = 5000;
const ADMIN_AUTO_REFRESH_STATUSES: Claim['status'][] = [
  'CREATED',
  'AI_PROCESSING',
  'AI_COMPLETED',
  'STAFF_REVIEW',
  'APPROVED',
  'BANK_DETAILS_PENDING',
  'BANK_DETAILS_SUBMITTED',
];

function formatCurrency(value?: number | null): string {
  if (value === undefined || value === null) return '—';
  return `₹${Number(value).toLocaleString()}`;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleString();
}

function getClaimFinancials(claim: Claim) {
  const rawAiEstimate = claim.aiReport?.estimatedRepairCost ?? claim.aiEstimatedAmount ?? null;
  const coverageLimit = claim.policy?.coverageAmount ?? null;
  const cappedPayableEstimate =
    rawAiEstimate !== null && coverageLimit !== null
      ? Math.min(rawAiEstimate, coverageLimit)
      : rawAiEstimate;
  const exceedsCoverage =
    rawAiEstimate !== null && coverageLimit !== null && rawAiEstimate > coverageLimit;

  return {
    rawAiEstimate,
    coverageLimit,
    cappedPayableEstimate,
    exceedsCoverage,
  };
}

function canSettleClaim(claim: Claim): boolean {
  return (
    claim.status === 'REJECTED' ||
    claim.status === 'BANK_DETAILS_SUBMITTED' ||
    (claim.status === 'APPROVED' && !!claim.bankDetailsSubmittedAt)
  );
}

function formatFileSize(sizeBytes: number): string {
  if (sizeBytes < 1024) {
    return `${sizeBytes} B`;
  }

  if (sizeBytes < 1024 * 1024) {
    return `${(sizeBytes / 1024).toFixed(1)} KB`;
  }

  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getImageEvidenceFiles(claim: Claim): ClaimFile[] {
  return (claim.files ?? []).filter(
    (file) => file.fileType === 'IMAGE' && Boolean(file.publicUrl),
  );
}

type DecisionModalState = {
  claimId: number;
  decision: 'APPROVED' | 'REJECTED';
  note: string;
};

type EvidenceModalState = {
  claimId: number;
  fileId: number | null;
};

type SettlementModalState = {
  claimId: number;
};

export default function AdminClaimsPage() {
  const [reviewClaims, setReviewClaims] = useState<Claim[]>([]);
  const [allClaims, setAllClaims] = useState<Claim[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [workingId, setWorkingId] = useState<number | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [decisionModal, setDecisionModal] = useState<DecisionModalState | null>(null);
  const [decisionError, setDecisionError] = useState('');
  const [evidenceModal, setEvidenceModal] = useState<EvidenceModalState | null>(null);
  const [settlementModal, setSettlementModal] = useState<SettlementModalState | null>(
    null,
  );
  const [settlementError, setSettlementError] = useState('');
  const backgroundRefreshInFlight = useRef(false);

  const loadClaims = useCallback(async (options?: { background?: boolean }) => {
    const background = options?.background ?? false;
    if (background && backgroundRefreshInFlight.current) {
      return;
    }

    try {
      if (background) {
        backgroundRefreshInFlight.current = true;
        setIsRefreshing(true);
      } else {
        setLoading(true);
      }

      const [reviewQueue, claims] = await Promise.all([
        api.getReviewQueue(),
        api.getAdminClaims(),
      ]);
      setReviewClaims(reviewQueue);
      setAllClaims(claims);
      setLastSyncedAt(new Date().toISOString());
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : 'Failed to load claims';
      setError(text);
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
    void loadClaims();
  }, [loadClaims]);

  const claimMetrics = useMemo(() => {
    const highRiskPending = reviewClaims.filter(
      (claim) => claim.fraudAssessment?.riskLevel === 'HIGH',
    ).length;
    const readyToClose = allClaims.filter(canSettleClaim).length;
    const closedClaims = allClaims.filter((claim) => claim.status === 'COMPLETED').length;
    const queueReserve = reviewClaims.reduce((total, claim) => {
      const { cappedPayableEstimate } = getClaimFinancials(claim);
      return total + Number(cappedPayableEstimate ?? 0);
    }, 0);

    return {
      highRiskPending,
      readyToClose,
      closedClaims,
      queueReserve,
    };
  }, [allClaims, reviewClaims]);

  const shouldAutoRefresh = useMemo(
    () =>
      reviewClaims.length > 0 ||
      allClaims.some((claim) => ADMIN_AUTO_REFRESH_STATUSES.includes(claim.status)),
    [allClaims, reviewClaims],
  );

  const decisionClaim = useMemo(() => {
    if (!decisionModal) {
      return null;
    }

    return (
      reviewClaims.find((claim) => claim.id === decisionModal.claimId) ??
      allClaims.find((claim) => claim.id === decisionModal.claimId) ??
      null
    );
  }, [allClaims, decisionModal, reviewClaims]);

  const decisionClaimFinancials = useMemo(
    () => (decisionClaim ? getClaimFinancials(decisionClaim) : null),
    [decisionClaim],
  );

  const isHighRiskApproval = useMemo(
    () =>
      decisionModal?.decision === 'APPROVED' &&
      decisionClaim?.fraudAssessment?.riskLevel === 'HIGH',
    [decisionClaim, decisionModal],
  );

  const settlementClaim = useMemo(() => {
    if (!settlementModal) {
      return null;
    }

    return allClaims.find((claim) => claim.id === settlementModal.claimId) ?? null;
  }, [allClaims, settlementModal]);

  const settlementClaimFinancials = useMemo(
    () => (settlementClaim ? getClaimFinancials(settlementClaim) : null),
    [settlementClaim],
  );

  const evidenceClaim = useMemo(() => {
    if (!evidenceModal) {
      return null;
    }

    return (
      reviewClaims.find((claim) => claim.id === evidenceModal.claimId) ??
      allClaims.find((claim) => claim.id === evidenceModal.claimId) ??
      null
    );
  }, [allClaims, evidenceModal, reviewClaims]);

  const evidenceFiles = useMemo(
    () => (evidenceClaim ? getImageEvidenceFiles(evidenceClaim) : []),
    [evidenceClaim],
  );

  const activeEvidenceFile = useMemo(() => {
    if (!evidenceModal || evidenceFiles.length === 0) {
      return null;
    }

    return (
      evidenceFiles.find((file) => file.id === evidenceModal.fileId) ?? evidenceFiles[0]
    );
  }, [evidenceFiles, evidenceModal]);

  const activeEvidenceUrl = activeEvidenceFile
    ? getAssetUrl(activeEvidenceFile.publicUrl)
    : null;

  const isRejectedSettlement = settlementClaim?.status === 'REJECTED';

  useEffect(() => {
    if (!shouldAutoRefresh) {
      return;
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') {
        return;
      }

      void loadClaims({ background: true });
    }, CLAIM_STATUS_AUTO_REFRESH_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [loadClaims, shouldAutoRefresh]);

  function openDecisionModal(claim: Claim, decision: 'APPROVED' | 'REJECTED') {
    setError('');
    setDecisionError('');
    setDecisionModal({
      claimId: claim.id,
      decision,
      note: '',
    });
  }

  function closeDecisionModal() {
    if (decisionModal && workingId === decisionModal.claimId) {
      return;
    }

    setDecisionError('');
    setDecisionModal(null);
  }

  function openSettlementModal(claim: Claim) {
    setError('');
    setSettlementError('');
    setSettlementModal({ claimId: claim.id });
  }

  function openEvidenceModal(claim: Claim, fileId?: number) {
    const imageFiles = getImageEvidenceFiles(claim);
    if (imageFiles.length === 0) {
      return;
    }

    setEvidenceModal({
      claimId: claim.id,
      fileId: fileId ?? imageFiles[0].id,
    });
  }

  function closeEvidenceModal() {
    setEvidenceModal(null);
  }

  function closeSettlementModal() {
    if (settlementModal && workingId === settlementModal.claimId) {
      return;
    }

    setSettlementError('');
    setSettlementModal(null);
  }

  async function submitDecision() {
    if (!decisionModal || !decisionClaim) {
      return;
    }

    const note = decisionModal.note.trim();
    if (isHighRiskApproval && !note) {
      setDecisionError('High-risk approvals require a reviewer note.');
      return;
    }

    setError('');
    setDecisionError('');
    setWorkingId(decisionClaim.id);
    try {
      await api.submitClaimDecision(
        decisionClaim.id,
        decisionModal.decision,
        note || undefined,
      );
      setDecisionModal(null);
      await loadClaims();
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : 'Decision failed';
      setDecisionError(text);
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
      setSettlementModal(null);
      await loadClaims();
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : 'Settlement failed';
      setSettlementError(text);
      setError(text);
    } finally {
      setWorkingId(null);
    }
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <PageIntro
        eyebrow="Review Queue"
        title="Claims Review"
        description="Approve, reject, and settle claims with AI estimates, fraud context, and payout readiness visible in one workspace."
        meta={
          <div className="space-y-1">
            <div>{reviewClaims.length} pending review</div>
            <div className="text-[10px] tracking-normal normal-case text-slate-500">
              {isRefreshing
                ? 'Syncing queue...'
                : shouldAutoRefresh
                  ? 'Auto-sync every 5s'
                  : 'Sync idle'}
              {lastSyncedAt ? ` • ${formatDate(lastSyncedAt)}` : ''}
            </div>
          </div>
        }
      />

      <div className="info-grid">
        <div className="info-tile">
          <p className="info-kicker">Pending Review</p>
          <p className="info-value">{reviewClaims.length}</p>
          <p className="info-caption">Claims currently waiting for staff decision.</p>
        </div>
        <div className="info-tile">
          <p className="info-kicker">High Risk Queue</p>
          <p className="info-value">{claimMetrics.highRiskPending}</p>
          <p className="info-caption">Claims flagged high by the fraud engine.</p>
        </div>
        <div className="info-tile">
          <p className="info-kicker">Ready To Close</p>
          <p className="info-value">{claimMetrics.readyToClose}</p>
          <p className="info-caption">Rejected or bank-ready claims that can be completed.</p>
        </div>
        <div className="info-tile">
          <p className="info-kicker">Queue Reserve</p>
          <p className="info-value">{formatCurrency(claimMetrics.queueReserve)}</p>
          <p className="info-caption">Capped estimated payout exposure in the current queue.</p>
        </div>
      </div>

      {error && <div className="feedback-error">{error}</div>}

      <div className="card p-0 overflow-hidden">
        <PanelHeader
          title="Pending Review Queue"
          description="Claims ready for staff decision after AI and fraud processing."
          meta={`${reviewClaims.length} pending / ${claimMetrics.highRiskPending} high risk`}
        />

        {loading ? (
          <EmptyState title="Loading Queue" description="Fetching reviewable claims from the workflow engine." />
        ) : reviewClaims.length === 0 ? (
          <EmptyState title="Queue Clear" description="There are no claims waiting for review right now." />
        ) : (
          <div className="space-y-4 p-4">
            {reviewClaims.map((claim) => {
              const {
                rawAiEstimate,
                coverageLimit,
                cappedPayableEstimate,
                exceedsCoverage,
              } = getClaimFinancials(claim);
              const riskLevel = claim.fraudAssessment?.riskLevel ?? null;
              const riskScore = claim.fraudAssessment
                ? Math.round(claim.fraudAssessment.riskScore)
                : null;
              const imageFiles = getImageEvidenceFiles(claim);
              const otherEvidenceCount = Math.max(
                (claim.files?.length ?? 0) - imageFiles.length,
                0,
              );

              return (
                <div key={claim.id} className="card p-0 overflow-hidden">
                  <div className="border-b border-slate-700/60 px-4 py-4">
                    <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-3">
                          <p className="text-sm font-mono text-slate-100">{claim.claimNumber}</p>
                          <StatusBadge status={claim.status} />
                          {riskLevel ? <StatusBadge status={riskLevel} /> : null}
                        </div>
                        <p className="text-xs font-mono text-slate-500">
                          {claim.user?.name || claim.userId} •{' '}
                          {claim.vehicle?.vehicleNumber || claim.vehicleId} • Filed{' '}
                          {formatDate(claim.createdAt)}
                        </p>
                        <p className="text-sm leading-6 text-slate-300">{claim.description}</p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          className="btn-success"
                          disabled={workingId === claim.id}
                          onClick={() => openDecisionModal(claim, 'APPROVED')}
                        >
                          Approve
                        </button>
                        <button
                          className="btn-danger"
                          disabled={workingId === claim.id}
                          onClick={() => openDecisionModal(claim, 'REJECTED')}
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-4 p-4 xl:grid-cols-[minmax(0,1.1fr),minmax(0,0.9fr)]">
                    <div className="space-y-4">
                      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                        <div className="info-tile">
                          <p className="info-kicker">AI Estimate</p>
                          <p className="info-value">{formatCurrency(rawAiEstimate)}</p>
                          <p className="info-caption">Latest repair-cost estimate.</p>
                        </div>
                        <div className="info-tile">
                          <p className="info-kicker">Coverage Cap</p>
                          <p className="info-value">{formatCurrency(coverageLimit)}</p>
                          <p className="info-caption">
                            Policy {claim.policy?.policyNumber || `#${claim.policyId}`}
                          </p>
                        </div>
                        <div className="info-tile">
                          <p className="info-kicker">Payable Max</p>
                          <p className="info-value">{formatCurrency(cappedPayableEstimate)}</p>
                          <p className="info-caption">Capped to policy coverage when needed.</p>
                        </div>
                        <div className="info-tile">
                          <p className="info-kicker">Evidence Pack</p>
                          <p className="info-value">{claim.files?.length ?? 0}</p>
                          <p className="info-caption">
                            {imageFiles.length > 0
                              ? `${imageFiles.length} image${
                                  imageFiles.length === 1 ? '' : 's'
                                } ready for review${otherEvidenceCount > 0 ? ` + ${otherEvidenceCount} other` : ''}.`
                              : 'No image uploads available for preview.'}
                          </p>
                        </div>
                      </div>

                      <div className="surface-panel">
                        <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                          Incident Summary
                        </p>
                        <div className="mt-3 space-y-2 text-xs font-mono text-slate-400">
                          <p>
                            Accident time:{' '}
                            <span className="text-slate-200">{formatDate(claim.accidentAt)}</span>
                          </p>
                          <p>
                            Location:{' '}
                            <span className="text-slate-200">{claim.accidentLocation}</span>
                          </p>
                          <p>
                            Final amount:{' '}
                            <span className="text-slate-200">
                              {formatCurrency(claim.finalAmount)}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="surface-panel">
                        <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                          AI And Risk Context
                        </p>
                        <div className="mt-3 space-y-2 text-xs font-mono text-slate-400">
                          <p>
                            Damage type:{' '}
                            <span className="text-slate-200">
                              {claim.aiReport?.damageType || 'Pending'}
                            </span>
                          </p>
                          <p>
                            Severity:{' '}
                            {claim.aiReport ? (
                              <StatusBadge status={claim.aiReport.severity} className="ml-2" />
                            ) : (
                              <span className="text-slate-500">Not available</span>
                            )}
                          </p>
                          <p>
                            Fraud:{' '}
                            <span className="text-slate-200">
                              {riskLevel
                                ? `${riskLevel}${riskScore !== null ? ` (${riskScore})` : ''}`
                                : 'Not assessed'}
                            </span>
                          </p>
                          <p>
                            Summary:{' '}
                            <span className="text-slate-200">
                              {claim.fraudAssessment?.summary || 'No fraud summary generated.'}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="surface-panel">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div>
                            <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                              Evidence Preview
                            </p>
                            <p className="mt-2 text-xs font-mono text-slate-500">
                              {imageFiles.length > 0
                                ? 'Open the uploaded damage photos before making a decision.'
                                : 'No image evidence uploaded on this claim yet.'}
                            </p>
                          </div>
                          {imageFiles.length > 0 ? (
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => openEvidenceModal(claim)}
                            >
                              Open Gallery
                            </button>
                          ) : null}
                        </div>

                        {imageFiles.length > 0 ? (
                          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                            {imageFiles.slice(0, 3).map((file) => {
                              const previewUrl = getAssetUrl(file.publicUrl);
                              if (!previewUrl) {
                                return null;
                              }

                              return (
                                <button
                                  key={file.id}
                                  type="button"
                                  className="overflow-hidden border border-slate-700/60 bg-slate-950/70 text-left transition hover:border-cyan-400/50"
                                  onClick={() => openEvidenceModal(claim, file.id)}
                                >
                                  <img
                                    src={previewUrl}
                                    alt={file.originalName}
                                    className="h-32 w-full object-cover"
                                    loading="lazy"
                                  />
                                  <div className="border-t border-slate-700/60 px-3 py-2">
                                    <p className="truncate text-xs font-mono text-slate-200">
                                      {file.originalName}
                                    </p>
                                    <p className="mt-1 text-[11px] font-mono text-slate-500">
                                      {formatFileSize(file.sizeBytes)}
                                    </p>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="mt-4 border border-dashed border-slate-700/60 bg-slate-950/35 px-4 py-6 text-xs font-mono text-slate-500">
                            Staff can still review AI and fraud results, but there are no image
                            previews on this claim.
                          </div>
                        )}

                        {otherEvidenceCount > 0 ? (
                          <p className="mt-3 text-xs font-mono text-slate-500">
                            {otherEvidenceCount} non-image evidence file
                            {otherEvidenceCount === 1 ? '' : 's'} also attached.
                          </p>
                        ) : null}
                      </div>

                      {exceedsCoverage && (
                        <div className="border border-amber-700/50 bg-amber-950/20 px-4 py-3 text-xs font-mono text-amber-200">
                          Coverage cap applies. AI estimate exceeds policy coverage, so payable max
                          is {formatCurrency(cappedPayableEstimate)}.
                        </div>
                      )}

                      {riskLevel === 'HIGH' && (
                        <div className="border border-red-800/60 bg-red-950/20 px-4 py-3 text-xs font-mono text-red-200">
                          High-risk claims should carry an approval note before they move forward.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="card p-0 overflow-hidden">
        <PanelHeader
          title="All Claims"
          description="Full claim ledger including completed and bank-detail pending cases."
          meta={`${allClaims.length} total / ${claimMetrics.closedClaims} closed`}
        />

        {loading ? (
          <EmptyState title="Loading Claims" description="Pulling claim history for the operations ledger." />
        ) : allClaims.length === 0 ? (
          <EmptyState title="No Claims Found" description="Claims will appear here as soon as policyholders submit them." />
        ) : (
          <div className="space-y-4">
            <div className="notice-strip mx-4 mt-4">
              Use this ledger to complete rejected cases immediately and close approved claims once
              bank details are on file.
            </div>

            <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/60">
                  <th className="px-4 py-3 text-left text-xs font-mono uppercase text-slate-500">
                    Claim
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-mono uppercase text-slate-500">
                    Customer / Vehicle
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-mono uppercase text-slate-500">
                    Estimate / Final
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-mono uppercase text-slate-500">
                    Fraud
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-mono uppercase text-slate-500">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-mono uppercase text-slate-500">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {allClaims.map((claim) => {
                  const { rawAiEstimate } = getClaimFinancials(claim);
                  const imageFiles = getImageEvidenceFiles(claim);

                  return (
                    <tr key={claim.id} className="border-b border-slate-700/30">
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <p className="text-sm font-mono text-slate-200">{claim.claimNumber}</p>
                          <p className="text-[11px] font-mono text-slate-500">
                            Filed {formatDate(claim.createdAt)}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <p className="text-sm text-slate-300">
                            {claim.user?.name || claim.userId}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500">
                            {claim.vehicle?.vehicleNumber || claim.vehicleId}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-1 text-sm font-mono">
                          <p className="text-slate-300">
                            AI {formatCurrency(rawAiEstimate)}
                          </p>
                          <p className="text-slate-500">
                            Final {formatCurrency(claim.finalAmount)}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {claim.fraudAssessment ? (
                          <div className="space-y-1">
                            <StatusBadge status={claim.fraudAssessment.riskLevel} />
                            <p className="text-[11px] font-mono text-slate-500">
                              Score {Math.round(claim.fraudAssessment.riskScore)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs font-mono text-slate-500">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={claim.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {imageFiles.length > 0 ? (
                            <button
                              type="button"
                              className="btn-secondary"
                              onClick={() => openEvidenceModal(claim)}
                            >
                              View Images
                            </button>
                          ) : null}

                          {canSettleClaim(claim) ? (
                            <button
                              className="btn-secondary"
                              disabled={workingId === claim.id}
                              onClick={() => openSettlementModal(claim)}
                            >
                              Mark Completed
                            </button>
                          ) : ['APPROVED', 'BANK_DETAILS_PENDING'].includes(claim.status) ? (
                            <span className="text-xs font-mono text-amber-300">
                              Waiting bank details
                            </span>
                          ) : imageFiles.length === 0 ? (
                            <span className="text-xs font-mono text-slate-500">—</span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </div>
        )}
      </div>

      <Modal
        isOpen={!!evidenceModal && !!evidenceClaim}
        onClose={closeEvidenceModal}
        title={evidenceClaim ? `Claim Evidence · ${evidenceClaim.claimNumber}` : 'Claim Evidence'}
        size="xl"
      >
        {evidenceClaim && (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div className="info-tile">
                <p className="info-kicker">Claim</p>
                <p className="mt-2 text-sm font-mono text-slate-100">
                  {evidenceClaim.claimNumber}
                </p>
                <p className="info-caption">
                  {evidenceClaim.user?.name || evidenceClaim.userId}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Vehicle</p>
                <p className="mt-2 text-sm font-mono text-slate-100">
                  {evidenceClaim.vehicle?.vehicleNumber || evidenceClaim.vehicleId}
                </p>
                <p className="info-caption">
                  Filed {formatDate(evidenceClaim.createdAt)}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Status</p>
                <div className="mt-2">
                  <StatusBadge status={evidenceClaim.status} />
                </div>
                <p className="info-caption">Latest workflow state.</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Image Evidence</p>
                <p className="info-value">{evidenceFiles.length}</p>
                <p className="info-caption">Uploaded photos available for staff review.</p>
              </div>
            </div>

            {activeEvidenceFile && activeEvidenceUrl ? (
              <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr),320px]">
                <div className="space-y-4">
                  <div className="surface-panel">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                          Active Image
                        </p>
                        <p className="mt-2 text-sm text-slate-200">
                          {activeEvidenceFile.originalName}
                        </p>
                      </div>
                      <a
                        href={activeEvidenceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-secondary inline-flex items-center justify-center"
                      >
                        Open Original
                      </a>
                    </div>
                  </div>

                  <div className="overflow-hidden border border-slate-700/60 bg-slate-950/85">
                    <img
                      src={activeEvidenceUrl}
                      alt={activeEvidenceFile.originalName}
                      className="max-h-[560px] w-full object-contain"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="surface-panel space-y-2">
                    <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                      File Details
                    </p>
                    <p className="text-sm text-slate-200">{activeEvidenceFile.originalName}</p>
                    <p className="text-xs font-mono text-slate-500">
                      {formatFileSize(activeEvidenceFile.sizeBytes)} •{' '}
                      {activeEvidenceFile.mimeType}
                    </p>
                    <p className="text-xs font-mono text-slate-500">
                      Uploaded {formatDate(activeEvidenceFile.createdAt)}
                    </p>
                  </div>

                  <div className="surface-panel">
                    <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                      All Uploaded Images
                    </p>
                    <div className="mt-4 space-y-3">
                      {evidenceFiles.map((file) => {
                        const previewUrl = getAssetUrl(file.publicUrl);
                        if (!previewUrl) {
                          return null;
                        }

                        const isActive = file.id === activeEvidenceFile.id;

                        return (
                          <button
                            key={file.id}
                            type="button"
                            className={`flex w-full items-center gap-3 border px-3 py-3 text-left transition ${
                              isActive
                                ? 'border-cyan-400/60 bg-cyan-950/20'
                                : 'border-slate-700/60 bg-slate-950/45 hover:border-slate-500'
                            }`}
                            onClick={() =>
                              setEvidenceModal((current) =>
                                current
                                  ? {
                                      ...current,
                                      fileId: file.id,
                                    }
                                  : current,
                              )
                            }
                          >
                            <img
                              src={previewUrl}
                              alt={file.originalName}
                              className="h-16 w-20 shrink-0 object-cover"
                              loading="lazy"
                            />
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-mono text-slate-200">
                                {file.originalName}
                              </span>
                              <span className="mt-1 block text-[11px] font-mono text-slate-500">
                                {formatFileSize(file.sizeBytes)}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-state-title">No Image Evidence</div>
                <div className="empty-state-description">
                  This claim does not currently have any uploaded image files available for
                  preview.
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Modal
        isOpen={!!decisionModal && !!decisionClaim}
        onClose={closeDecisionModal}
        title={decisionModal?.decision === 'APPROVED' ? 'Approve Claim' : 'Reject Claim'}
        size="lg"
      >
        {decisionModal && decisionClaim && (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div className="info-tile">
                <p className="info-kicker">Claim</p>
                <p className="mt-2 text-sm font-mono text-slate-100">
                  {decisionClaim.claimNumber}
                </p>
                <p className="info-caption">
                  {decisionClaim.user?.name || decisionClaim.userId}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Risk</p>
                <div className="mt-2">
                  {decisionClaim.fraudAssessment ? (
                    <StatusBadge status={decisionClaim.fraudAssessment.riskLevel} />
                  ) : (
                    <span className="text-sm font-mono text-slate-400">Not assessed</span>
                  )}
                </div>
                <p className="info-caption">
                  {decisionClaim.fraudAssessment
                    ? `Score ${Math.round(decisionClaim.fraudAssessment.riskScore)}`
                    : 'No fraud score available'}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">AI Estimate</p>
                <p className="info-value">
                  {formatCurrency(decisionClaimFinancials?.rawAiEstimate)}
                </p>
                <p className="info-caption">Latest AI repair-cost estimate.</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">
                  {decisionModal.decision === 'APPROVED'
                    ? 'Expected Payable'
                    : 'Final Amount'}
                </p>
                <p className="info-value">
                  {decisionModal.decision === 'APPROVED'
                    ? formatCurrency(decisionClaimFinancials?.cappedPayableEstimate)
                    : '₹0'}
                </p>
                <p className="info-caption">
                  {decisionModal.decision === 'APPROVED'
                    ? 'Approval moves the claim to bank-details pending.'
                    : 'Rejection closes payout on this claim.'}
                </p>
              </div>
            </div>

            <div className="surface-panel space-y-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                  Decision Context
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  {decisionClaim.description}
                </p>
              </div>

              {decisionModal.decision === 'APPROVED' ? (
                <div className="notice-strip">
                  {isHighRiskApproval ? (
                    <strong>Reviewer note is required.</strong>
                  ) : (
                    <strong>Reviewer note is optional.</strong>
                  )}{' '}
                  Approved claims notify the customer and wait for bank details before settlement.
                </div>
              ) : (
                <div className="notice-strip">
                  <strong>Rejection note is optional.</strong> If provided, it will be stored on
                  the claim as the reviewer explanation.
                </div>
              )}
            </div>

            {decisionError && <div className="feedback-error">{decisionError}</div>}

            <div>
              <label className="field-label">
                {decisionModal.decision === 'APPROVED'
                  ? isHighRiskApproval
                    ? 'Reviewer Note (Required)'
                    : 'Reviewer Note (Optional)'
                  : 'Rejection Note (Optional)'}
              </label>
              <textarea
                className="input-modern min-h-[160px]"
                value={decisionModal.note}
                onChange={(event) =>
                  setDecisionModal((current) =>
                    current
                      ? {
                          ...current,
                          note: event.target.value,
                        }
                      : current,
                  )
                }
                placeholder={
                  decisionModal.decision === 'APPROVED'
                    ? 'Document the approval rationale, especially for fraud-flagged claims.'
                    : 'Add a concise rejection reason for the customer record.'
                }
                maxLength={1000}
              />
              <p className="mt-2 text-xs font-mono text-slate-500">
                {decisionModal.note.length}/1000 characters
              </p>
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-700/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-mono text-slate-500">
                {decisionModal.decision === 'APPROVED'
                  ? 'Approval sends the customer to the payout-details step.'
                  : 'Rejection immediately ends the payout path for this claim.'}
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closeDecisionModal}
                  disabled={workingId === decisionClaim.id}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className={
                    decisionModal.decision === 'APPROVED' ? 'btn-success' : 'btn-danger'
                  }
                  onClick={submitDecision}
                  disabled={workingId === decisionClaim.id}
                >
                  {workingId === decisionClaim.id
                    ? decisionModal.decision === 'APPROVED'
                      ? 'Approving...'
                      : 'Rejecting...'
                    : decisionModal.decision === 'APPROVED'
                      ? 'Confirm Approval'
                      : 'Confirm Rejection'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        isOpen={!!settlementModal && !!settlementClaim}
        onClose={closeSettlementModal}
        title="Complete Claim"
        size="lg"
      >
        {settlementModal && settlementClaim && (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div className="info-tile">
                <p className="info-kicker">Claim</p>
                <p className="mt-2 text-sm font-mono text-slate-100">
                  {settlementClaim.claimNumber}
                </p>
                <p className="info-caption">
                  {settlementClaim.user?.name || settlementClaim.userId}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Vehicle</p>
                <p className="mt-2 text-sm font-mono text-slate-100">
                  {settlementClaim.vehicle?.vehicleNumber || settlementClaim.vehicleId}
                </p>
                <p className="info-caption">
                  {settlementClaim.vehicle
                    ? `${settlementClaim.vehicle.manufacturer} ${settlementClaim.vehicle.model}`
                    : 'Vehicle linked to claim'}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Settlement Route</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {isRejectedSettlement ? 'Rejected Claim Closure' : 'Payout Completion'}
                </p>
                <p className="info-caption">
                  {isRejectedSettlement
                    ? 'No funds will be released.'
                    : 'Bank details are available for payout completion.'}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Final Amount</p>
                <p className="info-value">{formatCurrency(settlementClaim.finalAmount)}</p>
                <p className="info-caption">
                  {isRejectedSettlement
                    ? 'Rejections complete with zero settlement.'
                    : `AI cap ${formatCurrency(
                        settlementClaimFinancials?.cappedPayableEstimate,
                      )}`}
                </p>
              </div>
            </div>

            <div className="surface-panel space-y-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                  Completion Context
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  {isRejectedSettlement
                    ? 'This claim was rejected and is ready to be archived as completed. Confirming will close the case and send the final completion notification.'
                    : 'This claim has payout details on file. Confirming will close the case and mark the settlement workflow complete.'}
                </p>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="info-tile">
                  <p className="info-kicker">Current Status</p>
                  <div className="mt-2">
                    <StatusBadge status={settlementClaim.status} />
                  </div>
                  <p className="info-caption">
                    Updated {formatDate(settlementClaim.updatedAt)}
                  </p>
                </div>
                <div className="info-tile">
                  <p className="info-kicker">Decision Note</p>
                  <p className="mt-2 text-sm text-slate-100">
                    {settlementClaim.staffDecisionNote || 'No reviewer note recorded.'}
                  </p>
                  <p className="info-caption">
                    Stored as part of the claim decision trail.
                  </p>
                </div>
              </div>
            </div>

            {!isRejectedSettlement && (
              <div className="surface-panel">
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                  Bank Details On File
                </p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div className="info-tile">
                    <p className="info-kicker">Account Holder</p>
                    <p className="mt-2 text-sm font-semibold text-slate-100">
                      {settlementClaim.bankAccountHolder || 'Submitted'}
                    </p>
                    <p className="info-caption">{settlementClaim.bankName || 'Bank available'}</p>
                  </div>
                  <div className="info-tile">
                    <p className="info-kicker">Account Reference</p>
                    <p className="mt-2 text-sm font-mono text-slate-100">
                      {settlementClaim.bankAccountNumberMasked || 'Submitted'}
                    </p>
                    <p className="info-caption">
                      {settlementClaim.bankIfscCode || 'IFSC available'}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs font-mono text-slate-500">
                  Submitted{' '}
                  {settlementClaim.bankDetailsSubmittedAt
                    ? formatDate(settlementClaim.bankDetailsSubmittedAt)
                    : 'before completion'}
                </p>
              </div>
            )}

            {settlementError && <div className="feedback-error">{settlementError}</div>}

            <div className="notice-strip">
              <strong>Completion is final for this workflow step.</strong> The claim will move to
              `COMPLETED` and the customer will receive a completion notification.
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-700/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-mono text-slate-500">
                {isRejectedSettlement
                  ? 'Use this only when the rejection workflow is fully closed.'
                  : 'Use this only after payout processing is considered finished in operations.'}
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closeSettlementModal}
                  disabled={workingId === settlementClaim.id}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => settle(settlementClaim.id)}
                  disabled={workingId === settlementClaim.id}
                >
                  {workingId === settlementClaim.id
                    ? 'Completing...'
                    : 'Confirm Completion'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
