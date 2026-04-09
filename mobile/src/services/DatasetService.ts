import httpClient from './BaseService';

type ApiResponse<T> = {
  payload: T;
  exception: {
    description: string;
  } | null;
};

export type Dataset = {
  id: string;
  name: string;
  description: string;
  datasetTypeId: string;
  ownerId: string;
  created: string;
  modified: string;
  isPublic: boolean;
  price?: number;
  rating?: number;
  sourceInfo?: string;  // JSON string containing blockchainDataId
  type?: string;
  typeMachineName?: string;
};

export type MarketplaceDataset = {
  id: string;
  ownerId: string;
  ownerUsername: string;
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

export type BrowseFilters = {
  pageLimit?: number;
  pageOffset?: number;
  bank?: string;
  datasetTypeId?: string;
  minRating?: number;
  createdFrom?: string;
  createdTo?: string;
  searchTerm?: string;
  sortField?: string;
  sortOrder?: 'asc' | 'desc';
};

export type BrowseResponse = {
  records: MarketplaceDataset[];
  totalRecords: number;
};

/**
 * Dataset Service
 * Functional API service for dataset operations
 */

const createDatasetService = () => {
  let datasetsCache: Dataset[] | null = null;

  const handleResponse = <T>(response: ApiResponse<T>, errorMsg: string): T => {
    if (response.exception) {
      throw new Error(response.exception.description || errorMsg);
    }
    return response.payload;
  };

  const getAllDatasets = async (): Promise<Dataset[]> => {
    try {
      const response = await httpClient.get<ApiResponse<Dataset[]>>('/dataset/list');
      datasetsCache = handleResponse(response, 'Failed to fetch datasets') || [];
      return datasetsCache;
    } catch (error) {
      console.error('Error fetching datasets:', error);
      throw error;
    }
  };

  const getDatasetById = async (datasetId: string): Promise<Dataset> => {
    try {
      const response = await httpClient.get<ApiResponse<Dataset>>(`/dataset/${datasetId}`);
      return handleResponse(response, 'Failed to fetch dataset');
    } catch (error) {
      console.error('Error fetching dataset:', error);
      throw error;
    }
  };

  const createDataset = async (datasetData: Partial<Dataset>): Promise<Dataset> => {
    try {
      const response = await httpClient.post<ApiResponse<Dataset>>(
        '/dataset/create',
        datasetData
      );
      return handleResponse(response, 'Failed to create dataset');
    } catch (error) {
      console.error('Error creating dataset:', error);
      throw error;
    }
  };

  const updateDataset = async (datasetData: Dataset): Promise<Dataset> => {
    try {
      const response = await httpClient.put<ApiResponse<Dataset>>(
        '/dataset/update',
        datasetData
      );
      return handleResponse(response, 'Failed to update dataset');
    } catch (error) {
      console.error('Error updating dataset:', error);
      throw error;
    }
  };

  const deleteDataset = async (datasetId: string): Promise<boolean> => {
    try {
      const response = await httpClient.delete<ApiResponse<boolean>>(
        `/dataset/${datasetId}`
      );
      return handleResponse(response, 'Failed to delete dataset');
    } catch (error) {
      console.error('Error deleting dataset:', error);
      throw error;
    }
  };

  const browseDatasets = async (filters: BrowseFilters = {}): Promise<BrowseResponse> => {
    try {
      const response = await httpClient.get<ApiResponse<BrowseResponse>>('/dataset/list');
      return handleResponse(response, 'Failed to browse datasets');
    } catch (error) {
      console.error('Error browsing datasets:', error);
      // Return empty response to prevent app crash
      return { records: [], totalRecords: 0 };
    }
  };

  const getDatasetsByType = async (typeMachineName: string): Promise<MarketplaceDataset[]> => {
    try {
      const response = await httpClient.get<ApiResponse<BrowseResponse>>('/dataset/list');
      const data = handleResponse(response, 'Failed to fetch datasets by type');

      // Filter by type machine name
      return data.records.filter(record => record.typeMachineName === typeMachineName);
    } catch (error) {
      console.error('Error fetching datasets by type:', error);
      // Return empty array to prevent app crash
      return [];
    }
  };

  const getDatasetTypes = async (): Promise<DatasetType[]> => {
    try {
      const response = await httpClient.get<ApiResponse<DatasetType[]>>('/dataset/types');
      return handleResponse(response, 'Failed to fetch dataset types') || [];
    } catch (error) {
      console.error('Error fetching dataset types:', error);
      throw error;
    }
  };

  const getDataWalletItems = async () => {
    try {
      console.log('[DatasetService] Fetching data wallet items...');

      // Fetch dataset types first
      const datasetTypes = await getDatasetTypes();

      // Fetch all datasets from browse endpoint
      const browseResponse = await browseDatasets({
        pageLimit: 100,
        pageOffset: 0,
      });

      console.log(`[DatasetService] Fetched ${browseResponse.records.length} datasets`);

      // Import mapper dynamically to avoid circular dependencies
      const { DataWalletMapper } = await import('../modules/home/mappers/DataWalletMapper');

      // Convert DTOs to entities using the types
      const walletItems = DataWalletMapper.toDataWalletItems(
        browseResponse.records,
        datasetTypes
      );

      console.log('[DatasetService] Mapped to data wallet items:', walletItems);

      return walletItems;
    } catch (error) {
      console.error('[DatasetService] Error fetching data wallet items:', error);
      throw error;
    }
  };

  const getDashboardStats = async () => {
    try {
      const response = await httpClient.get<ApiResponse<{
        totalDatasets: number;
        totalRequests: number;
        totalEarnings: number;
      }>>('/dashboard/stats');

      return handleResponse(response, 'Failed to fetch dashboard stats');
    } catch (error) {
      console.error('Error fetching dashboard stats:', error);
      throw error;
    }
  };

  const getUserBalance = async (): Promise<number> => {
    try {
      const response = await httpClient.get<ApiResponse<{ balance: number }>>(
        '/user/balance'
      );

      const data = handleResponse(response, 'Failed to fetch user balance');
      return data.balance;
    } catch (error) {
      console.error('Error fetching user balance:', error);
      throw error;
    }
  };

  const clearCache = () => {
    datasetsCache = null;
  };

  return {
    getAllDatasets,
    getDatasetById,
    createDataset,
    updateDataset,
    deleteDataset,
    browseDatasets,
    getDatasetsByType,
    getDatasetTypes,
    getDataWalletItems,
    getDashboardStats,
    getUserBalance,
    clearCache,
  };
};

export default createDatasetService();
