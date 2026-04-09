import React, { ReactNode, useEffect, useRef, useCallback } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  fetchNotificationsStart,
  fetchNotificationsSuccess,
  fetchNotificationsFailure,
} from '../slices/notificationsSlice';
import NotificationService from '../../services/NotificationService';

interface NotificationsProviderProps {
  children: ReactNode;
  pollingInterval?: number; // in milliseconds, default 30000 (30 seconds)
}

export const NotificationsProvider: React.FC<NotificationsProviderProps> = ({
  children,
  pollingInterval = 30000,
}) => {
  const dispatch = useAppDispatch();
  const walletAddress = useAppSelector(state => state.wallet.persist.account);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  const fetchNotifications = useCallback(async () => {
    // Only fetch if wallet is connected
    if (!walletAddress) {
      console.log('[NotificationsProvider] Skipping fetch - no wallet connected');
      return;
    }

    try {
      console.log('[NotificationsProvider] Fetching notifications...');
      dispatch(fetchNotificationsStart());
      const notifications = await NotificationService.getNotifications();
      console.log('[NotificationsProvider] Fetched notifications:', notifications.length);
      dispatch(fetchNotificationsSuccess(notifications));
    } catch (err: any) {
      console.error('[NotificationsProvider] Error fetching notifications:', err);

      // Parse error message
      let errorMessage = 'Failed to load notifications';
      if (err.status === 404 || err.message?.includes('offline')) {
        errorMessage = 'Server is currently offline';
      } else if (err.status === 401 || err.status === 403) {
        errorMessage = 'Authentication failed';
      } else if (err.status >= 500) {
        errorMessage = 'Server error';
      } else if (err.message) {
        errorMessage = err.message;
      }

      dispatch(fetchNotificationsFailure(errorMessage));
    }
  }, [dispatch, walletAddress]);

  // Initial fetch on mount
  useEffect(() => {
    console.log('[NotificationsProvider] Initializing...');
    fetchNotifications();
  }, [fetchNotifications]);

  // Set up periodic polling
  useEffect(() => {
    if (!walletAddress || pollingInterval <= 0) {
      console.log('[NotificationsProvider] Polling disabled - no wallet or invalid interval');
      return;
    }

    console.log(`[NotificationsProvider] Setting up polling every ${pollingInterval}ms`);

    // Set up interval for periodic fetching
    intervalRef.current = setInterval(() => {
      // Only poll if app is active
      if (appStateRef.current === 'active') {
        console.log('[NotificationsProvider] Polling for new notifications...');
        fetchNotifications();
      } else {
        console.log('[NotificationsProvider] App not active, skipping poll');
      }
    }, pollingInterval);

    // Cleanup interval on unmount
    return () => {
      if (intervalRef.current) {
        console.log('[NotificationsProvider] Clearing polling interval');
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [walletAddress, pollingInterval, fetchNotifications]);

  // Listen to app state changes (foreground/background)
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      console.log('[NotificationsProvider] App state changed:', nextAppState);
      appStateRef.current = nextAppState;

      // Fetch notifications when app comes to foreground
      if (nextAppState === 'active' && walletAddress) {
        console.log('[NotificationsProvider] App became active, fetching notifications...');
        fetchNotifications();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [walletAddress, fetchNotifications]);

  return <>{children}</>;
};
