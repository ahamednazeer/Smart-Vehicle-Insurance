'use client';

import React, { useEffect, useState } from 'react';
import {
  api,
  Policy,
  PolicyAddOn,
  PolicyQuoteResponse,
  Vehicle,
} from '@/lib/api';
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

  async function loadData() {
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
  }

  useEffect(() => {
    loadData();
  }, []);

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
      <div>
        <h1 className="text-2xl font-chivo font-bold uppercase tracking-wider">My Policies</h1>
        <p className="text-slate-400 text-sm font-mono mt-1">IDV-based actuarial quote and purchase flow</p>
      </div>

      <div className="card p-6 space-y-4">
        <h2 className="text-lg font-chivo font-bold uppercase tracking-wider">Buy New Policy</h2>
        {error && <div className="text-sm text-red-400">{error}</div>}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Vehicle</label>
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
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Zone</label>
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
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Policy Tenure</label>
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
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">NCB %</label>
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
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Driver Age</label>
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
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Custom IDV (Optional)</label>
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
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Deductible (Optional)</label>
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
          <p className="text-xs font-mono text-slate-500 uppercase mb-2">Add-ons</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {ADD_ON_OPTIONS.map((option) => (
              <label
                key={option.value}
                className="flex items-center gap-2 p-2 border border-slate-700 rounded-sm bg-slate-900/40 text-sm cursor-pointer"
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
          <div className="space-y-4 bg-slate-900/50 border border-slate-700/50 rounded-sm p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-slate-500 uppercase font-mono">Premium</p>
                <p className="text-xl font-bold text-slate-100">₹{quote.premiumAmount.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-mono">Coverage</p>
                <p className="text-xl font-bold text-green-400">₹{quote.coverageAmount.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase font-mono">IDV Used</p>
                <p className="text-xl font-bold text-blue-300">₹{quote.factors.idv.toLocaleString()}</p>
                <p className="text-xs text-slate-500 font-mono">
                  Estimated: ₹{quote.factors.estimatedIdv.toLocaleString()}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs font-mono text-slate-400">
              <div>Market: <span className="text-slate-200">{quote.factors.market}</span></div>
              <div>Segment: <span className="text-slate-200">{quote.factors.segment.replace('_', ' ')}</span></div>
              <div>NCB Applied: <span className="text-green-300">{quote.factors.ncbAppliedPercent}%</span></div>
              <div>Currency: <span className="text-slate-200">{quote.factors.currency}</span></div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-sm">
              <div className="border border-slate-700/50 rounded-sm p-3">
                <p className="text-slate-500 text-xs font-mono uppercase">Own Damage Net</p>
                <p className="text-slate-200 font-mono">₹{quote.breakdown.ownDamageNet.toLocaleString()}</p>
              </div>
              <div className="border border-slate-700/50 rounded-sm p-3">
                <p className="text-slate-500 text-xs font-mono uppercase">Third Party</p>
                <p className="text-slate-200 font-mono">₹{quote.breakdown.thirdPartyPremium.toLocaleString()}</p>
              </div>
              <div className="border border-slate-700/50 rounded-sm p-3">
                <p className="text-slate-500 text-xs font-mono uppercase">Add-ons</p>
                <p className="text-slate-200 font-mono">₹{quote.breakdown.addOnsPremium.toLocaleString()}</p>
              </div>
              <div className="border border-slate-700/50 rounded-sm p-3">
                <p className="text-slate-500 text-xs font-mono uppercase">NCB Discount</p>
                <p className="text-green-300 font-mono">-₹{quote.breakdown.noClaimBonusDiscount.toLocaleString()}</p>
              </div>
              <div className="border border-slate-700/50 rounded-sm p-3">
                <p className="text-slate-500 text-xs font-mono uppercase">Long-term Discount</p>
                <p className="text-green-300 font-mono">-₹{quote.breakdown.longTermDiscount.toLocaleString()}</p>
              </div>
              <div className="border border-slate-700/50 rounded-sm p-3">
                <p className="text-slate-500 text-xs font-mono uppercase">GST</p>
                <p className="text-slate-200 font-mono">₹{quote.breakdown.gst.toLocaleString()}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="card p-0 overflow-hidden">
        <div className="p-4 border-b border-slate-700/60 flex items-center justify-between">
          <h3 className="text-lg font-chivo font-bold uppercase tracking-wider">Policy History</h3>
          <span className="text-xs text-slate-500 font-mono">{policies.length} total</span>
        </div>

        {loading ? (
          <div className="p-6 text-slate-500 font-mono text-sm">Loading policies...</div>
        ) : policies.length === 0 ? (
          <div className="p-6 text-slate-500 font-mono text-sm">No policies found.</div>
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
