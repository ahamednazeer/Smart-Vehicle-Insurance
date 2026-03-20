'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { api, AdminPolicyRatingConfig } from '@/lib/api';
import { PageIntro } from '@/components/PageIntro';

function asNumber(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return fallback;
}

export default function RatingConfigPage() {
  const [record, setRecord] = useState<AdminPolicyRatingConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingQuick, setSavingQuick] = useState(false);
  const [savingRaw, setSavingRaw] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [market, setMarket] = useState('INDIA');
  const [currency, setCurrency] = useState('INR');

  const [gstRate, setGstRate] = useState(0.18);
  const [zoneA, setZoneA] = useState(1.12);
  const [zoneB, setZoneB] = useState(1);
  const [zoneC, setZoneC] = useState(0.93);

  const [privateCarOdRate, setPrivateCarOdRate] = useState(0.031);
  const [twoWheelerOdRate, setTwoWheelerOdRate] = useState(0.018);
  const [commercialOdRate, setCommercialOdRate] = useState(0.042);

  const [privateCarTp, setPrivateCarTp] = useState(3200);
  const [twoWheelerTp, setTwoWheelerTp] = useState(1400);
  const [commercialTp, setCommercialTp] = useState(14000);

  const [rawConfig, setRawConfig] = useState('');

  const loadConfig = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.getAdminRatingConfig();
      setRecord(data);
      setMarket(data.market);
      setCurrency(data.currency);

      const config = data.config;
      const zone = (config.zoneFactorByRegistrationZone || {}) as Record<string, unknown>;
      const segmentRatings = (config.segmentRatings || {}) as Record<string, unknown>;

      const privateCar = (segmentRatings.PRIVATE_CAR || {}) as Record<string, unknown>;
      const twoWheeler = (segmentRatings.TWO_WHEELER || {}) as Record<string, unknown>;
      const commercial = (segmentRatings.COMMERCIAL || {}) as Record<string, unknown>;

      setGstRate(asNumber(config.gstRate, 0.18));
      setZoneA(asNumber(zone.A, 1.12));
      setZoneB(asNumber(zone.B, 1));
      setZoneC(asNumber(zone.C, 0.93));

      setPrivateCarOdRate(asNumber(privateCar.odRate, 0.031));
      setTwoWheelerOdRate(asNumber(twoWheeler.odRate, 0.018));
      setCommercialOdRate(asNumber(commercial.odRate, 0.042));

      setPrivateCarTp(asNumber(privateCar.thirdPartyPremiumAnnual, 3200));
      setTwoWheelerTp(asNumber(twoWheeler.thirdPartyPremiumAnnual, 1400));
      setCommercialTp(asNumber(commercial.thirdPartyPremiumAnnual, 14000));

      setRawConfig(JSON.stringify(config, null, 2));
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : 'Failed to load rating config';
      setError(text);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  async function saveQuickTuning() {
    setError('');
    setMessage('');
    setSavingQuick(true);

    try {
      const payload = {
        market,
        currency,
        config: {
          gstRate,
          zoneFactorByRegistrationZone: {
            A: zoneA,
            B: zoneB,
            C: zoneC,
          },
          segmentRatings: {
            PRIVATE_CAR: {
              odRate: privateCarOdRate,
              thirdPartyPremiumAnnual: privateCarTp,
            },
            TWO_WHEELER: {
              odRate: twoWheelerOdRate,
              thirdPartyPremiumAnnual: twoWheelerTp,
            },
            COMMERCIAL: {
              odRate: commercialOdRate,
              thirdPartyPremiumAnnual: commercialTp,
            },
          },
        },
      };

      const updated = await api.updateAdminRatingConfig(payload);
      setRecord(updated);
      setRawConfig(JSON.stringify(updated.config, null, 2));
      setMessage(`Quick tuning saved. Active version: ${updated.version}`);
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : 'Failed to save quick tuning';
      setError(text);
    } finally {
      setSavingQuick(false);
    }
  }

  async function saveRawConfig() {
    setError('');
    setMessage('');
    setSavingRaw(true);

    try {
      const parsed = JSON.parse(rawConfig) as Record<string, unknown>;
      const updated = await api.updateAdminRatingConfig({
        market,
        currency,
        config: parsed,
      });
      setRecord(updated);
      setRawConfig(JSON.stringify(updated.config, null, 2));
      setMessage(`Full config saved. Active version: ${updated.version}`);
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : 'Failed to save config';
      setError(text);
    } finally {
      setSavingRaw(false);
    }
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <PageIntro
        eyebrow="Pricing Engine"
        title="Rating Config"
        description="Tune actuarial levers and raw pricing JSON without touching application code."
        meta={`Version ${record?.version ?? 1}`}
      />

      {error && <div className="feedback-error">{error}</div>}
      {message && <div className="feedback-success">{message}</div>}

      <div className="card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Market</label>
            <input className="input-modern" value={market} onChange={(e) => setMarket(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Currency</label>
            <input className="input-modern" value={currency} onChange={(e) => setCurrency(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Active Version</label>
            <input className="input-modern" value={record?.version ?? 1} readOnly />
          </div>
        </div>

        <h3 className="text-sm font-chivo font-bold uppercase tracking-wider text-slate-300">Quick Tuning</h3>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">GST Rate</label>
            <input className="input-modern" type="number" step="0.001" value={gstRate} onChange={(e) => setGstRate(Number(e.target.value))} />
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Zone A Factor</label>
            <input className="input-modern" type="number" step="0.01" value={zoneA} onChange={(e) => setZoneA(Number(e.target.value))} />
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Zone B Factor</label>
            <input className="input-modern" type="number" step="0.01" value={zoneB} onChange={(e) => setZoneB(Number(e.target.value))} />
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Zone C Factor</label>
            <input className="input-modern" type="number" step="0.01" value={zoneC} onChange={(e) => setZoneC(Number(e.target.value))} />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Private Car OD Rate</label>
            <input className="input-modern" type="number" step="0.001" value={privateCarOdRate} onChange={(e) => setPrivateCarOdRate(Number(e.target.value))} />
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Two-Wheeler OD Rate</label>
            <input className="input-modern" type="number" step="0.001" value={twoWheelerOdRate} onChange={(e) => setTwoWheelerOdRate(Number(e.target.value))} />
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Commercial OD Rate</label>
            <input className="input-modern" type="number" step="0.001" value={commercialOdRate} onChange={(e) => setCommercialOdRate(Number(e.target.value))} />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Private Car TP Premium</label>
            <input className="input-modern" type="number" value={privateCarTp} onChange={(e) => setPrivateCarTp(Number(e.target.value))} />
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Two-Wheeler TP Premium</label>
            <input className="input-modern" type="number" value={twoWheelerTp} onChange={(e) => setTwoWheelerTp(Number(e.target.value))} />
          </div>
          <div>
            <label className="block text-xs font-mono text-slate-500 mb-1 uppercase">Commercial TP Premium</label>
            <input className="input-modern" type="number" value={commercialTp} onChange={(e) => setCommercialTp(Number(e.target.value))} />
          </div>
        </div>

        <button className="btn-primary" onClick={saveQuickTuning} disabled={savingQuick || loading}>
          {savingQuick ? 'Saving...' : 'Save Quick Tuning'}
        </button>
      </div>

      <div className="card p-6 space-y-4">
        <h3 className="text-sm font-chivo font-bold uppercase tracking-wider text-slate-300">Advanced JSON Config</h3>
        <textarea
          className="input-modern min-h-[360px] font-mono"
          value={rawConfig}
          onChange={(e) => setRawConfig(e.target.value)}
          disabled={loading}
        />
        <button className="btn-secondary" onClick={saveRawConfig} disabled={savingRaw || loading}>
          {savingRaw ? 'Saving...' : 'Save Full JSON Config'}
        </button>
      </div>
    </div>
  );
}
