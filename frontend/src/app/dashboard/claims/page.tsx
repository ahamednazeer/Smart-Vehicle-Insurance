'use client';

import React, { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { api, Claim, Policy, Vehicle } from '@/lib/api';
import { StatusBadge } from '@/components/StatusBadge';

type FlowStage = {
  stepIndex: number;
  title: string;
  message: string;
  toneClass: string;
};

type BankDetailsFormState = {
  accountHolderName: string;
  bankName: string;
  ifscCode: string;
  accountNumber: string;
};

const FLOW_STEPS = [
  { title: 'Submitted', hint: 'Claim created' },
  { title: 'AI Analysis', hint: 'Damage assessment' },
  { title: 'Staff Review', hint: 'Human verification' },
  { title: 'Decision', hint: 'Approve or reject' },
  { title: 'Bank Details', hint: 'Approved claims only' },
  { title: 'Closed', hint: 'Settlement complete' },
];

function getFlowStage(claim: Claim): FlowStage {
  const evidenceCount = claim.files?.length ?? 0;

  switch (claim.status) {
    case 'CREATED':
      return {
        stepIndex: 0,
        title: 'Submitted',
        message:
          evidenceCount === 0
            ? 'Upload photos/videos to start AI analysis.'
            : 'Evidence uploaded. AI analysis will start shortly.',
        toneClass: 'text-slate-300',
      };
    case 'AI_PROCESSING':
      return {
        stepIndex: 1,
        title: 'AI Analysis in Progress',
        message: 'AI is detecting damage type, severity, and estimated repair cost.',
        toneClass: 'text-blue-300',
      };
    case 'AI_FAILED':
      return {
        stepIndex: 1,
        title: 'AI Analysis Failed',
        message: 'AI analysis failed. The system/staff can retry the analysis.',
        toneClass: 'text-red-300',
      };
    case 'AI_COMPLETED':
    case 'STAFF_REVIEW':
      return {
        stepIndex: 2,
        title: 'Under Staff Review',
        message: 'AI report is ready. Insurance staff is verifying the claim.',
        toneClass: 'text-amber-300',
      };
    case 'APPROVED':
    case 'BANK_DETAILS_PENDING':
      return {
        stepIndex: 4,
        title: 'Bank Details Required',
        message: 'Claim approved. Submit bank details to continue settlement.',
        toneClass: 'text-yellow-300',
      };
    case 'BANK_DETAILS_SUBMITTED':
      return {
        stepIndex: 4,
        title: 'Bank Details Submitted',
        message: 'Payout details received. Staff will complete settlement shortly.',
        toneClass: 'text-cyan-300',
      };
    case 'REJECTED':
      return {
        stepIndex: 3,
        title: 'Rejected',
        message: 'Claim was rejected after staff review. Bank details are not required.',
        toneClass: 'text-red-300',
      };
    case 'COMPLETED':
      return {
        stepIndex: 5,
        title: 'Closed',
        message:
          Number(claim.finalAmount ?? 0) > 0
            ? 'Claim flow completed and settlement finalized.'
            : 'Claim flow is completed.',
        toneClass: 'text-green-300',
      };
    default:
      return {
        stepIndex: 0,
        title: 'Submitted',
        message: 'Claim is in initial processing state.',
        toneClass: 'text-slate-300',
      };
  }
}

function formatCurrency(value?: number | null): string {
  if (value === undefined || value === null) return '—';
  return `₹${Number(value).toLocaleString()}`;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleString();
}

function buildInitialBankForm(claim: Claim): BankDetailsFormState {
  return {
    accountHolderName: claim.bankAccountHolder ?? '',
    bankName: claim.bankName ?? '',
    ifscCode: claim.bankIfscCode ?? '',
    accountNumber: '',
  };
}

export default function ClaimsPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(null);
  const [selectedPolicyId, setSelectedPolicyId] = useState<number | null>(null);
  const [accidentAt, setAccidentAt] = useState(
    new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16),
  );
  const [accidentLocation, setAccidentLocation] = useState('');
  const [description, setDescription] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [bankDetailsForms, setBankDetailsForms] = useState<
    Record<number, BankDetailsFormState>
  >({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rerunAiClaimId, setRerunAiClaimId] = useState<number | null>(null);
  const [submittingBankClaimId, setSubmittingBankClaimId] = useState<number | null>(
    null,
  );
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [vehicleList, policyList, claimList] = await Promise.all([
        api.getVehicles(),
        api.getPolicies(),
        api.getClaims(),
      ]);

      setVehicles(vehicleList);
      setPolicies(policyList);
      setClaims(claimList);
      setBankDetailsForms((previous) => {
        const next: Record<number, BankDetailsFormState> = {};
        for (const claim of claimList) {
          const existing = previous[claim.id];
          if (existing) {
            next[claim.id] = {
              ...existing,
              accountHolderName: existing.accountHolderName || claim.bankAccountHolder || '',
              bankName: existing.bankName || claim.bankName || '',
              ifscCode: existing.ifscCode || claim.bankIfscCode || '',
            };
            continue;
          }
          next[claim.id] = buildInitialBankForm(claim);
        }
        return next;
      });

      if (vehicleList.length > 0) {
        setSelectedVehicleId((prev) => prev ?? vehicleList[0].id);
      } else {
        setSelectedVehicleId(null);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load claim data';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activePolicies = useMemo(
    () => policies.filter((policy) => policy.status === 'ACTIVE'),
    [policies],
  );

  const filteredPolicies = useMemo(() => {
    if (!selectedVehicleId) return activePolicies;
    return activePolicies.filter((policy) => policy.vehicleId === selectedVehicleId);
  }, [activePolicies, selectedVehicleId]);

  useEffect(() => {
    setSelectedPolicyId((prev) => {
      if (!filteredPolicies.length) {
        return null;
      }
      if (prev && filteredPolicies.some((policy) => policy.id === prev)) {
        return prev;
      }
      return filteredPolicies[0].id;
    });
  }, [filteredPolicies]);

  async function handleCreateClaim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedVehicleId || !selectedPolicyId) {
      setError('Select a vehicle and active policy before creating claim.');
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const created = await api.createClaim({
        vehicleId: selectedVehicleId,
        policyId: selectedPolicyId,
        accidentAt: new Date(accidentAt).toISOString(),
        accidentLocation,
        description,
      });

      if (selectedFiles.length > 0) {
        await api.uploadClaimFiles(created.id, selectedFiles, true);
      }

      setAccidentLocation('');
      setDescription('');
      setSelectedFiles([]);
      await loadData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to submit claim';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRerunAi(claimId: number) {
    setError('');
    setRerunAiClaimId(claimId);
    try {
      await api.runAiAnalysis(claimId);
      await loadData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to start AI analysis';
      setError(message);
    } finally {
      setRerunAiClaimId(null);
    }
  }

  function handleBankFieldChange(
    claimId: number,
    field: keyof BankDetailsFormState,
    value: string,
  ) {
    setBankDetailsForms((previous) => {
      const current = previous[claimId] ?? {
        accountHolderName: '',
        bankName: '',
        ifscCode: '',
        accountNumber: '',
      };
      return {
        ...previous,
        [claimId]: {
          ...current,
          [field]: value,
        },
      };
    });
  }

  async function handleSubmitBankDetails(claimId: number) {
    const form = bankDetailsForms[claimId] ?? {
      accountHolderName: '',
      bankName: '',
      ifscCode: '',
      accountNumber: '',
    };

    if (
      !form.accountHolderName.trim() ||
      !form.bankName.trim() ||
      !form.ifscCode.trim() ||
      !form.accountNumber.trim()
    ) {
      setError('Enter account holder, bank name, IFSC code, and account number.');
      return;
    }

    setError('');
    setSubmittingBankClaimId(claimId);

    try {
      await api.submitClaimBankDetails(claimId, {
        accountHolderName: form.accountHolderName.trim(),
        bankName: form.bankName.trim(),
        ifscCode: form.ifscCode.trim().toUpperCase(),
        accountNumber: form.accountNumber.trim(),
      });
      await loadData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to submit bank details';
      setError(message);
    } finally {
      setSubmittingBankClaimId(null);
    }
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-chivo font-bold uppercase tracking-wider">My Claims</h1>
        <p className="text-slate-400 text-sm font-mono mt-1">
          File accident claims and track every step clearly
        </p>
      </div>

      <div className="card p-6">
        <h2 className="text-lg font-chivo font-bold uppercase tracking-wider">Claim Journey</h2>
        <p className="text-sm text-slate-400 font-mono mt-1">
          Submitted → AI Analysis → Staff Review → Decision → Bank Details → Closed
        </p>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          {FLOW_STEPS.map((step, index) => (
            <div
              key={step.title}
              className="rounded-sm border border-slate-700/60 bg-slate-900/40 p-3"
            >
              <p className="text-[10px] text-slate-500 uppercase font-mono tracking-wider">
                Step {index + 1}
              </p>
              <p className="text-sm text-slate-200 font-semibold mt-1">{step.title}</p>
              <p className="text-xs text-slate-500 mt-1 font-mono">{step.hint}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="card p-6">
        <h2 className="text-lg font-chivo font-bold uppercase tracking-wider mb-4">Create Claim</h2>
        {error && <div className="mb-3 text-sm text-red-400">{error}</div>}

        <form className="space-y-4" onSubmit={handleCreateClaim}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Vehicle</label>
              <select
                className="input-modern"
                value={selectedVehicleId ?? ''}
                onChange={(event) => setSelectedVehicleId(Number(event.target.value))}
                required
              >
                {vehicles.length === 0 && <option value="">No vehicles</option>}
                {vehicles.map((vehicle) => (
                  <option key={vehicle.id} value={vehicle.id}>
                    {vehicle.vehicleNumber} - {vehicle.manufacturer} {vehicle.model}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Policy</label>
              <select
                className="input-modern"
                value={selectedPolicyId ?? ''}
                onChange={(event) => setSelectedPolicyId(Number(event.target.value))}
                required
              >
                {filteredPolicies.length === 0 && <option value="">No active policy</option>}
                {filteredPolicies.map((policy) => (
                  <option key={policy.id} value={policy.id}>
                    {policy.policyNumber}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Accident Time</label>
              <input
                type="datetime-local"
                className="input-modern"
                value={accidentAt}
                onChange={(event) => setAccidentAt(event.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Accident Location</label>
              <input
                className="input-modern"
                value={accidentLocation}
                onChange={(event) => setAccidentLocation(event.target.value)}
                placeholder="Street / City"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Description</label>
            <textarea
              className="input-modern min-h-[100px]"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Describe what happened and visible damage"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Evidence Files</label>
            <input
              type="file"
              multiple
              accept="image/*,video/*,application/pdf"
              className="input-modern"
              onChange={(event) => setSelectedFiles(Array.from(event.target.files || []))}
            />
            <p className="text-xs text-slate-500 mt-1 font-mono">
              {selectedFiles.length} file(s) selected
            </p>
          </div>

          <button className="btn-primary" type="submit" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Create Claim'}
          </button>
        </form>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="p-4 border-b border-slate-700/60 flex items-center justify-between">
          <h3 className="text-lg font-chivo font-bold uppercase tracking-wider">Claim History</h3>
          <span className="text-xs font-mono text-slate-500">{claims.length} total</span>
        </div>

        {loading ? (
          <div className="p-6 text-slate-500 font-mono text-sm">Loading claims...</div>
        ) : claims.length === 0 ? (
          <div className="p-6 text-slate-500 font-mono text-sm">No claims found.</div>
        ) : (
          <div className="p-4 space-y-4">
            {claims.map((claim) => {
              const stage = getFlowStage(claim);
              const rawAiEstimate =
                claim.aiReport?.estimatedRepairCost ?? claim.aiEstimatedAmount ?? null;
              const coverageLimit = claim.policy?.coverageAmount ?? null;
              const cappedPayableEstimate =
                rawAiEstimate !== null && coverageLimit !== null
                  ? Math.min(rawAiEstimate, coverageLimit)
                  : rawAiEstimate;
              const exceedsCoverage =
                rawAiEstimate !== null &&
                coverageLimit !== null &&
                rawAiEstimate > coverageLimit;
              const requiresBankDetails = ['APPROVED', 'BANK_DETAILS_PENDING'].includes(
                claim.status,
              );
              const hasBankDetails =
                claim.status === 'BANK_DETAILS_SUBMITTED' || !!claim.bankDetailsSubmittedAt;
              const bankForm = bankDetailsForms[claim.id] ?? buildInitialBankForm(claim);

              return (
                <div
                  key={claim.id}
                  className="rounded-sm border border-slate-700/60 bg-slate-900/40 p-4"
                >
                  {(() => {
                    const canRerunAi = ![
                      'APPROVED',
                      'BANK_DETAILS_PENDING',
                      'BANK_DETAILS_SUBMITTED',
                      'REJECTED',
                      'COMPLETED',
                    ].includes(claim.status);

                    return (
                      <div className="flex justify-end mb-2">
                        {canRerunAi && (
                          <button
                            type="button"
                            className="btn-secondary !py-1 !px-3 !text-[11px]"
                            onClick={() => handleRerunAi(claim.id)}
                            disabled={
                              rerunAiClaimId === claim.id || claim.status === 'AI_PROCESSING'
                            }
                          >
                            {rerunAiClaimId === claim.id
                              ? 'Starting...'
                              : claim.status === 'AI_PROCESSING'
                                ? 'AI Running'
                                : 'Run AI Again'}
                          </button>
                        )}
                      </div>
                    );
                  })()}

                  <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
                    <div>
                      <p className="font-mono text-sm text-slate-200">{claim.claimNumber}</p>
                      <p className="text-xs text-slate-400 mt-1">
                        Vehicle: {claim.vehicle?.vehicleNumber || `#${claim.vehicleId}`} • Filed:{' '}
                        {formatDate(claim.createdAt)}
                      </p>
                    </div>
                    <StatusBadge status={claim.status} />
                  </div>

                  <div className="mt-4">
                    <p className="text-[11px] text-slate-500 uppercase tracking-wider font-mono">
                      Current Step
                    </p>
                    <p className={`text-sm font-semibold mt-1 ${stage.toneClass}`}>{stage.title}</p>
                    <p className={`text-xs mt-1 font-mono ${stage.toneClass}`}>{stage.message}</p>
                  </div>

                  <div className="mt-4 overflow-x-auto">
                    <div className="relative min-w-[700px]">
                      <div className="absolute left-7 right-7 top-3 h-[2px] bg-slate-700" />
                      <div
                        className={`absolute left-7 top-3 h-[2px] transition-all duration-300 ${
                          claim.status === 'AI_FAILED' ? 'bg-red-500' : 'bg-green-500'
                        }`}
                        style={{
                          width: `calc((100% - 3.5rem) * ${
                            stage.stepIndex / (FLOW_STEPS.length - 1)
                          })`,
                        }}
                      />

                      <div className="relative grid grid-cols-6 gap-2">
                        {FLOW_STEPS.map((step, index) => {
                          const isDone = index < stage.stepIndex;
                          const isCurrent = index === stage.stepIndex;
                          const isFailedCurrent =
                            claim.status === 'AI_FAILED' && index === stage.stepIndex;

                          return (
                            <div
                              key={`${claim.id}-${step.title}`}
                              className="flex flex-col items-center gap-1"
                            >
                              <div
                                className={`h-7 w-7 rounded-full border flex items-center justify-center text-[11px] font-mono ${
                                  isFailedCurrent
                                    ? 'border-red-600 bg-red-950/70 text-red-300'
                                    : isCurrent
                                      ? 'border-blue-500 bg-blue-950/70 text-blue-200 shadow-[0_0_0_3px_rgba(30,64,175,0.25)]'
                                      : isDone
                                        ? 'border-green-600 bg-green-950/70 text-green-300'
                                        : 'border-slate-700 bg-slate-900 text-slate-500'
                                }`}
                              >
                                {isDone ? '✓' : index + 1}
                              </div>
                              <p
                                className={`text-[11px] font-mono ${
                                  isCurrent || isDone ? 'text-slate-200' : 'text-slate-500'
                                }`}
                              >
                                {step.title}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {(requiresBankDetails || hasBankDetails) && (
                    <div className="mt-4 rounded-sm border border-slate-700/60 bg-slate-950/40 p-3">
                      <p className="text-[11px] text-slate-500 uppercase font-mono tracking-wider">
                        Bank Details (Payout)
                      </p>

                      {requiresBankDetails ? (
                        <div className="mt-3 space-y-3">
                          <p className="text-xs font-mono text-yellow-300">
                            Submit account details to move claim to final settlement.
                          </p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <input
                              className="input-modern"
                              placeholder="Account Holder Name"
                              value={bankForm.accountHolderName}
                              onChange={(event) =>
                                handleBankFieldChange(
                                  claim.id,
                                  'accountHolderName',
                                  event.target.value,
                                )
                              }
                            />
                            <input
                              className="input-modern"
                              placeholder="Bank Name"
                              value={bankForm.bankName}
                              onChange={(event) =>
                                handleBankFieldChange(claim.id, 'bankName', event.target.value)
                              }
                            />
                            <input
                              className="input-modern"
                              placeholder="IFSC Code"
                              value={bankForm.ifscCode}
                              onChange={(event) =>
                                handleBankFieldChange(claim.id, 'ifscCode', event.target.value)
                              }
                            />
                            <input
                              className="input-modern"
                              placeholder="Account Number"
                              value={bankForm.accountNumber}
                              onChange={(event) =>
                                handleBankFieldChange(
                                  claim.id,
                                  'accountNumber',
                                  event.target.value,
                                )
                              }
                            />
                          </div>
                          <button
                            type="button"
                            className="btn-primary"
                            onClick={() => handleSubmitBankDetails(claim.id)}
                            disabled={submittingBankClaimId === claim.id}
                          >
                            {submittingBankClaimId === claim.id
                              ? 'Submitting...'
                              : 'Submit Bank Details'}
                          </button>
                        </div>
                      ) : (
                        <div className="mt-2 space-y-2 text-xs font-mono text-slate-400">
                          <p>
                            Account Holder:{' '}
                            <span className="text-slate-200">
                              {claim.bankAccountHolder || 'Submitted'}
                            </span>
                          </p>
                          <p>
                            Bank:{' '}
                            <span className="text-slate-200">{claim.bankName || 'Submitted'}</span>
                          </p>
                          <p>
                            IFSC:{' '}
                            <span className="text-slate-200">
                              {claim.bankIfscCode || 'Submitted'}
                            </span>
                          </p>
                          <p>
                            Account Number:{' '}
                            <span className="text-slate-200">
                              {claim.bankAccountNumberMasked || 'Submitted'}
                            </span>
                          </p>
                          {claim.bankDetailsSubmittedAt && (
                            <p>
                              Submitted At:{' '}
                              <span className="text-slate-200">
                                {formatDate(claim.bankDetailsSubmittedAt)}
                              </span>
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="rounded-sm border border-slate-700/60 bg-slate-950/40 p-3">
                      <p className="text-[11px] text-slate-500 uppercase font-mono tracking-wider">
                        AI Result
                      </p>
                      {claim.aiReport ? (
                        <div className="mt-2 space-y-1 text-sm">
                          <p className="text-slate-200">{claim.aiReport.damageType}</p>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-slate-500">Severity</span>
                            <StatusBadge status={claim.aiReport.severity} />
                          </div>
                          <p className="text-xs font-mono text-slate-400">
                            Damage estimate: {formatCurrency(claim.aiReport.estimatedRepairCost)}
                          </p>
                          <p className="text-xs font-mono text-slate-500">
                            Confidence: {Math.round(claim.aiReport.confidenceScore * 100)}%
                          </p>
                          <p className="text-[11px] font-mono text-slate-500">
                            Model: {claim.aiReport.modelUsed}
                          </p>
                          {exceedsCoverage && (
                            <p className="text-[11px] font-mono text-amber-300">
                              Above policy coverage. Max payable: {formatCurrency(coverageLimit)}
                            </p>
                          )}
                        </div>
                      ) : (
                        <p className="mt-2 text-xs font-mono text-slate-500">
                          {claim.status === 'AI_PROCESSING'
                            ? 'AI analysis running...'
                            : claim.status === 'AI_FAILED'
                              ? 'AI analysis failed. Retry can be triggered by staff.'
                              : 'AI result not available yet.'}
                        </p>
                      )}
                    </div>

                    <div className="rounded-sm border border-slate-700/60 bg-slate-950/40 p-3">
                      <p className="text-[11px] text-slate-500 uppercase font-mono tracking-wider">
                        Amount Summary
                      </p>
                      <div className="mt-2 space-y-2 text-sm font-mono">
                        <p className="text-slate-400">
                          AI Damage Estimate:{' '}
                          <span className="text-slate-200">{formatCurrency(rawAiEstimate)}</span>
                        </p>
                        <p className="text-slate-400">
                          Coverage Limit:{' '}
                          <span className="text-slate-200">{formatCurrency(coverageLimit)}</span>
                        </p>
                        <p className="text-slate-400">
                          Estimated Payable (Capped):{' '}
                          <span className="text-slate-200">{formatCurrency(cappedPayableEstimate)}</span>
                        </p>
                        <p className="text-slate-400">
                          Final Amount:{' '}
                          <span className="text-slate-200">{formatCurrency(claim.finalAmount)}</span>
                        </p>
                      </div>
                    </div>

                    <div className="rounded-sm border border-slate-700/60 bg-slate-950/40 p-3">
                      <p className="text-[11px] text-slate-500 uppercase font-mono tracking-wider">
                        Notes
                      </p>
                      <div className="mt-2 space-y-2 text-xs font-mono text-slate-400">
                        <p>Evidence files: {claim.files?.length ?? 0}</p>
                        <p>
                          Bank details:{' '}
                          {claim.bankDetailsSubmittedAt
                            ? `Submitted on ${formatDate(claim.bankDetailsSubmittedAt)}`
                            : requiresBankDetails
                              ? 'Pending customer submission'
                              : claim.status === 'REJECTED'
                                ? 'Not required (rejected claim)'
                                : 'Not required yet'}
                        </p>
                        {claim.staffDecisionNote ? (
                          <p className="text-slate-300">Staff note: {claim.staffDecisionNote}</p>
                        ) : (
                          <p className="text-slate-500">No staff note available.</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
