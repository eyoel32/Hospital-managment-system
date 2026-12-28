import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { notificationsApi } from '../api/notifications.api';

function getSocketOrigin() {
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
  try {
    return new URL(apiUrl).origin;
  } catch {
    return 'http://localhost:5000';
  }
}

const DASHBOARD_EVENT_KEYS = {
  patient_created: [
    ['dashboard'],
    ['admin', 'department-overview'],
    ['admin', 'reports'],
    ['patients'],
    ['admin', 'patients'],
    ['admin', 'recent-activities'],
  ],
  appointment_created: [
    ['dashboard'],
    ['admin', 'department-overview'],
    ['admin', 'reports'],
    ['appointments'],
    ['admin', 'recent-activities'],
  ],
  appointment_updated: [
    ['dashboard'],
    ['admin', 'department-overview'],
    ['admin', 'reports'],
    ['appointments'],
    ['admin', 'recent-activities'],
  ],
  appointment_cancelled: [
    ['dashboard'],
    ['admin', 'department-overview'],
    ['admin', 'reports'],
    ['appointments'],
    ['admin', 'recent-activities'],
  ],
  invoice_created: [
    ['dashboard'],
    ['admin', 'financial-performance'],
    ['admin', 'department-overview'],
    ['admin', 'reports'],
    ['invoices'],
    ['cashier', 'invoices'],
    ['admin', 'recent-activities'],
  ],
  payment_recorded: [
    ['dashboard'],
    ['admin', 'financial-performance'],
    ['admin', 'department-overview'],
    ['admin', 'reports'],
    ['invoices'],
    ['cashier', 'invoices'],
    ['payments'],
    ['admin', 'recent-activities'],
  ],
  doctor_created: [
    ['dashboard'],
    ['doctors'],
    ['admin', 'reports'],
    ['admin', 'recent-activities'],
  ],
  doctor_updated: [
    ['dashboard'],
    ['doctors'],
    ['admin', 'reports'],
    ['admin', 'recent-activities'],
  ],
};

const NOTIFICATION_EVENT_KEYS = {
  INVOICE_UNPAID: [
    ['cashier', 'invoices'],
    ['invoices'],
    ['dashboard'],
    ['admin', 'department-overview'],
  ],
  LAB_REQUEST_PAID: [
    ['lab-requests'],
    ['dashboard'],
    ['admin', 'department-overview'],
  ],
  PHARMACY_ORDER_PAID: [
    ['prescriptions'],
    ['doctor', 'prescriptions'],
    ['dispensings'],
    ['dashboard'],
    ['admin', 'department-overview'],
  ],
  PHARMACY_UNAVAILABLE_REPORT: [
    ['pharmacy', 'unavailable-reports'],
    ['admin', 'attention'],
    ['admin', 'department-overview'],
  ],
  FOLLOW_UP_REQUESTED: [
    ['reception', 'follow-ups'],
    ['doctor', 'follow-ups'],
    ['dashboard'],
    ['admin', 'department-overview'],
  ],
  FOLLOW_UP_SCHEDULED: [
    ['reception', 'follow-ups'],
    ['doctor', 'follow-ups'],
    ['appointments'],
    ['dashboard'],
    ['admin', 'department-overview'],
  ],
};

const RECONNECT_KEYS = [
  ['notifications'],
  ['dashboard'],
  ['admin', 'financial-performance'],
  ['admin', 'department-overview'],
  ['admin', 'reports'],
  ['admin', 'recent-activities'],
  ['admin', 'attention'],
  ['reception', 'follow-ups'],
  ['doctor', 'follow-ups'],
  ['cashier', 'invoices'],
  ['invoices'],
  ['lab-requests'],
  ['prescriptions'],
  ['doctor', 'prescriptions'],
  ['pharmacy', 'unavailable-reports'],
  ['dispensings'],
];

const FALLBACK_DASHBOARD_KEYS = [
  ['dashboard'],
  ['admin', 'department-overview'],
  ['admin', 'recent-activities'],
];

