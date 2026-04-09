/**
 * useRecentEarnings Hook
 * Custom hook for fetching and managing recent earnings data
 */

import { useState, useEffect, useCallback } from 'react';
import { DataTransactionService, DataTransaction } from '../../../services';

export type RecentEarning = {
  id: string;
  title: string;
  subtitle: string;
  amount: number;
};

type UseRecentEarningsResult = {
  earnings: RecentEarning[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
};

/**
 * Maps DataTransaction to RecentEarning display format
 */
const mapToRecentEarning = (transaction: DataTransaction): RecentEarning => ({
  id: transaction.id,
  title: transaction.datasetName || 'Data Transaction',
  subtitle: transaction.buyerName ? `Sell to: ${transaction.buyerName}` : 'Unknown Buyer',
  amount: transaction.amount,
});

/**
 * Hook to fetch and manage recent earnings
 * @param autoLoad - Whether to automatically load data on mount (default: true)
 */
export const useRecentEarnings = (autoLoad: boolean = true): UseRecentEarningsResult => {
  const [earnings, setEarnings] = useState<RecentEarning[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchEarnings = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      console.log('[useRecentEarnings] Fetching recent earnings...');
      const transactions = await DataTransactionService.getRecentActivity();
      console.log('[useRecentEarnings] Fetched transactions:', transactions);

      const mappedEarnings = transactions.map(mapToRecentEarning);
      setEarnings(mappedEarnings);
    } catch (err: any) {
      console.error('[useRecentEarnings] Error:', err);

      // Parse error message for better user feedback
      let errorMessage = 'Failed to load recent earnings';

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

  useEffect(() => {
    if (autoLoad) {
      fetchEarnings();
    }
  }, [autoLoad, fetchEarnings]);

  return {
    earnings,
    loading,
    error,
    refetch: fetchEarnings,
  };
};
