import httpClient from './BaseService';

type ApiResponse<T> = {
  payload: T;
  exception: {
    description: string;
  } | null;
};

export type DataTransaction = {
  id: string;
  buyerId: string;
  sellerId: string;
  datasetId: string;
  amount: number;
  status: string;
  transactionHash?: string;
  createdAt: string;
  updatedAt: string;
  buyerName?: string;
  sellerName?: string;
  datasetName?: string;
};

export type TokenTransaction = {
  id: string;
  userId: string;
  amount: number;
  transactionType: string;
  transactionHash?: string;
  status: string;
  createdAt: string;
  description?: string;
};

export type TransactionListParams = {
  pageLimit?: number;
  pageOffset?: number;
  sortField?: string;
  sortOrder?: 'asc' | 'desc';
  searchTerm?: string;
  status?: string;
  datasetId?: string;
};

export type TokenTransactionParams = {
  pageLimit?: number;
  pageOffset?: number;
  sortField?: string;
  sortOrder?: 'asc' | 'desc';
  searchTerm?: string;
  transactionType?: string;
};

type PaginatedResponse<T> = {
  data: T[];
  metadata: {
    total: number;
    pageLimit: number;
    pageOffset: number;
  };
};

export type CreateTransactionData = {
  buyerId: string;
  sellerId: string;
  datasetId: string;
  amount: number;
};

/**
 * Data Transaction Service
 * Functional API service for transaction operations
 */

const createDataTransactionService = () => {
  let transactionsCache: DataTransaction[] | null = null;

  const buildQueryString = (params: Record<string, string | number | undefined>): string => {
    const queryParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined) {
        queryParams.append(key, String(value));
      }
    });
    return queryParams.toString();
  };

  const handleResponse = <T>(response: ApiResponse<T>, errorMsg: string): T => {
    if (response.exception) {
      throw new Error(response.exception.description || errorMsg);
    }
    return response.payload;
  };

  const getAllTransactions = async (
    params: TransactionListParams = {}
  ): Promise<PaginatedResponse<DataTransaction>> => {
    const queryString = buildQueryString({
      pageLimit: params.pageLimit || 10,
      pageOffset: params.pageOffset || 0,
      sortField: params.sortField,
      sortOrder: params.sortOrder,
      searchTerm: params.searchTerm,
      status: params.status,
      datasetId: params.datasetId,
    });

    const response = await httpClient.get<ApiResponse<PaginatedResponse<DataTransaction>>>(
      `/transaction/list?${queryString}`
    );

    return handleResponse(response, 'Failed to fetch transactions') || {
      data: [],
      metadata: { total: 0, pageLimit: 10, pageOffset: 0 },
    };
  };

  const getRecentActivity = async (): Promise<DataTransaction[]> => {
    const response = await httpClient.get<ApiResponse<DataTransaction[]>>(
      '/transaction/recent-activity'
    );

    transactionsCache = handleResponse(response, 'Failed to fetch recent activity') || [];
    return transactionsCache;
  };

  const getTransactionStatus = async (transactionId: string): Promise<DataTransaction> => {
    const response = await httpClient.get<ApiResponse<DataTransaction>>(
      `/transaction/status?transactionId=${transactionId}`
    );

    return handleResponse(response, 'Failed to fetch transaction status');
  };

  const getTokenTransactions = async (
    params: TokenTransactionParams = {}
  ): Promise<PaginatedResponse<TokenTransaction>> => {
    const queryString = buildQueryString({
      pageLimit: params.pageLimit || 10,
      pageOffset: params.pageOffset || 0,
      sortField: params.sortField,
      sortOrder: params.sortOrder,
      searchTerm: params.searchTerm,
      transactionType: params.transactionType,
    });

    const response = await httpClient.get<ApiResponse<PaginatedResponse<TokenTransaction>>>(
      `/transaction/token?${queryString}`
    );

    return handleResponse(response, 'Failed to fetch token transactions') || {
      data: [],
      metadata: { total: 0, pageLimit: 10, pageOffset: 0 },
    };
  };

  const createTransaction = async (
    transactionData: CreateTransactionData
  ): Promise<DataTransaction> => {
    const response = await httpClient.post<ApiResponse<DataTransaction>>(
      '/transaction/create',
      {
        header: {},
        payload: transactionData,
      }
    );

    return handleResponse(response, 'Failed to create transaction');
  };

  const clearCache = () => {
    transactionsCache = null;
  };

  return {
    getAllTransactions,
    getRecentActivity,
    getTransactionStatus,
    getTokenTransactions,
    createTransaction,
    clearCache,
  };
};

export default createDataTransactionService();
