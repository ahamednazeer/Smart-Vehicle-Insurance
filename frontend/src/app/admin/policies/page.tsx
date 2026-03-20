'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, Policy, PolicyAddOn, PolicyQuoteResponse, Vehicle } from '@/lib/api';
import { EmptyState } from '@/components/EmptyState';
import Modal from '@/components/Modal';
import { PageIntro } from '@/components/PageIntro';
import { PanelHeader } from '@/components/PanelHeader';
import { StatusBadge } from '@/components/StatusBadge';

const ADD_ON_OPTIONS: Array<{ value: PolicyAddOn; label: string }> = [
  { value: 'ZERO_DEP', label: 'Zero Depreciation' },
  { value: 'ENGINE_PROTECT', label: 'Engine Protect' },
  { value: 'ROAD_ASSIST', label: 'Roadside Assist' },
  { value: 'CONSUMABLES', label: 'Consumables Cover' },
  { value: 'KEY_REPLACEMENT', label: 'Key Replacement' },
  { value: 'RETURN_TO_INVOICE', label: 'Return To Invoice' },
];

function formatCurrency(value?: number | null): string {
  if (value === undefined || value === null) return '—';
  return `₹${Number(value).toLocaleString()}`;
}

export default function AdminPoliciesPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<number | null>(null);
  const [quote, setQuote] = useState<PolicyQuoteResponse | null>(null);
  const [registrationZone, setRegistrationZone] = useState<'A' | 'B' | 'C'>('B');
  const [noClaimBonusPercent, setNoClaimBonusPercent] = useState(0);
  const [policyTenureYears, setPolicyTenureYears] = useState(1);
  const [driverAge, setDriverAge] = useState(30);
  const [idv, setIdv] = useState('');
  const [deductible, setDeductible] = useState('');
  const [addOns, setAddOns] = useState<PolicyAddOn[]>([]);
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [isIssueReviewOpen, setIsIssueReviewOpen] = useState(false);

  const selectedVehicle = useMemo(
    () => vehicles.find((vehicle) => vehicle.id === selectedVehicleId) ?? null,
    [selectedVehicleId, vehicles],
  );

  const activePolicyForSelectedVehicle = useMemo(
    () =>
      policies.find(
        (policy) => policy.vehicleId === selectedVehicleId && policy.status === 'ACTIVE',
      ) ?? null,
    [policies, selectedVehicleId],
  );

  const addOnLabels = useMemo(
    () =>
      addOns.map(
        (addOn) =>
          ADD_ON_OPTIONS.find((option) => option.value === addOn)?.label || addOn,
      ),
    [addOns],
  );

  const buildQuotePayload = (vehicleId: number) => {
    const payload: {
      vehicleId: number;
      registrationZone: 'A' | 'B' | 'C';
      noClaimBonusPercent: number;
      addOns: PolicyAddOn[];
      policyTenureYears: number;
      driverAge: number;
      idv?: number;
      deductible?: number;
    } = {
      vehicleId,
      registrationZone,
      noClaimBonusPercent,
      addOns,
      policyTenureYears,
      driverAge,
    };

    if (idv.trim()) {
      payload.idv = Number(idv);
    }

    if (deductible.trim()) {
      payload.deductible = Number(deductible);
    }

    return payload;
  };

  const loadPolicies = useCallback(async () => {
    try {
      setLoading(true);
      const [vehicleList, policyList] = await Promise.all([
        api.getVehicles(),
        api.getAdminPolicies(),
      ]);
      setVehicles(vehicleList);
      setPolicies(policyList);
      setSelectedVehicleId((current) => current ?? vehicleList[0]?.id ?? null);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load policies';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPolicies();
  }, [loadPolicies]);

  useEffect(() => {
    setQuote(null);
    setIsIssueReviewOpen(false);
  }, [
    selectedVehicleId,
    registrationZone,
    noClaimBonusPercent,
    policyTenureYears,
    driverAge,
    idv,
    deductible,
    addOns,
  ]);

  async function handleQuote() {
    if (!selectedVehicleId) {
      return;
    }

    setError('');
    setProcessing(true);

    try {
      const result = await api.getPolicyQuote(buildQuotePayload(selectedVehicleId));
      setQuote(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to generate quote';
      setError(message);
    } finally {
      setProcessing(false);
    }
  }

  function handleIssuePolicy() {
    if (!selectedVehicleId) {
      return;
    }

    if (!quote) {
      setError('Generate a quote before issuing the policy.');
      return;
    }

    if (activePolicyForSelectedVehicle) {
      setError('This vehicle already has an active policy.');
      return;
    }

    setError('');
    setIsIssueReviewOpen(true);
  }

  function closeIssueReview() {
    if (processing) {
      return;
    }

    setIsIssueReviewOpen(false);
  }

  async function confirmIssuePolicy() {
    if (!selectedVehicleId || !quote) {
      return;
    }

    setError('');
    setProcessing(true);

    try {
      await api.createPolicy({
        ...buildQuotePayload(selectedVehicleId),
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
      });
      setIsIssueReviewOpen(false);
      setQuote(null);
      await loadPolicies();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to issue policy';
      setError(message);
    } finally {
      setProcessing(false);
    }
  }

  function toggleAddOn(value: PolicyAddOn) {
    setAddOns((current) =>
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value],
    );
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <PageIntro
        eyebrow="Underwriting"
        title="Policies"
        description="Issue and review policies for onboarded vehicles so customers can start claims by registration number."
        meta={`${policies.length} policies`}
      />

      <div className="card p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h2 className="text-lg font-chivo font-bold uppercase tracking-wider">
              Issue Policy
            </h2>
            <p className="text-xs text-slate-500 font-mono mt-1">
              Use the same actuarial pricing flow as customers, but assign it from the admin desk.
            </p>
          </div>
          {selectedVehicle && (
            <div className="text-xs font-mono text-slate-400">
              Owner: {selectedVehicle.user?.name || selectedVehicle.userId} • Vehicle:{' '}
              {selectedVehicle.vehicleNumber}
            </div>
          )}
        </div>

        {error && <div className="feedback-error">{error}</div>}

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.05fr),minmax(0,0.95fr)]">
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 items-end md:grid-cols-4">
              <div className="md:col-span-2">
                <label className="field-label">
                  Vehicle
                </label>
                <select
                  className="input-modern"
                  value={selectedVehicleId ?? ''}
                  onChange={(event) => setSelectedVehicleId(Number(event.target.value))}
                  disabled={vehicles.length === 0}
                >
                  {vehicles.length === 0 && <option value="">No vehicles available</option>}
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.vehicleNumber} - {vehicle.user?.name || vehicle.userId}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="field-label">
                  Zone
                </label>
                <select
                  className="input-modern"
                  value={registrationZone}
                  onChange={(event) => setRegistrationZone(event.target.value as 'A' | 'B' | 'C')}
                >
                  <option value="A">A (Metro)</option>
                  <option value="B">B (Urban)</option>
                  <option value="C">C (Semi-Urban/Rural)</option>
                </select>
              </div>

              <div>
                <label className="field-label">
                  Start Date
                </label>
                <input
                  className="input-modern"
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                />
              </div>
            </div>

            {activePolicyForSelectedVehicle && (
              <div className="notice-strip border-amber-500/40 bg-amber-950/20 text-amber-200">
                Active policy already exists for this vehicle: {activePolicyForSelectedVehicle.policyNumber}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <div>
                <label className="field-label">
                  NCB %
                </label>
                <input
                  className="input-modern"
                  type="number"
                  min={0}
                  max={50}
                  value={noClaimBonusPercent}
                  onChange={(event) => setNoClaimBonusPercent(Number(event.target.value))}
                />
              </div>

              <div>
                <label className="field-label">
                  Driver Age
                </label>
                <input
                  className="input-modern"
                  type="number"
                  min={18}
                  max={80}
                  value={driverAge}
                  onChange={(event) => setDriverAge(Number(event.target.value))}
                />
              </div>

              <div>
                <label className="field-label">
                  Custom IDV
                </label>
                <input
                  className="input-modern"
                  type="number"
                  min={50000}
                  value={idv}
                  onChange={(event) => setIdv(event.target.value)}
                  placeholder="Optional"
                />
              </div>

              <div>
                <label className="field-label">
                  Deductible
                </label>
                <input
                  className="input-modern"
                  type="number"
                  min={0}
                  value={deductible}
                  onChange={(event) => setDeductible(event.target.value)}
                  placeholder="Optional"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="field-label">
                  Policy Tenure
                </label>
                <select
                  className="input-modern"
                  value={policyTenureYears}
                  onChange={(event) => setPolicyTenureYears(Number(event.target.value))}
                >
                  <option value={1}>1 Year</option>
                  <option value={2}>2 Years</option>
                  <option value={3}>3 Years</option>
                </select>
              </div>
            </div>

            <div>
              <p className="field-label mb-2">Add-ons</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {ADD_ON_OPTIONS.map((option) => (
                  <label
                    key={option.value}
                    className="surface-panel flex items-center gap-2 p-3 text-sm cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={addOns.includes(option.value)}
                      onChange={() => toggleAddOn(option.value)}
                    />
                    <span>{option.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <button
                className="btn-secondary"
                onClick={handleQuote}
                disabled={processing || !selectedVehicleId}
              >
                {processing ? 'Calculating...' : 'Get Actuarial Quote'}
              </button>

              <button
                className="btn-primary"
                onClick={handleIssuePolicy}
                disabled={
                  processing ||
                  !quote ||
                  !selectedVehicleId ||
                  !!activePolicyForSelectedVehicle
                }
              >
                Review Policy Issuance
              </button>
            </div>
          </div>

          <div className="surface-panel space-y-4">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                Underwriting Review
              </p>
              <p className="mt-2 text-sm text-slate-300">
                Confirm the selected vehicle, zone, tenure, and quote before issuing coverage.
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="info-tile">
                <p className="info-kicker">Vehicle</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {selectedVehicle?.vehicleNumber || 'No vehicle selected'}
                </p>
                <p className="info-caption">
                  {selectedVehicle
                    ? `${selectedVehicle.manufacturer} ${selectedVehicle.model}`
                    : 'Select a vehicle to continue'}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Owner</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {selectedVehicle?.user?.name || selectedVehicle?.userId || 'Pending'}
                </p>
                <p className="info-caption">
                  {selectedVehicle?.user?.email || 'Customer record linked to selected vehicle'}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Quote Status</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {quote ? 'Quote ready' : 'Quote required'}
                </p>
                <p className="info-caption">
                  {quote
                    ? `Premium ${formatCurrency(quote.premiumAmount)}`
                    : 'Generate the actuarial quote before issuance.'}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Configuration</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  Zone {registrationZone} • {policyTenureYears}Y
                </p>
                <p className="info-caption">
                  NCB {noClaimBonusPercent}% • Driver age {driverAge}
                </p>
              </div>
            </div>

            <div className="notice-strip">
              Policies issued here become immediately visible to customers and enable
              registration-based claim initiation for the linked vehicle.
            </div>
          </div>
        </div>

        {quote && (
          <div className="card space-y-4 p-4">
            <div className="info-grid">
              <div className="info-tile">
                <p className="info-kicker">Premium</p>
                <p className="info-value text-xl">
                  ₹{quote.premiumAmount.toLocaleString()}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Coverage</p>
                <p className="info-value text-xl text-green-400">
                  ₹{quote.coverageAmount.toLocaleString()}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">IDV Used</p>
                <p className="info-value text-xl text-blue-300">
                  ₹{quote.factors.idv.toLocaleString()}
                </p>
                <p className="info-caption">Estimated: ₹{quote.factors.estimatedIdv.toLocaleString()}</p>
              </div>
            </div>

            <div className="info-grid">
              <div className="info-tile">
                <p className="info-kicker">Market</p>
                <p className="info-value text-sm">{quote.factors.market}</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Segment</p>
                <p className="info-value text-sm">{quote.factors.segment.replace('_', ' ')}</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">NCB Applied</p>
                <p className="info-value text-sm text-green-300">{quote.factors.ncbAppliedPercent}%</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Currency</p>
                <p className="info-value text-sm">{quote.factors.currency}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="card p-0 overflow-hidden">
        <PanelHeader
          title="Policies"
          description="Company-wide policy ledger with customer, vehicle, premium, and cover values."
          meta={`${policies.length} total`}
        />

        {loading ? (
          <EmptyState title="Loading Policies" description="Fetching the underwriting ledger and linked vehicle records." />
        ) : policies.length === 0 ? (
          <EmptyState title="No Policies Found" description="Issue a first policy after onboarding a customer and their vehicle." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/60">
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Policy #</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Customer</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Vehicle</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Premium</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Coverage</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Status</th>
                </tr>
              </thead>
              <tbody>
                {policies.map((policy) => (
                  <tr key={policy.id} className="border-b border-slate-700/30">
                    <td className="px-4 py-3 text-sm font-mono text-slate-200">{policy.policyNumber}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{policy.user?.name || policy.userId}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{policy.vehicle?.vehicleNumber || policy.vehicleId}</td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">₹{Number(policy.premiumAmount).toLocaleString()}</td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">₹{Number(policy.coverageAmount).toLocaleString()}</td>
                    <td className="px-4 py-3"><StatusBadge status={policy.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={isIssueReviewOpen && !!selectedVehicle && !!quote}
        onClose={closeIssueReview}
        title="Confirm Policy Issuance"
        size="xl"
      >
        {selectedVehicle && quote && (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div className="info-tile">
                <p className="info-kicker">Vehicle</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {selectedVehicle.vehicleNumber}
                </p>
                <p className="info-caption">
                  {selectedVehicle.manufacturer} {selectedVehicle.model}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Customer</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {selectedVehicle.user?.name || selectedVehicle.userId}
                </p>
                <p className="info-caption">
                  {selectedVehicle.user?.email || 'Customer linked to selected vehicle'}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Premium</p>
                <p className="info-value">{formatCurrency(quote.premiumAmount)}</p>
                <p className="info-caption">Quoted total payable premium.</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Coverage</p>
                <p className="info-value">{formatCurrency(quote.coverageAmount)}</p>
                <p className="info-caption">Total sum insured for the issued policy.</p>
              </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              <div className="surface-panel">
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                  Pricing Configuration
                </p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div className="info-tile">
                    <p className="info-kicker">Zone / Start</p>
                    <p className="mt-2 text-sm font-semibold text-slate-100">
                      {registrationZone} • {startDate}
                    </p>
                    <p className="info-caption">Registration zone and effective date.</p>
                  </div>
                  <div className="info-tile">
                    <p className="info-kicker">Tenure / Driver</p>
                    <p className="mt-2 text-sm font-semibold text-slate-100">
                      {policyTenureYears} year • {driverAge} years
                    </p>
                    <p className="info-caption">Tenure and driver age used in rating.</p>
                  </div>
                  <div className="info-tile">
                    <p className="info-kicker">NCB / Deductible</p>
                    <p className="mt-2 text-sm font-semibold text-slate-100">
                      {noClaimBonusPercent}% • {deductible || 'default'}
                    </p>
                    <p className="info-caption">No-claim bonus and deductible applied.</p>
                  </div>
                  <div className="info-tile">
                    <p className="info-kicker">IDV Used</p>
                    <p className="mt-2 text-sm font-semibold text-slate-100">
                      {formatCurrency(quote.factors.idv)}
                    </p>
                    <p className="info-caption">
                      Estimated {formatCurrency(quote.factors.estimatedIdv)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="surface-panel">
                <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                  Cover Composition
                </p>
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div className="info-tile">
                    <p className="info-kicker">Market / Segment</p>
                    <p className="mt-2 text-sm font-semibold text-slate-100">
                      {quote.factors.market}
                    </p>
                    <p className="info-caption">
                      {quote.factors.segment.replace('_', ' ')} • {quote.factors.currency}
                    </p>
                  </div>
                  <div className="info-tile">
                    <p className="info-kicker">Add-ons</p>
                    <p className="mt-2 text-sm font-semibold text-slate-100">
                      {addOnLabels.length > 0 ? addOnLabels.length : 'None'}
                    </p>
                    <p className="info-caption">
                      {addOnLabels.length > 0 ? addOnLabels.join(', ') : 'Base cover only'}
                    </p>
                  </div>
                  <div className="info-tile">
                    <p className="info-kicker">Own Damage Net</p>
                    <p className="mt-2 text-sm font-semibold text-slate-100">
                      {formatCurrency(quote.breakdown.ownDamageNet)}
                    </p>
                    <p className="info-caption">Post-loading and NCB own-damage premium.</p>
                  </div>
                  <div className="info-tile">
                    <p className="info-kicker">Taxable + GST</p>
                    <p className="mt-2 text-sm font-semibold text-slate-100">
                      {formatCurrency(quote.breakdown.taxablePremium)}
                    </p>
                    <p className="info-caption">
                      GST {formatCurrency(quote.breakdown.gst)}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="notice-strip">
              <strong>Issuance is immediate.</strong> The policy will become active in the customer
              workspace and attach to registration-based claims for this vehicle.
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-700/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-mono text-slate-500">
                Review the premium, cover, zone, and add-ons before confirming issuance.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closeIssueReview}
                  disabled={processing}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={confirmIssuePolicy}
                  disabled={processing || !!activePolicyForSelectedVehicle}
                >
                  {processing ? 'Issuing...' : 'Confirm Policy'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
