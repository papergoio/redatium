/**
 * useDataWallet Hook
 * Custom hook for fetching and managing data wallet items
 */

import { useState, useEffect, useCallback } from 'react';
import { DatasetService } from '../../../services';
import { DataWalletItem } from '../entities/DataWalletItem';

type UseDataWalletResult = {
  walletItems: DataWalletItem[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
};

/**
 * Hook to fetch and manage data wallet items
 * @param autoLoad - Whether to automatically load data on mount (default: true)
 */
export const useDataWallet = (autoLoad: boolean = true): UseDataWalletResult => {
  const [walletItems, setWalletItems] = useState<DataWalletItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchWalletItems = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      console.log('[useDataWallet] Fetching data wallet items...');
      const items = await DatasetService.getDataWalletItems();
      console.log('[useDataWallet] Fetched items:', items);
      setWalletItems(items);
    } catch (err: any) {
      console.error('[useDataWallet] Error:', err);

      // Parse error message for better user feedback
      let errorMessage = 'Failed to load data wallet';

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
      fetchWalletItems();
    }
  }, [autoLoad, fetchWalletItems]);

  return {
    walletItems,
    loading,
    error,
    refetch: fetchWalletItems,
  };
};
