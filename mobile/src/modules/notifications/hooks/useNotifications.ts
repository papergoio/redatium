/**
 * useNotifications Hook
 * Custom hook for fetching and managing notifications with periodic polling
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import NotificationService, { Notification } from '../../../services/NotificationService';

type UseNotificationsResult = {
  notifications: Notification[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
};

/**
 * Hook to fetch and manage notifications with periodic background polling
 * @param autoLoad - Whether to automatically load data on mount (default: true)
 * @param pollingInterval - Polling interval in milliseconds (default: 30000 = 30 seconds)
 */
export const useNotifications = (
  autoLoad: boolean = true,
  pollingInterval: number = 30000
): UseNotificationsResult => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      console.log('[useNotifications] Fetching notifications...');
      const data = await NotificationService.getNotifications();
      console.log('[useNotifications] Fetched notifications:', data);

      setNotifications(data);
    } catch (err: any) {
      console.error('[useNotifications] Error:', err);

      // Parse error message for better user feedback
      let errorMessage = 'Failed to load notifications';

      if (err.status === 404 || err.message?.includes('offline')) {
        errorMessage = 'Server is currently offline. Please try again later.';
      } else if (err.status === 401 || err.status === 403) {
        errorMessage = 'Authentication failed. Please reconnect your wallet.';
      } else if (err.status >= 500) {
        errorMessage = 'Server error. Please try again later.';
      } else if (err.message) {
        errorMessage = err.message;
      }

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load on mount
  useEffect(() => {
    if (autoLoad) {
      fetchNotifications();
    }
  }, [autoLoad, fetchNotifications]);

  // Periodic polling
  useEffect(() => {
    if (autoLoad && pollingInterval > 0) {
      console.log(`[useNotifications] Setting up polling every ${pollingInterval}ms`);

      // Set up interval for periodic fetching
      intervalRef.current = setInterval(() => {
        console.log('[useNotifications] Polling for new notifications...');
        fetchNotifications();
      }, pollingInterval);

      // Cleanup interval on unmount
      return () => {
        if (intervalRef.current) {
          console.log('[useNotifications] Clearing polling interval');
          clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
      };
    }
  }, [autoLoad, pollingInterval, fetchNotifications]);

  return {
    notifications,
    loading,
    error,
    refetch: fetchNotifications,
  };
};
