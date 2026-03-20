'use client';

import React, { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { api, User, Vehicle } from '@/lib/api';
import { EmptyState } from '@/components/EmptyState';
import Modal from '@/components/Modal';
import { PageIntro } from '@/components/PageIntro';
import { PanelHeader } from '@/components/PanelHeader';
import { StatusBadge } from '@/components/StatusBadge';

const initialVehicleForm = {
  userId: '',
  vehicleNumber: '',
  manufacturer: '',
  model: '',
  year: new Date().getFullYear(),
  vehicleType: 'CAR',
};

type PendingVehicleReview = {
  userId: number;
  vehicleNumber: string;
  manufacturer: string;
  model: string;
  year: number;
  vehicleType: string;
};

function normalizeRegistrationNumber(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export default function AdminVehiclesPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [form, setForm] = useState(initialVehicleForm);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pendingReview, setPendingReview] = useState<PendingVehicleReview | null>(null);

  const customerUsers = useMemo(
    () => users.filter((user) => user.role === 'CUSTOMER'),
    [users],
  );

  const selectedCustomer = useMemo(
    () => customerUsers.find((user) => user.id === Number(form.userId)) ?? null,
    [customerUsers, form.userId],
  );

  const normalizedRegistration = useMemo(
    () => normalizeRegistrationNumber(form.vehicleNumber),
    [form.vehicleNumber],
  );

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [userList, vehicleList] = await Promise.all([
        api.getAdminUsers(),
        api.getVehicles(),
      ]);
      setUsers(userList);
      setVehicles(vehicleList);
      setForm((current) => ({
        ...current,
        userId:
          current.userId || userList.find((user) => user.role === 'CUSTOMER')?.id.toString() || '',
      }));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to load vehicle registry';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.userId) {
      setError('Create or select a customer before adding a vehicle.');
      return;
    }

    setError('');
    setPendingReview({
      userId: Number(form.userId),
      vehicleNumber: form.vehicleNumber.trim().toUpperCase(),
      manufacturer: form.manufacturer.trim(),
      model: form.model.trim(),
      year: Number(form.year),
      vehicleType: form.vehicleType,
    });
  }

  function closePendingReview() {
    if (submitting) {
      return;
    }

    setPendingReview(null);
  }

  async function confirmCreateVehicle() {
    if (!pendingReview) {
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      await api.createVehicle(pendingReview);
      setPendingReview(null);
      setForm((current) => ({
        ...initialVehicleForm,
        userId: current.userId,
      }));
      await loadData();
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
        eyebrow="Asset Registry"
        title="Vehicles"
        description="Attach registration records to customers so policy issuance and claim lookup work without manual matching."
        meta={`${vehicles.length} vehicles`}
      />

      <div className="card p-6">
        <div className="info-grid mb-4">
          <div className="info-tile">
            <p className="info-kicker">Add Vehicle</p>
            <p className="info-value text-base">Registry Entry</p>
            <p className="info-caption">Link a vehicle to a customer before policy issuance.</p>
          </div>
          <div className="info-tile md:col-span-1 xl:col-span-3">
            <p className="info-kicker">Lookup Rule</p>
            <p className="info-caption">Registration numbers are normalized automatically so claims can be started with a simple registration search.</p>
          </div>
        </div>

        {error && <div className="feedback-error mt-4">{error}</div>}

        <form
          className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.05fr),minmax(0,0.95fr)]"
          onSubmit={handleSubmit}
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="field-label">Customer</label>
              <select
                className="input-modern"
                value={form.userId}
                onChange={(event) => setForm({ ...form, userId: event.target.value })}
                disabled={customerUsers.length === 0}
                required
              >
                {customerUsers.length === 0 && <option value="">No customers available</option>}
                {customerUsers.map((user) => (
                  <option key={user.id} value={user.id}>
                    {user.name} - {user.email}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Registration Number</label>
              <input
                className="input-modern"
                placeholder="Registration Number"
                value={form.vehicleNumber}
                onChange={(event) => setForm({ ...form, vehicleNumber: event.target.value })}
                required
              />
            </div>
            <div>
              <label className="field-label">Manufacturer</label>
              <input
                className="input-modern"
                placeholder="Manufacturer"
                value={form.manufacturer}
                onChange={(event) => setForm({ ...form, manufacturer: event.target.value })}
                required
              />
            </div>
            <div>
              <label className="field-label">Model</label>
              <input
                className="input-modern"
                placeholder="Model"
                value={form.model}
                onChange={(event) => setForm({ ...form, model: event.target.value })}
                required
              />
            </div>
            <div>
              <label className="field-label">Year</label>
              <input
                className="input-modern"
                type="number"
                min={1980}
                max={new Date().getFullYear() + 1}
                placeholder="Year"
                value={form.year}
                onChange={(event) => setForm({ ...form, year: Number(event.target.value) })}
                required
              />
            </div>
            <div>
              <label className="field-label">Vehicle Type</label>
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
            </div>
            <div className="md:col-span-2">
              <button className="btn-primary w-full" disabled={submitting} type="submit">
                Review Vehicle Assignment
              </button>
            </div>
          </div>

          <div className="surface-panel space-y-4">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">
                Registry Review
              </p>
              <p className="mt-2 text-sm text-slate-300">
                Confirm the owner and registration string carefully. This mapping powers policy
                assignment and registration-based claim lookup.
              </p>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className="info-tile">
                <p className="info-kicker">Owner</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {selectedCustomer?.name || 'No customer selected'}
                </p>
                <p className="info-caption">
                  {selectedCustomer?.email || 'Customer account required first'}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Normalized Registration</p>
                <p className="mt-2 text-sm font-mono text-slate-100">
                  {normalizedRegistration || 'Pending registration'}
                </p>
                <p className="info-caption">
                  Stored without spaces or punctuation for claim lookup.
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Vehicle</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {[form.manufacturer, form.model].filter(Boolean).join(' ') || 'Pending make/model'}
                </p>
                <p className="info-caption">{form.year || 'Year pending'}</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Type</p>
                <div className="mt-2">
                  <StatusBadge status={form.vehicleType} />
                </div>
                <p className="info-caption">Used later during quoting and rating.</p>
              </div>
            </div>

            <div className="notice-strip">
              Vehicles created here become immediately available in the policy issuance workflow.
            </div>
          </div>
        </form>
      </div>

      <div className="card p-0 overflow-hidden">
        <PanelHeader
          title="Vehicle Registry"
          description="All customer-linked vehicles available for quoting and claim initiation."
          meta={`${vehicles.length} total`}
        />

        {loading ? (
          <EmptyState title="Loading Vehicles" description="Collecting assigned vehicle records from the registry." />
        ) : vehicles.length === 0 ? (
          <EmptyState title="No Vehicles Found" description="Create a customer first, then attach their first vehicle record." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-700/60">
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">
                    Registration
                  </th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">
                    Customer
                  </th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">
                    Make
                  </th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">
                    Model
                  </th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">
                    Year
                  </th>
                  <th className="text-left px-4 py-3 text-xs text-slate-500 uppercase font-mono">
                    Type
                  </th>
                </tr>
              </thead>
              <tbody>
                {vehicles.map((vehicle) => (
                  <tr key={vehicle.id} className="border-b border-slate-700/30">
                    <td className="px-4 py-3 text-sm font-mono text-slate-200">
                      {vehicle.vehicleNumber}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-300">
                      <div className="space-y-1">
                        <p>{vehicle.user?.name || users.find((user) => user.id === vehicle.userId)?.name || vehicle.userId}</p>
                        <p className="text-[11px] font-mono uppercase tracking-[0.16em] text-slate-500">Owner ID {vehicle.userId}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-300">{vehicle.manufacturer}</td>
                    <td className="px-4 py-3 text-sm text-slate-300">{vehicle.model}</td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">{vehicle.year}</td>
                    <td className="px-4 py-3 text-sm font-mono text-slate-400">
                      {vehicle.vehicleType}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        isOpen={!!pendingReview}
        onClose={closePendingReview}
        title="Confirm Vehicle Assignment"
        size="lg"
      >
        {pendingReview && (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <div className="info-tile">
                <p className="info-kicker">Owner</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {users.find((user) => user.id === pendingReview.userId)?.name || pendingReview.userId}
                </p>
                <p className="info-caption">
                  {users.find((user) => user.id === pendingReview.userId)?.email || 'Customer selected'}
                </p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Registration</p>
                <p className="mt-2 text-sm font-mono text-slate-100">
                  {normalizeRegistrationNumber(pendingReview.vehicleNumber)}
                </p>
                <p className="info-caption">Normalized for claim and policy matching.</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Make / Model</p>
                <p className="mt-2 text-sm font-semibold text-slate-100">
                  {pendingReview.manufacturer} {pendingReview.model}
                </p>
                <p className="info-caption">Vehicle descriptor shown across the platform.</p>
              </div>
              <div className="info-tile">
                <p className="info-kicker">Classification</p>
                <div className="mt-2">
                  <StatusBadge status={pendingReview.vehicleType} />
                </div>
                <p className="info-caption">Model year {pendingReview.year}</p>
              </div>
            </div>

            <div className="notice-strip">
              <strong>Registry entry is immediate.</strong> The vehicle will appear in underwriting
              and claim flows as soon as this assignment is confirmed.
            </div>

            <div className="flex flex-col gap-3 border-t border-slate-700/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs font-mono text-slate-500">
                Confirm the owner and registration mapping before saving this vehicle record.
              </p>
              <div className="flex gap-3">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={closePendingReview}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={confirmCreateVehicle}
                  disabled={submitting}
                >
                  {submitting ? 'Saving...' : 'Confirm Vehicle'}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