export function useReceptionNotifications(enabled) {
  const queryClient = useQueryClient();
  const hasConnectedOnceRef = useRef(false);

  const query = useQuery({
    queryKey: ['notifications'],
    queryFn: notificationsApi.list,
    enabled,
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    if (!enabled) {
      hasConnectedOnceRef.current = false;
      return;
    }

    const socket = io(getSocketOrigin(), {
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });

    // Coalesce rapid bursts of socket events into a single deduplicated invalidation pass
    let flushTimer = null;
    const pendingKeys = new Map();

    const scheduleInvalidation = (keys = []) => {
      for (const key of keys) {
        pendingKeys.set(JSON.stringify(key), key);
      }
      if (flushTimer) return;
      flushTimer = setTimeout(() => {
        const toInvalidate = Array.from(pendingKeys.values());
        pendingKeys.clear();
        flushTimer = null;
        for (const queryKey of toInvalidate) {
          queryClient.invalidateQueries({ queryKey, refetchType: 'active' });
        }
      }, 250);
    };

    const handleConnectError = (err) => {
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('authentication') || msg.includes('token') || msg.includes('inactive')) {
        socket.disconnect();
      }
    };

    const handleConnect = () => {
      if (hasConnectedOnceRef.current) {
        scheduleInvalidation(RECONNECT_KEYS);
      }
      hasConnectedOnceRef.current = true;
    };

    const handleDashboardUpdate = (payload) => {
      const targetKeys =
        (payload?.type && DASHBOARD_EVENT_KEYS[payload.type]) || FALLBACK_DASHBOARD_KEYS;
      scheduleInvalidation(targetKeys);
    };

    const handleNewNotification = (incoming) => {
      if (!incoming?._id) return;

      queryClient.setQueryData(['notifications'], (prev) => {
        const existingList = prev?.notifications || [];
        const alreadyExists = existingList.some(
          (item) => String(item._id) === String(incoming._id)
        );
        if (alreadyExists) return prev;

        return {
          notifications: [incoming, ...existingList],
          unreadCount: (prev?.unreadCount || 0) + (incoming.isRead ? 0 : 1),
        };
      });

      const targetKeys =
        (incoming.type && NOTIFICATION_EVENT_KEYS[incoming.type]) || [
          ['reception', 'follow-ups'],
          ['doctor', 'follow-ups'],
          ['dashboard'],
        ];
      scheduleInvalidation(targetKeys);
    };

    socket.on('connect', handleConnect);
    socket.on('connect_error', handleConnectError);
    socket.on('notification:new', handleNewNotification);
    socket.on('dashboard:update', handleDashboardUpdate);

    return () => {
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      pendingKeys.clear();
      socket.off('connect', handleConnect);
      socket.off('connect_error', handleConnectError);
      socket.off('notification:new', handleNewNotification);
      socket.off('dashboard:update', handleDashboardUpdate);
      socket.disconnect();
    };
  }, [enabled, queryClient]);

  const markReadMutation = useMutation({
    mutationFn: notificationsApi.markAsRead,
    onSuccess: (res, id) => {
      queryClient.setQueryData(['notifications'], (prev) => {
        if (!prev) return prev;
        return {
          notifications: prev.notifications.map((n) =>
            String(n._id) === String(id) ? { ...n, isRead: true } : n
          ),
          unreadCount:
            typeof res?.unreadCount === 'number'
              ? res.unreadCount
              : Math.max(0, (prev.unreadCount || 0) - 1),
        };
      });
    },
  });

  const markAllReadMutation = useMutation({
    mutationFn: notificationsApi.markAllAsRead,
    onSuccess: () => {
      queryClient.setQueryData(['notifications'], (prev) => {
        if (!prev) return prev;
        return {
          notifications: prev.notifications.map((n) => ({ ...n, isRead: true })),
          unreadCount: 0,
        };
      });
    },
  });

  return {
    notifications: query.data?.notifications || [],
    unreadCount: query.data?.unreadCount || 0,
    isLoading: query.isLoading,
    markAsRead: markReadMutation.mutateAsync,
    markAllAsRead: markAllReadMutation.mutateAsync,
    isMarkingAll: markAllReadMutation.isPending,
  };
}
