'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DataCard } from '@/components/DataCard';
import { EmptyState } from '@/components/EmptyState';
import { PageIntro } from '@/components/PageIntro';
import { PanelHeader } from '@/components/PanelHeader';
import { StatusBadge } from '@/components/StatusBadge';
import {
  NOTIFICATIONS_SYNC_EVENT,
  type NotificationsSyncDetail,
  broadcastNotificationsSync,
} from '@/lib/notifications-sync';
import {
  Car,
  FileText,
  ClipboardText,
  ShieldCheck,
  Clock,
  Bell,
} from '@phosphor-icons/react';
import { api, Claim, Notification, Policy, User, Vehicle } from '@/lib/api';

const DASHBOARD_AUTO_REFRESH_MS = 5000;
const CUSTOMER_AUTO_REFRESH_STATUSES: Claim['status'][] = [
  'CREATED',
  'AI_PROCESSING',
  'AI_COMPLETED',
  'STAFF_REVIEW',
  'APPROVED',
  'BANK_DETAILS_PENDING',
  'BANK_DETAILS_SUBMITTED',
];

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleString();
}

export default function CustomerDashboard() {
  const [user, setUser] = useState<User | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [markingNotificationId, setMarkingNotificationId] = useState<number | null>(null);
  const backgroundRefreshInFlight = useRef(false);

  const loadDashboard = useCallback(async (options?: { background?: boolean }) => {
    const background = options?.background ?? false;
    if (background && backgroundRefreshInFlight.current) {
      return;
    }

    try {
      if (background) {
        backgroundRefreshInFlight.current = true;
        setIsRefreshing(true);
      }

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
      setNotifications(notificationList);
      const syncedAt = new Date().toISOString();
      setLastSyncedAt(syncedAt);
      broadcastNotificationsSync({
        notifications: notificationList,
        syncedAt,
      });
    } catch (error) {
      console.error('Failed to load dashboard', error);
    } finally {
      if (background) {
        backgroundRefreshInFlight.current = false;
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const activePolicies = policies.filter((policy) => policy.status === 'ACTIVE').length;
  const openClaims = claims.filter(
    (claim) => !['REJECTED', 'COMPLETED'].includes(claim.status),
  ).length;
  const unreadAlerts = notifications.filter((item) => !item.isRead).length;
  const shouldAutoRefresh = useMemo(
    () => claims.some((claim) => CUSTOMER_AUTO_REFRESH_STATUSES.includes(claim.status)),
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

      void loadDashboard({ background: true });
    }, DASHBOARD_AUTO_REFRESH_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [loadDashboard, shouldAutoRefresh]);

  useEffect(() => {
    const handleNotificationsSync = (event: Event) => {
      const detail = (event as CustomEvent<NotificationsSyncDetail>).detail;
      setNotifications(detail.notifications);
    };

    window.addEventListener(NOTIFICATIONS_SYNC_EVENT, handleNotificationsSync as EventListener);
    return () => {
      window.removeEventListener(
        NOTIFICATIONS_SYNC_EVENT,
        handleNotificationsSync as EventListener,
      );
    };
  }, []);

  const recentNotifications = notifications.slice(0, 5);

  const handleMarkNotificationRead = useCallback(
    async (notificationId: number) => {
      setMarkingNotificationId(notificationId);
      try {
        await api.markNotificationRead(notificationId);
        const nextNotifications = notifications.map((notification) =>
          notification.id === notificationId
            ? { ...notification, isRead: true }
            : notification,
        );
        setNotifications(nextNotifications);
        broadcastNotificationsSync({
          notifications: nextNotifications,
          syncedAt: new Date().toISOString(),
        });
      } catch (error) {
        console.error('Failed to mark notification as read', error);
      } finally {
        setMarkingNotificationId(null);
      }
    },
    [notifications],
  );

  return (
    <div className="space-y-6 animate-slide-up">
      <PageIntro
        eyebrow="Customer Desk"
        title={`Welcome, ${user?.name || 'Customer'}`}
        description="Track policies, monitor claims, and stay on top of every insurer update from one streamlined dashboard."
        meta={
          <div className="space-y-1">
            <div>{activePolicies} active policies</div>
            <div className="text-[10px] tracking-normal normal-case text-slate-500">
              {isRefreshing
                ? 'Syncing dashboard...'
                : shouldAutoRefresh
                  ? 'Auto-sync every 5s'
                  : 'Sync idle'}
              {lastSyncedAt ? ` • ${formatDate(lastSyncedAt)}` : ''}
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <DataCard title="Active Policies" value={activePolicies} icon={FileText} />
        <DataCard title="Registered Vehicles" value={vehicles.length} icon={Car} />
        <DataCard title="Open Claims" value={openClaims} icon={ClipboardText} />
        <DataCard
          title="Unread Alerts"
          value={unreadAlerts}
          icon={Bell}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-0 overflow-hidden">
          <PanelHeader
            title="Recent Claims"
            description="Claims currently moving through AI analysis and staff settlement."
            meta={`${claims.length} total`}
          />
          <div className="p-5 space-y-3">
            {claims.slice(0, 4).map((claim) => (
              <div
                key={claim.id}
                className="surface-panel flex items-center justify-between gap-4"
              >
                <div>
                  <p className="text-sm font-mono text-slate-200">{claim.claimNumber}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(claim.accidentAt).toLocaleDateString()}
                  </p>
                </div>
                <StatusBadge status={claim.status} />
              </div>
            ))}
            {claims.length === 0 && (
              <EmptyState
                title="No Claims Yet"
                description="When you submit a claim, its progress will appear here."
              />
            )}
          </div>
        </div>

        <div className="card p-0 overflow-hidden">
          <PanelHeader
            title="Notifications"
            description="Recent insurer alerts, claim updates, and system messages."
            meta={`${notifications.filter((item) => !item.isRead).length} unread`}
          />
          <div className="p-5 space-y-3">
            {recentNotifications.map((notification) => (
              <div
                key={notification.id}
                className="surface-panel flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <Clock size={18} className="text-blue-400 mt-0.5" />
                  <div>
                    <p className="text-sm text-slate-300">{notification.message}</p>
                    <p className="text-xs text-slate-500 font-mono mt-1">
                      {new Date(notification.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
                {notification.isRead ? (
                  <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-slate-500">
                    Read
                  </span>
                ) : (
                  <button
                    type="button"
                    className="btn-secondary !px-3 !py-1.5 !text-[10px]"
                    onClick={() => handleMarkNotificationRead(notification.id)}
                    disabled={markingNotificationId === notification.id}
                  >
                    {markingNotificationId === notification.id ? 'Saving...' : 'Mark Read'}
                  </button>
                )}
              </div>
            ))}
            {notifications.length === 0 && (
              <EmptyState
                title="No Notifications"
                description="Important account and claim updates will surface here."
              />
            )}
          </div>
        </div>
      </div>

      <div className="card p-6">
        <div className="flex items-start gap-4">
          <div className="surface-panel flex h-12 w-12 items-center justify-center p-0 flex-shrink-0">
            <ShieldCheck size={24} weight="duotone" className="text-cyan-300" />
          </div>
          <div>
            <h3 className="text-lg font-chivo font-bold uppercase tracking-wider text-cyan-200">
              AI Claims Pipeline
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
