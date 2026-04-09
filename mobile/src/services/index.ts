/**
 * Services Barrel Export
 * Centralized export for all API services
 */

export { default as httpClient } from './BaseService';
export { default as DatasetService } from './DatasetService';
export { default as DataSharingRequestService } from './DataSharingRequestService';
export { default as DataTransactionService } from './DataTransactionService';
export { default as NotificationService } from './NotificationService';

// Re-export types for easier imports
export type {
  Dataset,
  MarketplaceDataset,
  DatasetType,
  BrowseFilters,
  BrowseResponse,
} from './DatasetService';

export type {
  DataSharingRequest,
  ListRequestsParams,
  CreateRequestData,
} from './DataSharingRequestService';

export type {
  DataTransaction,
  TokenTransaction,
  TransactionListParams,
  TokenTransactionParams,
  CreateTransactionData,
} from './DataTransactionService';

export type {
  Notification,
} from './NotificationService';
