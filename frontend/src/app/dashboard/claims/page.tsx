'use client';

import React, {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { api, Claim, Policy, Vehicle } from '@/lib/api';
import { EmptyState } from '@/components/EmptyState';
import { PageIntro } from '@/components/PageIntro';
import { PanelHeader } from '@/components/PanelHeader';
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

type ClaimsView = 'start' | 'track';

const FLOW_STEPS = [
  { title: 'Submitted', hint: 'Claim created' },
  { title: 'AI Analysis', hint: 'Damage assessment' },
  { title: 'Staff Review', hint: 'Human verification' },
  { title: 'Decision', hint: 'Approve or reject' },
  { title: 'Bank Details', hint: 'Approved claims only' },
  { title: 'Closed', hint: 'Settlement complete' },
];

const CLAIM_STATUS_AUTO_REFRESH_MS = 5000;
const CUSTOMER_AUTO_REFRESH_STATUSES: Claim['status'][] = [
  'CREATED',
  'AI_PROCESSING',
  'AI_COMPLETED',
  'STAFF_REVIEW',
  'APPROVED',
  'BANK_DETAILS_PENDING',
  'BANK_DETAILS_SUBMITTED',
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

function normalizeRegistrationNumber(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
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

function canCustomerRerunAi(claim: Claim): boolean {
  return ![
    'APPROVED',
    'BANK_DETAILS_PENDING',
    'BANK_DETAILS_SUBMITTED',
    'REJECTED',
    'COMPLETED',
  ].includes(claim.status);
}

export default function ClaimsPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [registrationNumber, setRegistrationNumber] = useState('');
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
  const [activeView, setActiveView] = useState<ClaimsView>('start');
  const [showManualFallback, setShowManualFallback] = useState(false);
  const [expandedClaimId, setExpandedClaimId] = useState<number | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const backgroundRefreshInFlight = useRef(false);

  const loadData = useCallback(async (options?: { background?: boolean }) => {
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
      setLastSyncedAt(new Date().toISOString());
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load claim data';
      setError(message);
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
    void loadData();
  }, [loadData]);

  const normalizedRegistrationInput = useMemo(
    () => normalizeRegistrationNumber(registrationNumber),
    [registrationNumber],
  );

  const matchedVehicle = useMemo(() => {
    if (!normalizedRegistrationInput) {
      return null;
    }

    return (
      vehicles.find(
        (vehicle) =>
          normalizeRegistrationNumber(vehicle.vehicleNumber) ===
          normalizedRegistrationInput,
      ) ?? null
    );
  }, [normalizedRegistrationInput, vehicles]);

  const activePolicies = useMemo(
    () => policies.filter((policy) => policy.status === 'ACTIVE'),
    [policies],
  );

  const matchedPolicy = useMemo(() => {
    if (!matchedVehicle) {
      return null;
    }

    return (
      activePolicies.find((policy) => policy.vehicleId === matchedVehicle.id) ?? null
    );
  }, [activePolicies, matchedVehicle]);

  const filteredPolicies = useMemo(() => {
    if (!selectedVehicleId) return activePolicies;
    return activePolicies.filter((policy) => policy.vehicleId === selectedVehicleId);
  }, [activePolicies, selectedVehicleId]);

  const fallbackVehicle = useMemo(
    () => vehicles.find((vehicle) => vehicle.id === selectedVehicleId) ?? null,
    [selectedVehicleId, vehicles],
  );

  const fallbackPolicy = useMemo(
    () => filteredPolicies.find((policy) => policy.id === selectedPolicyId) ?? null,
    [filteredPolicies, selectedPolicyId],
  );

  const claimsOverview = useMemo(() => {
    const openClaims = claims.filter(
      (claim) => !['REJECTED', 'COMPLETED'].includes(claim.status),
    ).length;
    const awaitingCustomer = claims.filter((claim) =>
      ['APPROVED', 'BANK_DETAILS_PENDING'].includes(claim.status),
    ).length;
    const settledClaims = claims.filter((claim) => claim.status === 'COMPLETED').length;
    const insuredVehicles = new Set(activePolicies.map((policy) => policy.vehicleId)).size;

    return {
      openClaims,
      awaitingCustomer,
      settledClaims,
      insuredVehicles,
    };
  }, [activePolicies, claims]);

  const shouldAutoRefresh = useMemo(
    () =>
      claims.some((claim) => CUSTOMER_AUTO_REFRESH_STATUSES.includes(claim.status)),
    [claims],
  );

  useEffect(() => {
    if (!shouldAutoRefresh) {
      return;
    }

    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') {
        return;
      }

      void loadData({ background: true });
    }, CLAIM_STATUS_AUTO_REFRESH_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [loadData, shouldAutoRefresh]);

  useEffect(() => {
    if (matchedVehicle) {
      setSelectedVehicleId(matchedVehicle.id);
    }
  }, [matchedVehicle]);

  useEffect(() => {
    if (matchedPolicy) {
      setSelectedPolicyId(matchedPolicy.id);
    }
  }, [matchedPolicy]);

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

  useEffect(() => {
    if (!claims.length) {
      setExpandedClaimId(null);
      return;
    }

    setExpandedClaimId((previous) => {
      if (previous && claims.some((claim) => claim.id === previous)) {
        return previous;
      }

      return claims[0].id;
    });
  }, [claims]);

  async function handleCreateClaim(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError('');
    setSubmitting(true);

    try {
      const trimmedRegistrationNumber = registrationNumber.trim();
      let created: Claim;

      if (trimmedRegistrationNumber) {
        if (!matchedVehicle) {
          setError('No vehicle found for that registration number.');
          return;
        }

        if (!matchedPolicy) {
          setError('No active policy found for that registration number.');
          return;
        }

        created = await api.createClaim({
          registrationNumber: trimmedRegistrationNumber,
          accidentAt: new Date(accidentAt).toISOString(),
          accidentLocation,
          description,
        });
      } else {
        if (!selectedVehicleId || !selectedPolicyId) {
          setError('Enter a registration number or select a vehicle and active policy.');
          return;
        }

        created = await api.createClaim({
          vehicleId: selectedVehicleId,
          policyId: selectedPolicyId,
          accidentAt: new Date(accidentAt).toISOString(),
          accidentLocation,
          description,
        });
      }

      if (selectedFiles.length > 0) {
        await api.uploadClaimFiles(created.id, selectedFiles, true);
      }

      setRegistrationNumber('');
      setAccidentLocation('');
      setDescription('');
      setSelectedFiles([]);
      setShowManualFallback(false);
      setActiveView('track');
      setExpandedClaimId(created.id);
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
      <PageIntro
        eyebrow="Claims"
        title="My Claims"
        description="Start a claim by registration number, upload evidence, and track every step from AI analysis to payout."
        meta={
          <div className="space-y-1">
            <div>{claims.length} claims on record</div>
            <div className="text-[10px] tracking-normal normal-case text-slate-500">
              {isRefreshing
                ? 'Syncing status...'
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
          <p className="info-kicker">Open Claims</p>
          <p className="info-value">{claimsOverview.openClaims}</p>
          <p className="info-caption">Currently moving through review or settlement.</p>
        </div>
        <div className="info-tile">
          <p className="info-kicker">Waiting On You</p>
          <p className="info-value">{claimsOverview.awaitingCustomer}</p>
          <p className="info-caption">Claims that need bank details to release payment.</p>
        </div>
        <div className="info-tile">
          <p className="info-kicker">Closed Claims</p>
          <p className="info-value">{claimsOverview.settledClaims}</p>
          <p className="info-caption">Completed settlements already finalized.</p>
        </div>
        <div className="info-tile">
          <p className="info-kicker">Active Coverage</p>
          <p className="info-value">{claimsOverview.insuredVehicles}</p>
          <p className="info-caption">Insured vehicles currently ready for claim lookup.</p>
        </div>
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="border-b border-slate-700/60 p-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={`px-4 py-3 text-left text-sm font-semibold uppercase tracking-[0.14em] ${
                activeView === 'start'
                  ? 'bg-blue-950/40 text-cyan-300'
                  : 'bg-slate-950/40 text-slate-400'
              }`}
              onClick={() => setActiveView('start')}
            >
              Start Claim
            </button>
            <button
              type="button"
              className={`px-4 py-3 text-left text-sm font-semibold uppercase tracking-[0.14em] ${
                activeView === 'track'
                  ? 'bg-blue-950/40 text-cyan-300'
                  : 'bg-slate-950/40 text-slate-400'
              }`}
              onClick={() => setActiveView('track')}
            >
              Track Claims
            </button>
          </div>
        </div>

        {activeView === 'start' ? (
          <>
            <PanelHeader
              title="Start Claim"
              description="Keep this simple: verify the vehicle, describe the incident, attach evidence, and submit."
              meta={matchedVehicle && matchedPolicy ? 'lookup ready' : 'registration first'}
            />

            {error && <div className="mx-5 mt-5 feedback-error">{error}</div>}

            <form className="space-y-5 p-5" onSubmit={handleCreateClaim}>
              <div className="notice-strip">
                <strong>Recommended flow:</strong> enter the registration number first. Use manual
                selection only if lookup is unavailable.
              </div>

              <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr),minmax(0,0.85fr)]">
                <div className="surface-panel space-y-4">
                  <div>
                    <label className="field-label">Registration Number</label>
                    <input
                      className="input-modern"
                      placeholder="Enter vehicle registration number"
                      value={registrationNumber}
                      onChange={(event) => setRegistrationNumber(event.target.value)}
                    />
                    <p className="mt-2 text-xs font-mono text-slate-500">
                      If your vehicle and policy were already onboarded, this is enough to start.
                    </p>
                  </div>

                  {registrationNumber.trim() ? (
                    matchedVehicle && matchedPolicy ? (
                      <div className="grid gap-3 md:grid-cols-3">
                        <div className="info-tile">
                          <p className="info-kicker">Vehicle</p>
                          <p className="mt-2 text-sm font-semibold text-slate-100">
                            {matchedVehicle.vehicleNumber}
                          </p>
                          <p className="info-caption">
                            {matchedVehicle.manufacturer} {matchedVehicle.model}
                          </p>
                        </div>
                        <div className="info-tile">
                          <p className="info-kicker">Policy</p>
                          <p className="mt-2 text-sm font-semibold text-green-300">
                            {matchedPolicy.policyNumber}
                          </p>
                          <p className="info-caption">Active cover linked.</p>
                        </div>
                        <div className="info-tile">
                          <p className="info-kicker">Coverage</p>
                          <p className="info-value">
                            {formatCurrency(matchedPolicy.coverageAmount)}
                          </p>
                          <p className="info-caption">Maximum policy cover.</p>
                        </div>
                      </div>
                    ) : (
                      <div
                        className={`border px-4 py-3 text-xs font-mono ${
                          matchedVehicle
                            ? 'border-amber-700/60 bg-amber-950/25 text-amber-200'
                            : 'border-slate-700/60 bg-slate-950/60 text-slate-400'
                        }`}
                      >
                        {matchedVehicle
                          ? 'Vehicle found, but there is no active policy linked to this registration number.'
                          : 'No insured vehicle matched this registration number yet.'}
                      </div>
                    )
                  ) : (
                    <div className="notice-strip">
                      Enter a registration number to confirm the insured vehicle before filing.
                    </div>
                  )}

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      className="btn-secondary !px-3 !py-2 !text-[11px]"
                      onClick={() => setShowManualFallback((previous) => !previous)}
                    >
                      {showManualFallback ? 'Hide Manual Selection' : 'Use Manual Selection Instead'}
                    </button>
                  </div>

                  {showManualFallback && (
                    <div className="grid gap-4 border-t border-slate-700/60 pt-4 md:grid-cols-2">
                      <div>
                        <label className="field-label">Vehicle</label>
                        <select
                          className="input-modern"
                          value={selectedVehicleId ?? ''}
                          onChange={(event) =>
                            setSelectedVehicleId(
                              event.target.value ? Number(event.target.value) : null,
                            )
                          }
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
                        <label className="field-label">Policy</label>
                        <select
                          className="input-modern"
                          value={selectedPolicyId ?? ''}
                          onChange={(event) =>
                            setSelectedPolicyId(
                              event.target.value ? Number(event.target.value) : null,
                            )
                          }
                        >
                          {filteredPolicies.length === 0 && (
                            <option value="">No active policy</option>
                          )}
                          {filteredPolicies.map((policy) => (
                            <option key={policy.id} value={policy.id}>
                              {policy.policyNumber}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="info-tile">
                        <p className="info-kicker">Selected Vehicle</p>
                        <p className="mt-2 text-sm font-semibold text-slate-100">
                          {fallbackVehicle?.vehicleNumber || 'Not selected'}
                        </p>
                        <p className="info-caption">
                          {fallbackVehicle
                            ? `${fallbackVehicle.manufacturer} ${fallbackVehicle.model}`
                            : 'Manual selection stays optional.'}
                        </p>
                      </div>

                      <div className="info-tile">
                        <p className="info-kicker">Selected Policy</p>
                        <p className="mt-2 text-sm font-semibold text-slate-100">
                          {fallbackPolicy?.policyNumber || 'No active policy'}
                        </p>
                        <p className="info-caption">
                          {fallbackPolicy
                            ? `Coverage ${formatCurrency(fallbackPolicy.coverageAmount)}`
                            : 'Choose an active policy if not using registration lookup.'}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="surface-panel space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <label className="field-label">Accident Time</label>
                      <input
                        type="datetime-local"
                        className="input-modern"
                        value={accidentAt}
                        onChange={(event) => setAccidentAt(event.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="field-label">Accident Location</label>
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
                    <label className="field-label">Incident Description</label>
                    <textarea
                      className="input-modern min-h-[132px]"
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="Describe what happened and visible damage"
                      required
                    />
                  </div>

                  <div>
                    <label className="field-label">Evidence Files</label>
                    <input
                      type="file"
                      multiple
                      accept="image/*,video/*,application/pdf"
                      className="input-modern"
                      onChange={(event) =>
                        setSelectedFiles(Array.from(event.target.files || []))
                      }
                    />
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="info-tile">
                      <p className="info-kicker">Files Attached</p>
                      <p className="info-value">{selectedFiles.length}</p>
                      <p className="info-caption">Photos, videos, or PDFs.</p>
                    </div>
                    <div className="info-tile">
                      <p className="info-kicker">Mode</p>
                      <p className="mt-2 text-sm font-semibold text-slate-100">
                        {registrationNumber.trim()
                          ? 'Registration Lookup'
                          : showManualFallback
                            ? 'Manual Selection'
                            : 'Waiting For Lookup'}
                      </p>
                      <p className="info-caption">Submit once the vehicle path is clear.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-slate-700/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs font-mono text-slate-500">
                  After submission, use the Track Claims view to follow progress and complete bank
                  details if required.
                </p>
                <button className="btn-primary" type="submit" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Create Claim'}
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <PanelHeader
              title="Track Claims"
              description="Open one claim at a time to see its current step, AI result, and payout details."
              meta={`${claims.length} total / ${claimsOverview.openClaims} active`}
            />

            {error && <div className="mx-5 mt-5 feedback-error">{error}</div>}

            {loading ? (
              <EmptyState
                title="Loading Claims"
                description="Collecting current and historical claims for this account."
              />
            ) : claims.length === 0 ? (
              <EmptyState
                title="No Claims Found"
                description="Use the Start Claim view to file your first claim."
              />
            ) : (
              <div className="space-y-4 p-4">
                <div className="notice-strip">
                  Select a claim below to see full details. Only one claim stays open at a time to
                  keep the screen easier to scan.
                </div>

                {claims.map((claim) => {
                  const isExpanded = expandedClaimId === claim.id;
                  const stage = getFlowStage(claim);
                  const {
                    rawAiEstimate,
                    coverageLimit,
                    cappedPayableEstimate,
                    exceedsCoverage,
                  } = getClaimFinancials(claim);
                  const requiresBankDetails = ['APPROVED', 'BANK_DETAILS_PENDING'].includes(
                    claim.status,
                  );
                  const hasBankDetails =
                    claim.status === 'BANK_DETAILS_SUBMITTED' ||
                    !!claim.bankDetailsSubmittedAt;
                  const bankForm = bankDetailsForms[claim.id] ?? buildInitialBankForm(claim);
                  const canRerunAi = canCustomerRerunAi(claim);

                  return (
                    <div key={claim.id} className="card p-0 overflow-hidden">
                      <button
                        type="button"
                        className={`w-full px-4 py-4 text-left ${
                          isExpanded ? 'border-b border-slate-700/60' : ''
                        }`}
                        onClick={() =>
                          setExpandedClaimId((previous) =>
                            previous === claim.id ? null : claim.id,
                          )
                        }
                      >
                        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-3">
                              <p className="text-sm font-mono text-slate-100">
                                {claim.claimNumber}
                              </p>
                              <StatusBadge status={claim.status} />
                              <span className={`text-xs font-mono ${stage.toneClass}`}>
                                {stage.title}
                              </span>
                            </div>
                            <p className="text-xs font-mono text-slate-500">
                              {claim.vehicle?.vehicleNumber || `#${claim.vehicleId}`} • Filed{' '}
                              {formatDate(claim.createdAt)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono text-slate-400 xl:justify-end">
                            <span>
                              AI{' '}
                              <span className="text-slate-100">
                                {formatCurrency(rawAiEstimate)}
                              </span>
                            </span>
                            <span>
                              Final{' '}
                              <span className="text-slate-100">
                                {formatCurrency(claim.finalAmount)}
                              </span>
                            </span>
                            <span className="text-cyan-300">
                              {isExpanded ? 'Hide details' : 'Open details'}
                            </span>
                          </div>
                        </div>
                      </button>

                      {isExpanded && (
                        <div className="space-y-4 p-4">
                          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                            <div className="notice-strip flex-1">
                              <strong>{stage.title}.</strong> {stage.message}
                            </div>

                            {canRerunAi && (
                              <button
                                type="button"
                                className="btn-secondary !px-3 !py-1.5 !text-[11px]"
                                onClick={() => handleRerunAi(claim.id)}
                                disabled={
                                  rerunAiClaimId === claim.id ||
                                  claim.status === 'AI_PROCESSING'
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

                          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-6">
                            {FLOW_STEPS.map((step, index) => {
                              const isDone = index < stage.stepIndex;
                              const isCurrent = index === stage.stepIndex;
                              const isFailedCurrent =
                                claim.status === 'AI_FAILED' &&
                                index === stage.stepIndex;

                              return (
                                <div
                                  key={`${claim.id}-${step.title}`}
                                  className={`border px-3 py-3 ${
                                    isFailedCurrent
                                      ? 'border-red-700/60 bg-red-950/20 text-red-200'
                                      : isCurrent
                                        ? 'border-blue-700/60 bg-blue-950/20 text-blue-200'
                                        : isDone
                                          ? 'border-green-700/60 bg-green-950/20 text-green-200'
                                          : 'border-slate-700/60 bg-slate-950/40 text-slate-500'
                                  }`}
                                >
                                  <p className="text-[10px] font-mono uppercase tracking-[0.18em]">
                                    {isDone ? 'Done' : isCurrent ? 'Current' : 'Pending'}
                                  </p>
                                  <p className="mt-2 text-sm font-semibold">{step.title}</p>
                                  <p className="mt-1 text-xs font-mono">{step.hint}</p>
                                </div>
                              );
                            })}
                          </div>

                          <div className="grid gap-4 xl:grid-cols-[minmax(0,0.95fr),minmax(0,1.05fr)]">
                            <div className="grid gap-4 md:grid-cols-2">
                              <div className="surface-panel">
                                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                                  Claim Summary
                                </p>
                                <div className="mt-3 space-y-2 text-xs font-mono text-slate-400">
                                  <p>
                                    Vehicle:{' '}
                                    <span className="text-slate-200">
                                      {claim.vehicle?.vehicleNumber || `#${claim.vehicleId}`}
                                    </span>
                                  </p>
                                  <p>
                                    Accident time:{' '}
                                    <span className="text-slate-200">
                                      {formatDate(claim.accidentAt)}
                                    </span>
                                  </p>
                                  <p>
                                    Location:{' '}
                                    <span className="text-slate-200">
                                      {claim.accidentLocation}
                                    </span>
                                  </p>
                                  <p className="leading-6 text-slate-300">
                                    Description: {claim.description}
                                  </p>
                                  <p>
                                    Evidence files:{' '}
                                    <span className="text-slate-200">
                                      {claim.files?.length ?? 0}
                                    </span>
                                  </p>
                                </div>
                              </div>

                              <div className="surface-panel">
                                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                                  Assessment
                                </p>
                                {claim.aiReport ? (
                                  <div className="mt-3 space-y-2 text-xs font-mono text-slate-400">
                                    <p>
                                      Damage type:{' '}
                                      <span className="text-slate-200">
                                        {claim.aiReport.damageType}
                                      </span>
                                    </p>
                                    <div className="flex items-center gap-2">
                                      <span>Severity:</span>
                                      <StatusBadge status={claim.aiReport.severity} />
                                    </div>
                                    <p>
                                      AI estimate:{' '}
                                      <span className="text-slate-200">
                                        {formatCurrency(claim.aiReport.estimatedRepairCost)}
                                      </span>
                                    </p>
                                    <p>
                                      Coverage limit:{' '}
                                      <span className="text-slate-200">
                                        {formatCurrency(coverageLimit)}
                                      </span>
                                    </p>
                                    <p>
                                      Expected payable:{' '}
                                      <span className="text-slate-200">
                                        {formatCurrency(cappedPayableEstimate)}
                                      </span>
                                    </p>
                                    {exceedsCoverage && (
                                      <div className="border border-amber-700/50 bg-amber-950/20 px-3 py-2 text-[11px] text-amber-200">
                                        AI estimate is above policy coverage, so the payable amount
                                        is capped.
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <p className="mt-3 text-xs font-mono text-slate-500">
                                    {claim.status === 'AI_PROCESSING'
                                      ? 'AI analysis is currently running.'
                                      : claim.status === 'AI_FAILED'
                                        ? 'AI analysis failed. You can retry it from this claim.'
                                        : 'AI result is not available yet.'}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.05fr),minmax(0,0.95fr)]">
                            <div className="surface-panel">
                              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                                Payout Details
                              </p>

                              {requiresBankDetails ? (
                                <div className="mt-3 space-y-3">
                                  <p className="text-xs font-mono text-yellow-300">
                                    This claim is approved. Submit bank details to move it to final
                                    settlement.
                                  </p>
                                  <div className="grid gap-3 md:grid-cols-2">
                                    <div>
                                      <label className="field-label">Account Holder</label>
                                      <input
                                        className="input-modern"
                                        value={bankForm.accountHolderName}
                                        onChange={(event) =>
                                          handleBankFieldChange(
                                            claim.id,
                                            'accountHolderName',
                                            event.target.value,
                                          )
                                        }
                                      />
                                    </div>
                                    <div>
                                      <label className="field-label">Bank Name</label>
                                      <input
                                        className="input-modern"
                                        value={bankForm.bankName}
                                        onChange={(event) =>
                                          handleBankFieldChange(
                                            claim.id,
                                            'bankName',
                                            event.target.value,
                                          )
                                        }
                                      />
                                    </div>
                                    <div>
                                      <label className="field-label">IFSC Code</label>
                                      <input
                                        className="input-modern"
                                        value={bankForm.ifscCode}
                                        onChange={(event) =>
                                          handleBankFieldChange(
                                            claim.id,
                                            'ifscCode',
                                            event.target.value,
                                          )
                                        }
                                      />
                                    </div>
                                    <div>
                                      <label className="field-label">Account Number</label>
                                      <input
                                        className="input-modern"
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
                              ) : hasBankDetails ? (
                                <div className="mt-3 space-y-2 text-xs font-mono text-slate-400">
                                  <p>
                                    Account Holder:{' '}
                                    <span className="text-slate-200">
                                      {claim.bankAccountHolder || 'Submitted'}
                                    </span>
                                  </p>
                                  <p>
                                    Bank:{' '}
                                    <span className="text-slate-200">
                                      {claim.bankName || 'Submitted'}
                                    </span>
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
                              ) : claim.status === 'REJECTED' ? (
                                <p className="mt-3 text-xs font-mono text-slate-500">
                                  Payout details are not required for rejected claims.
                                </p>
                              ) : claim.status === 'COMPLETED' ? (
                                <div className="mt-3 space-y-2 text-xs font-mono text-slate-400">
                                  <p>
                                    Settlement closed with final amount{' '}
                                    <span className="text-slate-200">
                                      {formatCurrency(claim.finalAmount)}
                                    </span>
                                    .
                                  </p>
                                  {claim.bankDetailsSubmittedAt && (
                                    <p>
                                      Bank details received on{' '}
                                      <span className="text-slate-200">
                                        {formatDate(claim.bankDetailsSubmittedAt)}
                                      </span>
                                      .
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <p className="mt-3 text-xs font-mono text-slate-500">
                                  Payout details are not requested at this workflow stage.
                                </p>
                              )}
                            </div>

                            <div className="surface-panel">
                              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                                Notes
                              </p>
                              <div className="mt-3 space-y-2 text-xs font-mono text-slate-400">
                                <p>
                                  Policy:{' '}
                                  <span className="text-slate-200">
                                    {claim.policy?.policyNumber || `#${claim.policyId}`}
                                  </span>
                                </p>
                                <p>
                                  Final amount:{' '}
                                  <span className="text-slate-200">
                                    {formatCurrency(claim.finalAmount)}
                                  </span>
                                </p>
                                <p>
                                  Updated:{' '}
                                  <span className="text-slate-200">
                                    {formatDate(claim.updatedAt)}
                                  </span>
                                </p>
                                {claim.staffDecisionNote ? (
                                  <p className="leading-6 text-slate-300">
                                    Staff note: {claim.staffDecisionNote}
                                  </p>
                                ) : (
                                  <p className="text-slate-500">No staff note available.</p>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
