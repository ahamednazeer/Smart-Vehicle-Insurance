'use client';

import React, { useEffect, useState } from 'react';
import { DataCard } from '@/components/DataCard';
import {
  Car,
  FileText,
  ClipboardText,
  ShieldCheck,
  Clock,
  Bell,
} from '@phosphor-icons/react';
import { api, Claim, Notification, Policy, User, Vehicle } from '@/lib/api';

export default function CustomerDashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [me, vehicleList, policyList, claimList, notificationList] =
          await Promise.all([
            api.getMe(),
            api.getVehicles(),
            api.getPolicies(),
            api.getClaims(),
            api.getNotifications(),
          ]);

        setUser(me);
        setVehicles(vehicleList);
        setPolicies(policyList);
        setClaims(claimList);
        setNotifications(notificationList.slice(0, 5));
      } catch (error) {
        console.error('Failed to load dashboard', error);
      }
    }

    loadDashboard();
  }, []);

  const activePolicies = policies.filter((policy) => policy.status === 'ACTIVE').length;
  const openClaims = claims.filter((claim) => !['REJECTED', 'COMPLETED'].includes(claim.status)).length;

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="bg-gradient-to-r from-blue-950/60 to-slate-900/60 border border-blue-800/40 rounded-sm p-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-blue-500/20">
            {user?.name?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div>
            <h1 className="text-2xl font-chivo font-bold uppercase tracking-wider">
              Welcome, {user?.name || 'Customer'}
            </h1>
            <p className="text-slate-400 text-sm font-mono mt-1">
              Policy and claims control center
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <DataCard title="Active Policies" value={activePolicies} icon={FileText} />
        <DataCard title="Registered Vehicles" value={vehicles.length} icon={Car} />
        <DataCard title="Open Claims" value={openClaims} icon={ClipboardText} />
        <DataCard
          title="Unread Alerts"
          value={notifications.filter((item) => !item.isRead).length}
          icon={Bell}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-slate-800/40 border border-slate-700/60 rounded-sm p-6">
          <h3 className="text-lg font-chivo font-bold uppercase tracking-wider mb-4">Recent Claims</h3>
          <div className="space-y-3">
            {claims.slice(0, 4).map((claim) => (
              <div
                key={claim.id}
                className="flex items-center justify-between p-3 bg-slate-900/60 border border-slate-700/40 rounded-sm"
              >
                <div>
                  <p className="text-sm font-mono text-slate-200">{claim.claimNumber}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(claim.accidentAt).toLocaleDateString()}
                  </p>
                </div>
                <span className="text-xs font-mono px-2 py-1 rounded border border-slate-700 text-slate-300">
                  {claim.status.replace('_', ' ')}
                </span>
              </div>
            ))}
            {claims.length === 0 && (
              <div className="text-center py-6 text-slate-500 text-sm font-mono">
                No claims yet
              </div>
            )}
          </div>
        </div>

        <div className="bg-slate-800/40 border border-slate-700/60 rounded-sm p-6">
          <h3 className="text-lg font-chivo font-bold uppercase tracking-wider mb-4">
            Notifications
          </h3>
          <div className="space-y-3">
            {notifications.map((notification) => (
              <div
                key={notification.id}
                className="flex items-start gap-3 p-3 bg-slate-900/50 rounded-sm border border-slate-700/40"
              >
                <Clock size={18} className="text-blue-400 mt-0.5" />
                <div>
                  <p className="text-sm text-slate-300">{notification.message}</p>
                  <p className="text-xs text-slate-500 font-mono mt-0.5">
                    {new Date(notification.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
            {notifications.length === 0 && (
              <div className="text-center py-6 text-slate-500 text-sm font-mono">
                No notifications yet
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-gradient-to-r from-purple-950/40 to-blue-950/40 border border-purple-800/30 rounded-sm p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-sm bg-purple-900/60 border border-purple-700/60 flex items-center justify-center flex-shrink-0">
            <ShieldCheck size={24} weight="duotone" className="text-purple-400" />
          </div>
          <div>
            <h3 className="text-lg font-chivo font-bold uppercase tracking-wider text-purple-300">
              Grok-Powered AI Claims
            </h3>
            <p className="text-slate-400 text-sm mt-1">
              Upload damage images and the AI pipeline generates severity and repair-cost estimates for faster staff decisions.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
