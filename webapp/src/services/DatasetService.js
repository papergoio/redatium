import BaseService from './BaseService';

/**
 * Dataset Service
 * Handles all dataset-related API operations
 */
class DatasetService extends BaseService {
  constructor() {
    super();
    this.datasets = null; // Store fetched datasets as class property
  }

  /**
   * Get all datasets for the current user
   * @returns {Promise<Array>} Array of datasets
   */
  async getAllDatasets() {
    try {
      const response = await this.get('/dataset/list');

      // Handle API response format: { payload: [...], exception: null }
      if (response.exception) {
        throw new Error(response.exception.description || 'Failed to fetch datasets');
      }

      this.datasets = response.payload || [];
      return this.datasets;
    } catch (error) {
      console.error('Error fetching datasets:', error);
      throw error;
    }
  }

  /**
   * Get a single dataset by ID
   * @param {string} datasetId - Dataset ID
   * @returns {Promise<Object>} Dataset object
   */
  async getDatasetById(datasetId) {
    try {
      const response = await this.get(`/dataset/${datasetId}`);

      if (response.exception) {
        throw new Error(response.exception.description || 'Failed to fetch dataset');
      }

      return response.payload;
    } catch (error) {
      console.error('Error fetching dataset:', error);
      throw error;
    }
  }

  /**
   * Create a new dataset
   * @param {Object} datasetData - Dataset data
   * @returns {Promise<Object>} Created dataset
   */
  async createDataset(datasetData) {
    try {
      const response = await this.post('/dataset/create', datasetData);

      if (response.exception) {
        throw new Error(response.exception.description || 'Failed to create dataset');
      }

      return response.payload;
    } catch (error) {
      console.error('Error creating dataset:', error);
      throw error;
    }
  }

  /**
   * Update an existing dataset
   * @param {Object} datasetData - Dataset data with ID
   * @returns {Promise<Object>} Updated dataset
   */
  async updateDataset(datasetData) {
    try {
      const response = await this.put('/dataset/update', datasetData);

      if (response.exception) {
        throw new Error(response.exception.description || 'Failed to update dataset');
      }

      return response.payload;
    } catch (error) {
      console.error('Error updating dataset:', error);
      throw error;
    }
  }

  /**
   * Delete a dataset
   * @param {string} datasetId - Dataset ID
   * @returns {Promise<boolean>} Success status
   */
  async deleteDataset(datasetId) {
    try {
      const response = await this.delete(`/dataset/${datasetId}`);

      if (response.exception) {
        throw new Error(response.exception.description || 'Failed to delete dataset');
      }

      return response.payload;
    } catch (error) {
      console.error('Error deleting dataset:', error);
      throw error;
    }
  }

  /**
   * Browse all datasets in the marketplace with filters and pagination
   * @param {Object} filters - Filter options
   * @param {number} filters.pageLimit - Number of records per page
   * @param {number} filters.pageOffset - Starting offset for pagination
   * @param {string} filters.datasetTypeId - Filter by dataset type ID (GUID)
   * @param {number} filters.minRating - Minimum average rating (1-5)
   * @param {string} filters.createdFrom - Filter datasets created after this date (ISO string)
   * @param {string} filters.createdTo - Filter datasets created before this date (ISO string)
   * @param {string} filters.searchTerm - Search in name/description
   * @param {string} filters.sortField - Field to sort by
   * @param {string} filters.sortOrder - Sort order (asc/desc)
   * @returns {Promise<Object>} Paged result with { records: [], totalRecords: 0 }
   */
  async browseDatasets(filters = {}) {
    try {
      const payload = {
        pageLimit: filters.pageLimit || 20,
        pageOffset: filters.pageOffset || 0,
        datasetTypeId: filters.datasetTypeId || null,
        minRating: filters.minRating || null,
        createdFrom: filters.createdFrom || null,
        createdTo: filters.createdTo || null,
        searchTerm: filters.searchTerm || null,
        sortField: filters.sortField || 'created',
        sortOrder: filters.sortOrder || 'desc'
      };

      const response = await this.post('/dataset/browse', payload);

      if (response.exception) {
        throw new Error(response.exception.description || 'Failed to browse datasets');
      }

      return response.payload; // Returns { records: [], totalRecords: 0 }
    } catch (error) {
      console.error('Error browsing datasets:', error);
      throw error;
    }
  }

  /**
   * Get all available dataset types for filter dropdowns
   * @returns {Promise<Array>} Array of dataset types { id, name, machineName, description }
   */
  async getDatasetTypes() {
    try {
      const response = await this.get('/dataset/types');

      if (response.exception) {
        throw new Error(response.exception.description || 'Failed to fetch dataset types');
      }

      return response.payload || [];
    } catch (error) {
      console.error('Error fetching dataset types:', error);
      throw error;
    }
  }

  /**
   * Clear cached datasets
   */
  clearCache() {
    this.datasets = null;
  }
}

// Export singleton instance
export default new DatasetService();
