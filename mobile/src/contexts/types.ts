/**
 * Context Types
 * Consolidated data types for AppDataContext
 */

// ========================================
// Dataset Types
// ========================================

export type Dataset = {
  id: string;
  ownerId: string;
  ownerUsername?: string;
  name: string;
  description: string;
  type: string;
  typeMachineName: string;
  created: string;
  qualityScore: number;
  averageRating: number;
  price: number;
  totalSales: number;
};

export type DatasetType = {
  id: string;
  name: string;
  machineName: string;
  description: string;
};

// ========================================
// Data Wallet Types
// ========================================

export type DataWalletType = 'banking' | 'location' | 'browsing' | 'health' | 'social';

export type DataWalletItem = {
  type: DataWalletType;
  typeId: string;
  machineName: string;
  displayName: string;
  description: string;
  requestCount: number;
  sharingCount: number;
  isEmpty: boolean;
  datasets: {
    id: string;
    name: string;
    price: number;
    sales: number;
  }[];
};

// ========================================
// Request Types
// ========================================

export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'expired' | 'completed';

export type DataSharingRequest = {
  id: string;
  requestorId: string;
  requestorName?: string;
  ownerId: string;
  ownerName?: string;
  datasetId: string;
  datasetName?: string;
  purpose?: string;
  status: RequestStatus;
  created: string;
  modified: string;
  expiresAt?: string;
  requestorUsername?: string;
};

export type CreateRequestData = {
  requestorId: string;
  ownerId: string;
  datasetId: string;
  purpose?: string;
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

// ========================================
// Transaction Types
// ========================================

export type TransactionStatus = 'pending' | 'completed' | 'failed' | 'cancelled';

export type DataTransaction = {
  id: string;
  buyerId: string;
  buyerName?: string;
  sellerId: string;
  sellerName?: string;
  datasetId: string;
  datasetName?: string;
  amount: number;
  status: TransactionStatus;
  transactionHash?: string;
  createdAt: string;
  updatedAt: string;
};

export type TokenTransaction = {
  id: string;
  userId: string;
  amount: number;
  transactionType: string;
  transactionHash?: string;
  status: TransactionStatus;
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

export type CreateTransactionData = {
  userId: string;
  buyerId: string;
  sellerId: string;
  datasetId: string;
  amount: number;
};

// ========================================
// Browse/Filter Types
// ========================================

export type BrowseFilters = {
  pageLimit?: number;
  pageOffset?: number;
  sortField?: string;
  sortOrder?: 'asc' | 'desc';
  searchTerm?: string;
  type?: string;
  minPrice?: number;
  maxPrice?: number;
  minQuality?: number;
};

export type PaginatedResponse<T> = {
  data: T[];
  metadata: {
    total: number;
    pageLimit: number;
    pageOffset: number;
  };
};

// ========================================
// User/Wallet Types
// ========================================

export type WalletInfo = {
  address: string | null;
  balance: string | null;
  isConnected: boolean;
  chainId: string | null;
};

// ========================================
// Context State Types
// ========================================

export type AppDataState = {
  // Wallet
  wallet: WalletInfo;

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
};
