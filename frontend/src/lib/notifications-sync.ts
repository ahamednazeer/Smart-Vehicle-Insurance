import type { Notification } from './api';

export const NOTIFICATIONS_SYNC_EVENT = 'smart-vehicle-insurance:notifications-sync';

export interface NotificationsSyncDetail {
  notifications: Notification[];
  syncedAt: string;
}

export function broadcastNotificationsSync(detail: NotificationsSyncDetail): void {
  if (typeof window === 'undefined') {
    return;
  }

  window.dispatchEvent(
    new CustomEvent<NotificationsSyncDetail>(NOTIFICATIONS_SYNC_EVENT, {
      detail,
    }),
  );
}
