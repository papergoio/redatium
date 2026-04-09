import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { useWalletContext } from '../wallet/WalletProvider';
import { DatasetService, DataSharingRequestService, DataTransactionService } from '../services';
import type { Dataset } from '../services';
import type {
  DataWalletItem,
  DataSharingRequest,
  DataTransaction,
  TokenTransaction,
  CreateRequestData,
  CreateTransactionData,
  ListRequestsParams,
  TransactionListParams,
  TokenTransactionParams,
} from './types';

/**
 * App Data Context Type
 * Provides global access to datasets, requests, transactions, and wallet info
 */
type AppDataContextType = {
  // Wallet Data (from MetaMask)
  walletAddress: string | null;
  walletBalance: string | null;
  isWalletConnected: boolean;
  chainId: string | null;

  // Datasets
  datasets: Dataset[];
  isLoadingDatasets: boolean;
  datasetsError: Error | null;

  // Data Wallet Items (grouped datasets by type)
  dataWalletItems: DataWalletItem[];
  isLoadingDataWallet: boolean;
  dataWalletError: Error | null;

  // Requests
  requests: DataSharingRequest[];
  isLoadingRequests: boolean;
  requestsError: Error | null;

  // Transactions
  transactions: DataTransaction[];
  isLoadingTransactions: boolean;
  transactionsError: Error | null;

  // Token Transactions
  tokenTransactions: TokenTransaction[];
  isLoadingTokenTransactions: boolean;
  tokenTransactionsError: Error | null;

  // Dataset Methods
  refreshDatasets: () => Promise<void>;
  getDatasetById: (id: string) => Promise<Dataset>;
  createDataset: (data: Partial<Dataset>) => Promise<Dataset>;
  updateDataset: (data: Dataset) => Promise<Dataset>;
  deleteDataset: (id: string) => Promise<boolean>;

  // Request Methods
  refreshRequests: () => Promise<void>;
  createRequest: (data: CreateRequestData) => Promise<DataSharingRequest>;
  respondToRequest: (requestId: string, status: string) => Promise<DataSharingRequest>;
  approveMultipleRequests: (requestIds: string[]) => Promise<DataSharingRequest[]>;

  // Transaction Methods
  refreshTransactions: () => Promise<void>;
  refreshTokenTransactions: () => Promise<void>;
  createTransaction: (data: CreateTransactionData) => Promise<DataTransaction>;

  // Data Wallet Methods
  refreshDataWallet: () => Promise<void>;
};

const AppDataContext = createContext<AppDataContextType | null>(null);

type AppDataProviderProps = {
  children: ReactNode;
};

/**
 * App Data Provider
 * Wraps the app to provide global access to datasets, requests, transactions, and wallet data
 */
