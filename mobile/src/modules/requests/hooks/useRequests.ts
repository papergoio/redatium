/**
 * useRequests Hook
 * Custom hook for fetching and managing data sharing requests
 */

import {useState, useEffect, useCallback} from 'react';
import DataSharingRequestService, {
  DataSharingRequest,
} from '../../../services/DataSharingRequestService';
import {useWalletContext} from '../../../wallet/WalletProvider';
import {useAppSelector, useAppDispatch} from '../../../core/store/hooks';
import {
  addProcessingRequest,
  removeProcessingRequest,
  clearExpiredRequests,
  selectRequestProcessingState,
} from '../slices';

type RequestStatus = 'pending' | 'approved' | 'rejected';

type UseRequestsResult = {
  requests: DataSharingRequest[];
  loading: boolean;
  error: string | null;
  txLoading: boolean;
  txHash: string | null;
  refetch: () => Promise<void>;
  approveRequest: (requestId: string) => Promise<void>;
  rejectRequest: (requestId: string) => Promise<void>;
  getRequestsByStatus: (status: RequestStatus) => DataSharingRequest[];
  getRequestProcessingState: (requestId: string) => {
    action: string;
    transactionHash: string;
    timeRemainingSeconds: number;
    expiresAt: number;
  } | null;
};

/**
 * Hook to fetch and manage data sharing requests
 * @param autoLoad - Whether to automatically load data on mount (default: true)
 */
