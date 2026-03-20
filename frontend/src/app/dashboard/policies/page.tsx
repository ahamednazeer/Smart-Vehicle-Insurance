'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  api,
  Policy,
  PolicyAddOn,
  PolicyQuoteResponse,
  Vehicle,
} from '@/lib/api';
import { EmptyState } from '@/components/EmptyState';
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

export default function PoliciesPage() {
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [processing, setProcessing] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [vehicleList, policyList] = await Promise.all([
        api.getVehicles(),
        api.getPolicies(),
      ]);
      setVehicles(vehicleList);
      setPolicies(policyList);
      if (vehicleList.length > 0 && !selectedVehicleId) {
        setSelectedVehicleId(vehicleList[0].id);
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load policy data';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [selectedVehicleId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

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

  async function handleQuote() {
    if (!selectedVehicleId) return;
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

  async function handlePurchase() {
    if (!selectedVehicleId) return;
    setError('');
    setProcessing(true);

    try {
      await api.createPolicy(buildQuotePayload(selectedVehicleId));
      setQuote(null);
      await loadData();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create policy';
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
        eyebrow="Coverage"
        title="My Policies"
        description="Quote, compare, and purchase cover with actuarial pricing inputs and policy history in one workspace."
        meta={`${policies.length} policies`}
      />

      <div className="card p-6 space-y-4">
        <div>
          <h2 className="text-lg font-chivo font-bold uppercase tracking-wider">Buy New Policy</h2>
          <p className="text-xs font-mono text-slate-500 mt-1">Adjust NCB, IDV, deductible, and tenure before purchase.</p>
        </div>
        {error && <div className="feedback-error">{error}</div>}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="field-label">Vehicle</label>
            <select
              className="input-modern"
              value={selectedVehicleId ?? ''}
              onChange={(event) => setSelectedVehicleId(Number(event.target.value))}
              disabled={vehicles.length === 0}
            >
              {vehicles.length === 0 && <option value="">No vehicles available</option>}
              {vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.vehicleNumber} - {vehicle.manufacturer} {vehicle.model}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="field-label">Zone</label>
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
            <label className="field-label">Policy Tenure</label>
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

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="field-label">NCB %</label>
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
            <label className="field-label">Driver Age</label>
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
            <label className="field-label">Custom IDV</label>
            <input
              className="input-modern"
              type="number"
              min={50000}
              value={idv}
              onChange={(event) => setIdv(event.target.value)}
              placeholder="e.g. 800000"
            />
          </div>

          <div>
            <label className="field-label">Deductible</label>
            <input
              className="input-modern"
              type="number"
              min={0}
              value={deductible}
              onChange={(event) => setDeductible(event.target.value)}
              placeholder="e.g. 2000"
            />
          </div>
        </div>

        <div>
          <p className="field-label mb-2">Add-ons</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button className="btn-secondary" onClick={handleQuote} disabled={processing || !selectedVehicleId}>
            {processing ? 'Calculating...' : 'Get Actuarial Quote'}
          </button>

          <button
            className="btn-primary"
            onClick={handlePurchase}
            disabled={processing || !quote || !selectedVehicleId}
          >
            {processing ? 'Processing...' : 'Purchase Policy'}
          </button>
        </div>

        {quote && (
          <div className="card space-y-4 p-4">
            <div className="info-grid">
              <div className="info-tile">
                <p className="info-kicker">Premium</p>
                <p className="info-value text-xl">₹{quote.premiumAmount.toLocaleString()}</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Coverage</p>
                <p className="info-value text-xl text-green-400">₹{quote.coverageAmount.toLocaleString()}</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">IDV Used</p>
                <p className="info-value text-xl text-blue-300">₹{quote.factors.idv.toLocaleString()}</p>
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

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
              <div className="info-tile">
                <p className="text-slate-500 text-xs font-mono uppercase">Own Damage Net</p>
                <p className="text-slate-200 font-mono">₹{quote.breakdown.ownDamageNet.toLocaleString()}</p>
              </div>
              <div className="info-tile">
                <p className="text-slate-500 text-xs font-mono uppercase">Third Party</p>
                <p className="text-slate-200 font-mono">₹{quote.breakdown.thirdPartyPremium.toLocaleString()}</p>
              </div>
              <div className="info-tile">
                <p className="text-slate-500 text-xs font-mono uppercase">Add-ons</p>
                <p className="text-slate-200 font-mono">₹{quote.breakdown.addOnsPremium.toLocaleString()}</p>
              </div>
              <div className="info-tile">
                <p className="text-slate-500 text-xs font-mono uppercase">NCB Discount</p>
                <p className="text-green-300 font-mono">-₹{quote.breakdown.noClaimBonusDiscount.toLocaleString()}</p>
              </div>
              <div className="info-tile">
                <p className="text-slate-500 text-xs font-mono uppercase">Long-term Discount</p>
                <p className="text-green-300 font-mono">-₹{quote.breakdown.longTermDiscount.toLocaleString()}</p>
              </div>
              <div className="info-tile">
                <p className="text-slate-500 text-xs font-mono uppercase">GST</p>
                <p className="text-slate-200 font-mono">₹{quote.breakdown.gst.toLocaleString()}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="card p-0 overflow-hidden">
        <PanelHeader
          title="Policy History"
          description="Purchased policy records with active cover status and premium details."
          meta={`${policies.length} total`}
        />

        {loading ? (
          <EmptyState title="Loading Policies" description="Preparing your purchased policy history." />
        ) : policies.length === 0 ? (
          <EmptyState title="No Policies Yet" description="Quote and purchase a policy once you have a vehicle registered." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/60">
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Policy #</th>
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
                    <td className="px-4 py-3 text-sm text-slate-300">
                      {policy.vehicle?.vehicleNumber || `Vehicle #${policy.vehicleId}`}
                    </td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">
                      ₹{Number(policy.premiumAmount).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">
                      ₹{Number(policy.coverageAmount).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={policy.status} />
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
