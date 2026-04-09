/**
 * React hooks for Health Connect integration
 */

import { useState, useEffect, useCallback } from 'react';
import HealthConnectService, {
  HealthRecordType,
} from './HealthConnectService';
import { SdkAvailabilityStatus } from 'react-native-health-connect';

export interface HealthConnectState {
  isAvailable: boolean;
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;
  status: typeof SdkAvailabilityStatus[keyof typeof SdkAvailabilityStatus] | null;
}

/**
 * Hook to manage Health Connect initialization and availability
 */
export function useHealthConnect() {
  const [state, setState] = useState<HealthConnectState>({
    isAvailable: false,
    isInitialized: false,
    isLoading: true,
    error: null,
    status: null,
  });

  useEffect(() => {
    initializeHealthConnect();
  }, []);

  const initializeHealthConnect = async () => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // Check availability
      const availabilityResult = await HealthConnectService.checkAvailability();

      if (!availabilityResult.success || !availabilityResult.data) {
        setState({
          isAvailable: false,
          isInitialized: false,
          isLoading: false,
          error: availabilityResult.error || 'Health Connect not available',
          status: null,
        });
        return;
      }

      const { available, status } = availabilityResult.data;

      // Initialize if available
      if (available) {
        const initResult = await HealthConnectService.initializeHealthConnect();

        setState({
          isAvailable: true,
          isInitialized: initResult.success,
          isLoading: false,
          error: initResult.success ? null : (initResult.error || 'Initialization failed'),
          status,
        });
      } else {
        // Handle different unavailability statuses
        let errorMessage = 'Health Connect is not available on this device';

        if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE ||
            status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
          errorMessage = 'Please install Health Connect from the Play Store (required for Android 13 and lower)';
        }

        setState({
          isAvailable: false,
          isInitialized: false,
          isLoading: false,
          error: errorMessage,
          status,
        });
      }
    } catch (error) {
      setState({
        isAvailable: false,
        isInitialized: false,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        status: null,
      });
    }
  };

  const requestPermissions = useCallback(async (recordTypes: HealthRecordType[]) => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      const result = await HealthConnectService.requestHealthPermissions(recordTypes);

      setState(prev => ({
        ...prev,
        isLoading: false,
        error: result.success ? null : (result.error || 'Permission request failed'),
      }));

      return result.data || false;
    } catch (error) {
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      }));
      return false;
    }
  }, []);

  const openSettings = useCallback(async () => {
    await HealthConnectService.openSettings();
  }, []);

  const openPlayStore = useCallback(async () => {
    await HealthConnectService.openPlayStoreForHealthConnect();
  }, []);

  return {
    ...state,
    requestPermissions,
    openSettings,
    openPlayStore,
    refresh: initializeHealthConnect,
  };
}

/**
 * Hook to fetch health data for a specific type and time range
 */
export function useHealthData<T = any>(
  recordType: HealthRecordType,
  startTime: string,
  endTime: string,
  enabled: boolean = true
) {
  const [data, setData] = useState<T[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!enabled) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await HealthConnectService.readHealthRecords<T>(
        recordType,
        {
          operator: 'between',
          startTime,
          endTime,
        }
      );

      if (result.success) {
        setData(result.data || []);
      } else {
        setError(result.error || 'Failed to fetch data');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  }, [recordType, startTime, endTime, enabled]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return {
    data,
    isLoading,
    error,
    refetch: fetchData,
  };
}

/**
 * Hook to get today's health summary
 */
export function useTodaysHealthSummary(enabled: boolean = true) {
  const [summary, setSummary] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    if (!enabled) return;

    setIsLoading(true);
    setError(null);

    try {
      const result = await HealthConnectService.getTodaysSummary();
      setSummary(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (enabled) {
      fetchSummary();
    }
  }, [fetchSummary, enabled]);

  return {
    summary,
    isLoading,
    error,
    refetch: fetchSummary,
  };
}

/**
 * Hook to get weekly health summary
 */
export function useWeeklyHealthSummary() {
  const [summary, setSummary] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await HealthConnectService.getWeeklySummary();
      setSummary(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  return {
    summary,
    isLoading,
    error,
    refetch: fetchSummary,
  };
}

/**
 * Hook to get steps data
 */
export function useStepsData(startTime: string, endTime: string) {
  const [steps, setSteps] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSteps = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await HealthConnectService.getSteps(startTime, endTime);

      if (result.success) {
        setSteps(result.data || []);
      } else {
        setError(result.error || 'Failed to fetch steps');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  }, [startTime, endTime]);

  useEffect(() => {
    fetchSteps();
  }, [fetchSteps]);

  return {
    steps,
    isLoading,
    error,
    refetch: fetchSteps,
  };
}

/**
 * Hook to get heart rate data
 */
export function useHeartRateData(startTime: string, endTime: string) {
  const [heartRate, setHeartRate] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchHeartRate = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = await HealthConnectService.getHeartRate(startTime, endTime);

      if (result.success) {
        setHeartRate(result.data || []);
      } else {
        setError(result.error || 'Failed to fetch heart rate');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsLoading(false);
    }
  }, [startTime, endTime]);

  useEffect(() => {
    fetchHeartRate();
  }, [fetchHeartRate]);

  return {
    heartRate,
    isLoading,
    error,
    refetch: fetchHeartRate,
  };
}