export const useRequests = (autoLoad: boolean = true): UseRequestsResult => {
  const [requests, setRequests] = useState<DataSharingRequest[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [txLoading, setTxLoading] = useState<boolean>(false);
  const [txHash, setTxHash] = useState<string | null>(null);

  // Get dispatch for Redux actions
  const dispatch = useAppDispatch();

  // Get MetaMask service for blockchain transactions
  const {service: metaMaskService} = useWalletContext();

  // Get wallet address from Redux store
  const walletAddress = useAppSelector(
    state => state.wallet.persist.account,
  );

  // Clear expired processing requests on mount
  useEffect(() => {
    dispatch(clearExpiredRequests());
  }, [dispatch]);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      console.log('[useRequests] Fetching data sharing requests...');
      const data = await DataSharingRequestService.getAllRequests({
        pageLimit: 100,
        pageOffset: 0,
        sortField: 'Created',
        sortOrder: 'desc',
      });

      console.log('[useRequests] Fetched requests:', data.length);
      setRequests(data || []);

      // If data is empty array from error, clear any previous data but don't show error
      // The service logs the actual error, we just show empty state
    } catch (err: any) {
      console.error('[useRequests] Error:', err);

      // Parse error message for better user feedback
      let errorMessage = 'Failed to load requests';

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
      setRequests([]); // Set empty array on error
    } finally {
      setLoading(false);
    }
  }, []);

  const approveRequest = useCallback(
    async (requestId: string) => {
      // Check if wallet is connected
      if (!walletAddress) {
        setError('Wallet address not found. Please reconnect your wallet.');
        return;
      }

      setTxLoading(true);
      setError(null);
      setTxHash(null);

      try {
        console.log('[useRequests] Approving request on blockchain:', requestId);

        const result = await DataSharingRequestService.approveRequest(
          requestId,
          metaMaskService,
          walletAddress,
        );

        if (result.success) {
          console.log(
            '[useRequests] Request approved successfully:',
            result.transactionHash,
          );
          setTxHash(result.transactionHash);

          // Add to processing state (2-minute lock)
          dispatch(
            addProcessingRequest({
              requestId,
              transactionHash: result.transactionHash,
              action: 'approved',
            }),
          );

          // Refresh requests after approval to get updated status from backend
          await fetchRequests();
        } else {
          // Handle blockchain error
          console.error('[useRequests] Blockchain error:', result.error);

          // User-friendly error messages
          if (result.error.includes('rejected')) {
            setError('Transaction was cancelled. Please try again.');
          } else if (result.error.includes('insufficient')) {
            setError('Insufficient ETH for gas fees. Please add funds to your wallet.');
          } else {
            setError(result.error || 'Failed to approve request. Please try again.');
          }
        }
      } catch (err: any) {
        console.error('[useRequests] Error approving request:', err);
        setError('Failed to approve request. Please try again.');
      } finally {
        setTxLoading(false);
      }
    },
    [metaMaskService, walletAddress, fetchRequests, dispatch],
  );

  const rejectRequest = useCallback(
    async (requestId: string) => {
      // Check if wallet is connected
      if (!walletAddress) {
        setError('Wallet address not found. Please reconnect your wallet.');
        return;
      }

      setTxLoading(true);
      setError(null);
      setTxHash(null);

      try {
        console.log('[useRequests] Rejecting request on blockchain:', requestId);

        const result = await DataSharingRequestService.rejectRequest(
          requestId,
          metaMaskService,
          walletAddress,
        );

        if (result.success) {
          console.log(
            '[useRequests] Request rejected successfully:',
            result.transactionHash,
          );
          setTxHash(result.transactionHash);

          // Add to processing state (2-minute lock)
          dispatch(
            addProcessingRequest({
              requestId,
              transactionHash: result.transactionHash,
              action: 'rejected',
            }),
          );

          // Refresh requests after rejection to get updated status from backend
          await fetchRequests();
        } else {
          // Handle blockchain error
          console.error('[useRequests] Blockchain error:', result.error);

          // User-friendly error messages
          if (result.error.includes('rejected')) {
            setError('Transaction was cancelled. Please try again.');
          } else if (result.error.includes('insufficient')) {
            setError('Insufficient ETH for gas fees. Please add funds to your wallet.');
          } else {
            setError(result.error || 'Failed to reject request. Please try again.');
          }
        }
      } catch (err: any) {
        console.error('[useRequests] Error rejecting request:', err);
        setError('Failed to reject request. Please try again.');
      } finally {
        setTxLoading(false);
      }
    },
    [metaMaskService, walletAddress, fetchRequests, dispatch],
  );

  const getRequestsByStatus = useCallback((status: RequestStatus): DataSharingRequest[] => {
    return DataSharingRequestService.filterByStatus(requests, status);
  }, [requests]);

  // Get all processing requests from Redux
  const processingRequestsMap = useAppSelector(state => state.requests.processingRequests);

  // Get processing state for a specific request
  const getRequestProcessingState = useCallback(
    (requestId: string) => {
      const processingRequest = processingRequestsMap[requestId];
      if (!processingRequest) {
        return null;
      }

      // Check if expired
      const now = Date.now();
      if (processingRequest.expiresAt <= now) {
        return null;
      }

      // Calculate time remaining in seconds
      const timeRemainingMs = processingRequest.expiresAt - now;
      const timeRemainingSeconds = Math.ceil(timeRemainingMs / 1000);

      return {
        action: processingRequest.action,
        transactionHash: processingRequest.transactionHash,
        timeRemainingSeconds,
        expiresAt: processingRequest.expiresAt,
      };
    },
    [processingRequestsMap],
  );

  // Poll backend while there are processing requests to detect confirmation early
  useEffect(() => {
    const processingIds = Object.keys(processingRequestsMap).filter(id => {
      const req = processingRequestsMap[id];
      return req && req.expiresAt > Date.now();
    });

    if (processingIds.length === 0) return;

    const interval = setInterval(async () => {
      try {
        const data = await DataSharingRequestService.getAllRequests({
          pageLimit: 100,
          pageOffset: 0,
          sortField: 'Created',
          sortOrder: 'desc',
        });

        if (data && data.length > 0) {
          // Check if any processing request has been confirmed by the backend
          for (const id of processingIds) {
            const processingReq = processingRequestsMap[id];
            if (!processingReq) continue;

            const backendReq = data.find((r: DataSharingRequest) => r.id === id);
            if (backendReq) {
              const expectedStatus = processingReq.action === 'approved' ? 'approved' : 'denied';
              if (backendReq.status === expectedStatus) {
                console.log(`[useRequests] Polling detected ${expectedStatus} status for request ${id}`);
                dispatch(removeProcessingRequest(id));
              }
            }
          }

          setRequests(data);
        }
      } catch (err) {
        // ignore polling errors
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [processingRequestsMap, dispatch]);

  useEffect(() => {
    if (autoLoad) {
      fetchRequests();
    }
  }, [autoLoad, fetchRequests]);

  return {
    requests,
    loading,
    error,
    txLoading,
    txHash,
    refetch: fetchRequests,
    approveRequest,
    rejectRequest,
    getRequestsByStatus,
    getRequestProcessingState,
  };
};