export const AppDataProvider: React.FC<AppDataProviderProps> = ({ children }) => {
  // MetaMask Context (for wallet data)
  const { account, balance, isConnected, chainId } = useWalletContext();

  // Datasets State
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [isLoadingDatasets, setIsLoadingDatasets] = useState(false);
  const [datasetsError, setDatasetsError] = useState<Error | null>(null);

  // Data Wallet Items State
  const [dataWalletItems, setDataWalletItems] = useState<DataWalletItem[]>([]);
  const [isLoadingDataWallet, setIsLoadingDataWallet] = useState(false);
  const [dataWalletError, setDataWalletError] = useState<Error | null>(null);

  // Requests State
  const [requests, setRequests] = useState<DataSharingRequest[]>([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);
  const [requestsError, setRequestsError] = useState<Error | null>(null);

  // Transactions State
  const [transactions, setTransactions] = useState<DataTransaction[]>([]);
  const [isLoadingTransactions, setIsLoadingTransactions] = useState(false);
  const [transactionsError, setTransactionsError] = useState<Error | null>(null);

  // Token Transactions State
  const [tokenTransactions, setTokenTransactions] = useState<TokenTransaction[]>([]);
  const [isLoadingTokenTransactions, setIsLoadingTokenTransactions] = useState(false);
  const [tokenTransactionsError, setTokenTransactionsError] = useState<Error | null>(null);

  /**
   * Refresh datasets from API
   */
  const refreshDatasets = useCallback(async () => {
    setIsLoadingDatasets(true);
    setDatasetsError(null);

    try {
      const data = await DatasetService.getAllDatasets();
      setDatasets(data);
    } catch (error) {
      console.error('Failed to fetch datasets:', error);
      setDatasetsError(error as Error);
    } finally {
      setIsLoadingDatasets(false);
    }
  }, []);

  /**
   * Get dataset by ID
   */
  const getDatasetById = useCallback(async (id: string): Promise<Dataset> => {
    try {
      return await DatasetService.getDatasetById(id);
    } catch (error) {
      console.error('Failed to fetch dataset:', error);
      throw error;
    }
  }, []);

  /**
   * Create new dataset
   */
  const createDataset = useCallback(async (data: Partial<Dataset>): Promise<Dataset> => {
    try {
      const newDataset = await DatasetService.createDataset(data);
      // Refresh datasets list
      await refreshDatasets();
      return newDataset;
    } catch (error) {
      console.error('Failed to create dataset:', error);
      throw error;
    }
  }, [refreshDatasets]);

  /**
   * Update existing dataset
   */
  const updateDataset = useCallback(async (data: Dataset): Promise<Dataset> => {
    try {
      const updatedDataset = await DatasetService.updateDataset(data);
      // Refresh datasets list
      await refreshDatasets();
      return updatedDataset;
    } catch (error) {
      console.error('Failed to update dataset:', error);
      throw error;
    }
  }, [refreshDatasets]);

  /**
   * Delete dataset
   */
  const deleteDataset = useCallback(async (id: string): Promise<boolean> => {
    try {
      const result = await DatasetService.deleteDataset(id);
      // Refresh datasets list
      await refreshDatasets();
      return result;
    } catch (error) {
      console.error('Failed to delete dataset:', error);
      throw error;
    }
  }, [refreshDatasets]);

  /**
   * Refresh data wallet items
   * This is derived from datasets and dataset types
   */
  const refreshDataWallet = useCallback(async () => {
    setIsLoadingDataWallet(true);
    setDataWalletError(null);

    try {
      // For now, we'll create empty wallet items
      // TODO: Implement proper data wallet mapping with dataset types
      setDataWalletItems([]);
      console.log('[AppDataContext] Data wallet refreshed');
    } catch (error) {
      console.error('Failed to refresh data wallet:', error);
      setDataWalletError(error as Error);
    } finally {
      setIsLoadingDataWallet(false);
    }
  }, []);

  /**
   * Refresh requests from API
   */
  const refreshRequests = useCallback(async () => {
    setIsLoadingRequests(true);
    setRequestsError(null);

    try {
      const data = await DataSharingRequestService.getAllRequests();
      setRequests(data);
      console.log('[AppDataContext] Requests refreshed:', data.length);
    } catch (error) {
      console.error('Failed to fetch requests:', error);
      setRequestsError(error as Error);
    } finally {
      setIsLoadingRequests(false);
    }
  }, []);

  /**
   * Create new request
   */
  const createRequest = useCallback(async (data: CreateRequestData): Promise<DataSharingRequest> => {
    try {
      const newRequest = await DataSharingRequestService.createRequest(data);
      // Refresh requests list
      await refreshRequests();
      return newRequest;
    } catch (error) {
      console.error('Failed to create request:', error);
      throw error;
    }
  }, [refreshRequests]);

  /**
   * Respond to request (approve/reject)
   */
  const respondToRequest = useCallback(async (requestId: string, status: string): Promise<DataSharingRequest> => {
    try {
      const updatedRequest = await DataSharingRequestService.respondToRequest(requestId, status);
      // Refresh requests list
      await refreshRequests();
      return updatedRequest;
    } catch (error) {
      console.error('Failed to respond to request:', error);
      throw error;
    }
  }, [refreshRequests]);

  /**
   * Approve multiple requests
   */
  const approveMultipleRequests = useCallback(async (requestIds: string[]): Promise<DataSharingRequest[]> => {
    try {
      const results = await DataSharingRequestService.approveMultipleRequests(requestIds);
      // Refresh requests list
      await refreshRequests();
      return results;
    } catch (error) {
      console.error('Failed to approve multiple requests:', error);
      throw error;
    }
  }, [refreshRequests]);

  /**
   * Refresh transactions from API
   */
  const refreshTransactions = useCallback(async () => {
    setIsLoadingTransactions(true);
    setTransactionsError(null);

    try {
      const data = await DataTransactionService.getRecentActivity();
      setTransactions(data);
      console.log('[AppDataContext] Transactions refreshed:', data.length);
    } catch (error) {
      console.error('Failed to fetch transactions:', error);
      setTransactionsError(error as Error);
    } finally {
      setIsLoadingTransactions(false);
    }
  }, []);

  /**
   * Refresh token transactions from API
   */
  const refreshTokenTransactions = useCallback(async () => {
    setIsLoadingTokenTransactions(true);
    setTokenTransactionsError(null);

    try {
      const response = await DataTransactionService.getTokenTransactions({ pageLimit: 20 });
      setTokenTransactions(response.data);
      console.log('[AppDataContext] Token transactions refreshed:', response.data.length);
    } catch (error) {
      console.error('Failed to fetch token transactions:', error);
      setTokenTransactionsError(error as Error);
    } finally {
      setIsLoadingTokenTransactions(false);
    }
  }, []);

  /**
   * Create new transaction
   */
  const createTransaction = useCallback(async (data: CreateTransactionData): Promise<DataTransaction> => {
    try {
      const newTransaction = await DataTransactionService.createTransaction(data);
      // Refresh transactions list
      await refreshTransactions();
      return newTransaction;
    } catch (error) {
      console.error('Failed to create transaction:', error);
      throw error;
    }
  }, [refreshTransactions]);

  // Auto-load all data when wallet is connected
  useEffect(() => {
    if (isConnected && account) {
      console.log('[AppDataContext] Wallet connected, loading all data...');
      refreshDatasets();
      refreshRequests();
      refreshTransactions();
      refreshTokenTransactions();
      refreshDataWallet();
    }
  }, [isConnected, account, refreshDatasets, refreshRequests, refreshTransactions, refreshTokenTransactions, refreshDataWallet]);

  const value: AppDataContextType = {
    // Wallet Data
    walletAddress: account,
    walletBalance: balance,
    isWalletConnected: isConnected,
    chainId,

    // Datasets
    datasets,
    isLoadingDatasets,
    datasetsError,

    // Data Wallet Items
    dataWalletItems,
    isLoadingDataWallet,
    dataWalletError,

    // Requests
    requests,
    isLoadingRequests,
    requestsError,

    // Transactions
    transactions,
    isLoadingTransactions,
    transactionsError,

    // Token Transactions
    tokenTransactions,
    isLoadingTokenTransactions,
    tokenTransactionsError,

    // Dataset Methods
    refreshDatasets,
    getDatasetById,
    createDataset,
    updateDataset,
    deleteDataset,

    // Request Methods
    refreshRequests,
    createRequest,
    respondToRequest,
    approveMultipleRequests,

    // Transaction Methods
    refreshTransactions,
    refreshTokenTransactions,
    createTransaction,

    // Data Wallet Methods
    refreshDataWallet,
  };

  return (
    <AppDataContext.Provider value={value}>
      {children}
    </AppDataContext.Provider>
  );
};

/**
 * Custom hook to use App Data Context
 * @throws Error if used outside AppDataProvider
 */
export const useAppData = (): AppDataContextType => {
  const context = useContext(AppDataContext);
  if (!context) {
    throw new Error('useAppData must be used within an AppDataProvider');
  }
  return context;
};

export default AppDataProvider;
