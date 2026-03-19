'use client';

import React, { FormEvent, useEffect, useState } from 'react';
import { api, Vehicle } from '@/lib/api';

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

  async function loadVehicles() {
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
  }

  useEffect(() => {
    loadVehicles();
  }, []);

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
      <div>
        <h1 className="text-2xl font-chivo font-bold uppercase tracking-wider">My Vehicles</h1>
        <p className="text-slate-400 text-sm font-mono mt-1">Register and manage insured vehicles</p>
      </div>

      <div className="card p-6">
        <h2 className="text-lg font-chivo font-bold uppercase tracking-wider mb-4">Add Vehicle</h2>
        {error && <div className="mb-3 text-sm text-red-400">{error}</div>}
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
        <div className="p-4 border-b border-slate-700/60 flex items-center justify-between">
          <h3 className="text-lg font-chivo font-bold uppercase tracking-wider">Vehicle List</h3>
          <span className="text-xs text-slate-500 font-mono">{vehicles.length} total</span>
        </div>
        {loading ? (
          <div className="p-6 text-slate-500 font-mono text-sm">Loading vehicles...</div>
        ) : vehicles.length === 0 ? (
          <div className="p-6 text-slate-500 font-mono text-sm">No vehicles registered yet.</div>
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
