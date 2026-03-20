'use client';

import React, { FormEvent, useCallback, useEffect, useState } from 'react';
import { api, Vehicle } from '@/lib/api';
import { EmptyState } from '@/components/EmptyState';
import { PageIntro } from '@/components/PageIntro';
import { PanelHeader } from '@/components/PanelHeader';

const initialVehicle = {
  vehicleNumber: '',
  manufacturer: '',
  model: '',
  year: new Date().getFullYear(),
  vehicleType: 'CAR',
};

export default function VehiclesPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [form, setForm] = useState(initialVehicle);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadVehicles = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.getVehicles();
      setVehicles(data);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load vehicles';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadVehicles();
  }, [loadVehicles]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await api.createVehicle({
        vehicleNumber: form.vehicleNumber,
        manufacturer: form.manufacturer,
        model: form.model,
        year: Number(form.year),
        vehicleType: form.vehicleType,
      });
      setForm(initialVehicle);
      await loadVehicles();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to add vehicle';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6 animate-slide-up">
      <PageIntro
        eyebrow="Garage"
        title="My Vehicles"
        description="Keep your vehicle registry accurate so quoting, policy issuance, and claims stay tied to the right registration."
        meta={`${vehicles.length} vehicles`}
      />

      <div className="card p-6">
        <div className="mb-4">
          <h2 className="text-lg font-chivo font-bold uppercase tracking-wider">Add Vehicle</h2>
          <p className="text-xs font-mono text-slate-500 mt-1">Registration numbers should match your insured records exactly.</p>
        </div>
        {error && <div className="feedback-error mb-3">{error}</div>}
        <form className="grid grid-cols-1 md:grid-cols-2 gap-4" onSubmit={handleSubmit}>
          <input
            className="input-modern"
            placeholder="Vehicle Number"
            value={form.vehicleNumber}
            onChange={(event) => setForm({ ...form, vehicleNumber: event.target.value })}
            required
          />
          <input
            className="input-modern"
            placeholder="Manufacturer"
            value={form.manufacturer}
            onChange={(event) => setForm({ ...form, manufacturer: event.target.value })}
            required
          />
          <input
            className="input-modern"
            placeholder="Model"
            value={form.model}
            onChange={(event) => setForm({ ...form, model: event.target.value })}
            required
          />
          <input
            className="input-modern"
            placeholder="Year"
            type="number"
            min={1980}
            max={new Date().getFullYear() + 1}
            value={form.year}
            onChange={(event) => setForm({ ...form, year: Number(event.target.value) })}
            required
          />
          <select
            className="input-modern"
            value={form.vehicleType}
            onChange={(event) => setForm({ ...form, vehicleType: event.target.value })}
          >
            <option value="CAR">Car</option>
            <option value="SUV">SUV</option>
            <option value="BIKE">Bike</option>
            <option value="TRUCK">Truck</option>
          </select>
          <button className="btn-primary" disabled={submitting} type="submit">
            {submitting ? 'Saving...' : 'Add Vehicle'}
          </button>
        </form>
      </div>

      <div className="card p-0 overflow-hidden">
        <PanelHeader
          title="Vehicle List"
          description="Vehicles currently linked to your account."
          meta={`${vehicles.length} total`}
        />
        {loading ? (
          <EmptyState title="Loading Vehicles" description="Pulling your current vehicle registry." />
        ) : vehicles.length === 0 ? (
          <EmptyState title="No Vehicles Registered" description="Add your first vehicle to start quoting and policy purchase." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/60">
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Number</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Make</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Model</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Year</th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">Type</th>
                </tr>
              </thead>
              <tbody>
                {vehicles.map((vehicle) => (
                  <tr key={vehicle.id} className="border-b border-slate-700/30">
                    <td className="px-4 py-3 text-sm font-mono text-slate-200">{vehicle.vehicleNumber}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{vehicle.manufacturer}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{vehicle.model}</td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">{vehicle.year}</td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">{vehicle.vehicleType}</td>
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
