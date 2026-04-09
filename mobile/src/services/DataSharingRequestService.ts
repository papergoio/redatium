import httpClient from './BaseService';
import BlockchainService from './BlockchainService';
import type WalletConnectService from '../wallet/WalletConnectService';
import type {BlockchainResult, BlockchainError} from './BlockchainService';
import AsyncStorage from '@react-native-async-storage/async-storage';

type ApiResponse<T> = {
  payload: T;
  exception: {
    description: string;
  } | null;
};

export type DataSharingRequest = {
  id: string;
  requestorId: string;
  ownerId: string;
  datasetId: string;
  status: string;
  purpose?: string;
  created: string;
  modified: string;
  requestorName?: string;
  ownerName?: string;
  ownerUsername?: string;
  datasetName?: string;
  datasetType?: string;
  transferStatus?: string;
  price?: number;
  requestorUsername?: string;
  escrowSecret?: string;
  escrowState?: string;
  escrowTxHash?: string;
  claimTxHash?: string;
};

export type ListRequestsParams = {
  pageLimit?: number;
  pageOffset?: number;
  sortField?: string;
  sortOrder?: 'asc' | 'desc';
  status?: string;
  ownerId?: string;
  requestorId?: string;
};

type ListRequestsResponse = {
  data: DataSharingRequest[];
  metadata: {
    total: number;
    pageLimit: number;
    pageOffset: number;
  };
};

export type CreateRequestData = {
  requestorId: string;
  ownerId: string;
  datasetId: string;
  purpose?: string;
};

/**
 * Data Sharing Request Service
 * Functional API service for data sharing requests
 */

const createDataSharingRequestService = () => {
  let requestsCache: DataSharingRequest[] | null = null;

  /**
   * Store escrow secret in AsyncStorage keyed by requestId
   */
  const storeSecret = async (requestId: string, secret: Buffer): Promise<void> => {
    await AsyncStorage.setItem(`escrow_secret_${requestId}`, secret.toString('hex'));
  };

  /**
   * Retrieve stored escrow secret for a requestId
   */
  const getStoredSecret = async (requestId: string): Promise<Buffer | null> => {
    const hex = await AsyncStorage.getItem(`escrow_secret_${requestId}`);
    if (!hex) return null;
    return Buffer.from(hex, 'hex');
  };

  /**
   * Remove stored escrow secret for a requestId
   */
  const clearStoredSecret = async (requestId: string): Promise<void> => {
    await AsyncStorage.removeItem(`escrow_secret_${requestId}`);
  };

  const handleResponse = <T>(response: ApiResponse<T>, errorMsg: string): T => {
    if (response.exception) {
      console.error(`[DataSharingRequestService] ${errorMsg}:`, response.exception);
      throw new Error(response.exception.description || errorMsg);
    }
    return response.payload;
  };

  const getAllRequests = async (params: ListRequestsParams = {}): Promise<DataSharingRequest[]> => {
    try {
      const requestBody = {
        header: {},
        payload: {
          pageLimit: params.pageLimit || 20,
          pageOffset: params.pageOffset || 0,
          sortField: params.sortField || 'Created',
          sortOrder: params.sortOrder || 'desc',
          status: params.status || null,
          ownerId: params.ownerId || null,
          requestorId: params.requestorId || null,
        },
      };

      console.log('[DataSharingRequestService] Fetching requests with body:', JSON.stringify(requestBody, null, 2));

      const response = await httpClient.post<ApiResponse<ListRequestsResponse>>(
        '/request/list',
        requestBody
      );

      const data = handleResponse(response, 'Failed to fetch data sharing requests');
      requestsCache = data?.data || [];

      console.log('[DataSharingRequestService] Fetched', requestsCache.length, 'requests');

      return requestsCache;
    } catch (error) {
      console.error('[DataSharingRequestService] Error fetching requests:', error);
      // Don't throw - return empty array to prevent app crash
      return [];
    }
  };

  const respondToRequest = async (
    requestId: string,
    status: string
  ): Promise<DataSharingRequest> => {
    try {
      const requestBody = {
        header: {},
        payload: {
          id: requestId,
          status,
        },
      };

      const response = await httpClient.post<ApiResponse<DataSharingRequest>>(
        '/request/respond',
        requestBody
      );

      return handleResponse(response, 'Failed to respond to request');
    } catch (error) {
      console.error('Error responding to request:', error);
      throw error;
    }
  };

  /**
   * Approve multiple requests on blockchain
   * @param requestIds - Array of request IDs to approve
   * @param metaMaskService - MetaMask service instance
   * @param ownerId - Owner's wallet address
   * @returns Array of blockchain transaction results
   */
  const approveMultipleRequests = async (
    requestIds: string[],
    metaMaskService: WalletConnectService,
    ownerId: string,
  ): Promise<(BlockchainResult | BlockchainError)[]> => {
    try {
      const promises = requestIds.map((id) => approveRequest(id, metaMaskService, ownerId));
      const results = await Promise.allSettled(promises);

      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          console.error(`Failed to approve request ${requestIds[index]}:`, result.reason);
        }
      });

      return results
        .filter((r): r is PromiseFulfilledResult<BlockchainResult | BlockchainError> => r.status === 'fulfilled')
        .map((r) => r.value);
    } catch (error) {
      console.error('Error approving multiple requests:', error);
      throw error;
    }
  };

  const createRequest = async (requestData: CreateRequestData): Promise<DataSharingRequest> => {
    try {
      const requestBody = {
        header: {},
        payload: {
          requestorId: requestData.requestorId,
          ownerId: requestData.ownerId,
          datasetId: requestData.datasetId,
          purpose: requestData.purpose || '',
        },
      };

      const response = await httpClient.post<ApiResponse<DataSharingRequest>>(
        '/request/create',
        requestBody
      );

      return handleResponse(response, 'Failed to create request');
    } catch (error) {
      console.error('Error creating request:', error);
      throw error;
    }
  };

  const getRequestById = async (requestId: string): Promise<DataSharingRequest> => {
    try {
      const response = await httpClient.get<ApiResponse<DataSharingRequest>>(
        `/request/${requestId}`
      );

      return handleResponse(response, 'Failed to fetch request');
    } catch (error) {
      console.error('Error fetching request:', error);
      throw error;
    }
  };

  /**
   * Approve a request by storing approval event on blockchain
   * @param requestId - ID of the request to approve
   * @param metaMaskService - MetaMask service instance for blockchain interaction
   * @param ownerId - Owner's wallet address
   * @returns Blockchain transaction result
   */
  const approveRequest = async (
    requestId: string,
    metaMaskService: WalletConnectService,
    ownerId: string,
  ): Promise<BlockchainResult | BlockchainError> => {
    try {
      console.log('[DataSharingRequestService] Approving request on blockchain:', requestId);

      // Store approval on blockchain
      const blockchainData = {
        type: 'data-approve-accepted',
        requestId: requestId,
        ownerId: ownerId,
        timestamp: Math.floor(Date.now() / 1000),
      };

      const result = await BlockchainService.storeRedatiumData(blockchainData, {
        metaMaskService,
      });

      if (result.success) {
        console.log('[DataSharingRequestService] Request approved on blockchain:', result.transactionHash);
      } else {
        console.error('[DataSharingRequestService] Failed to approve request:', result.error);
      }

      return result;
    } catch (error) {
      console.error('[DataSharingRequestService] Error approving request:', error);
      throw error;
    }
  };

  /**
   * Reject a request by storing rejection event on blockchain
   * @param requestId - ID of the request to reject
   * @param metaMaskService - MetaMask service instance for blockchain interaction
   * @param ownerId - Owner's wallet address
   * @returns Blockchain transaction result
   */
  const rejectRequest = async (
    requestId: string,
    metaMaskService: WalletConnectService,
    ownerId: string,
  ): Promise<BlockchainResult | BlockchainError> => {
    try {
      console.log('[DataSharingRequestService] Rejecting request on blockchain:', requestId);

      // Create blockchain payload
      const blockchainData = {
        type: 'data-approve-rejected',
        requestId: requestId,
        ownerId: ownerId,
        timestamp: Math.floor(Date.now() / 1000),
      };

      // Store on blockchain
      const result = await BlockchainService.storeRedatiumData(blockchainData, {
        metaMaskService,
      });

      if (result.success) {
        console.log('[DataSharingRequestService] Request rejected on blockchain:', result.transactionHash);
      } else {
        console.error('[DataSharingRequestService] Failed to reject request:', result.error);
      }

      return result;
    } catch (error) {
      console.error('[DataSharingRequestService] Error rejecting request:', error);
      throw error;
    }
  };

  const getPendingCount = async (): Promise<number> => {
    try {
      const data = await getAllRequests({
        status: 'pending',
        pageLimit: 1,
      });

      return data.length;
    } catch (error) {
      console.error('Error getting pending count:', error);
      return 0;
    }
  };

  const filterByStatus = (requests: DataSharingRequest[], status: string): DataSharingRequest[] => {
    return requests.filter((request) => request.status === status);
  };

  const groupByStatus = (requests: DataSharingRequest[]): Record<string, DataSharingRequest[]> => {
    return requests.reduce((groups, request) => {
      if (!groups[request.status]) {
        groups[request.status] = [];
      }
      groups[request.status].push(request);
      return groups;
    }, {} as Record<string, DataSharingRequest[]>);
  };

  /**
   * Set price for a data sharing request
   * @param requestId - ID of the request to set price for
   * @param price - Price in ETH
   * @returns Updated request with price
   */
  const setPrice = async (requestId: string, price: number): Promise<DataSharingRequest> => {
    try {
      console.log('[DataSharingRequestService] Setting price for request:', requestId, 'Price:', price);

      const requestBody = {
        header: {},
        payload: {
          price,
        },
      };

      const response = await httpClient.post<ApiResponse<DataSharingRequest>>(
        `/request/${requestId}/set-price`,
        requestBody
      );

      return handleResponse(response, 'Failed to set price');
    } catch (error) {
      console.error('[DataSharingRequestService] Error setting price:', error);
      throw error;
    }
  };

  const startSeeding = async (requestId: string, magnetUri: string): Promise<void> => {
    const requestBody = {
      header: {},
      payload: { magnetUri },
    };
    const response = await httpClient.post<ApiResponse<DataSharingRequest>>(
      `/request/${requestId}/start-seeding`,
      requestBody
    );
    handleResponse(response, 'Failed to start seeding');
  };

  const clearCache = () => {
    requestsCache = null;
  };

  return {
    getAllRequests,
    getRequestById,
    respondToRequest,
    approveRequest,
    rejectRequest,
    approveMultipleRequests,
    createRequest,
    setPrice,
    startSeeding,
    getPendingCount,
    filterByStatus,
    groupByStatus,
    clearCache,
    getStoredSecret,
    clearStoredSecret,
  };
};

export default createDataSharingRequestService();
