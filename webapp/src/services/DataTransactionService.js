import BaseService from './BaseService';

/**
 * Data Transaction Service
 * Handles all data transaction-related API calls
 */
class DataTransactionService extends BaseService {
  constructor() {
    super();
    this.transactions = null;
  }

  /**
   * Get all transactions for the current user (paginated)
   * @param {Object} params - Pagination parameters (pageLimit, pageOffset, etc.)
   * @returns {Promise<Object>} Paginated transactions with metadata
   */
  async getAllTransactions(params = {}) {
    const queryParams = new URLSearchParams({
      pageLimit: params.pageLimit || 10,
      pageOffset: params.pageOffset || 0,
      ...(params.sortField && { sortField: params.sortField }),
      ...(params.sortOrder && { sortOrder: params.sortOrder }),
      ...(params.searchTerm && { searchTerm: params.searchTerm }),
      ...(params.status && { status: params.status }),
      ...(params.datasetId && { datasetId: params.datasetId })
    });

    const response = await this.get(`/transaction/list?${queryParams}`);

    if (response.exception) {
      throw new Error(response.exception.description);
    }

    return response.payload || { data: [], metadata: { total: 0 } };
  }

  /**
   * Get recent activity (top 20 most recent transactions)
   * @returns {Promise<Array>} List of recent transactions
   */
  async getRecentActivity() {
    // Use the list endpoint with pagination to get top 20 recent transactions
    const response = await this.getAllTransactions({
      pageLimit: 20,
      pageOffset: 0,
      sortField: 'createdAt',
      sortOrder: 'desc'
    });

    // Extract the data array from the paginated response
    const transactions = response.data || [];
    this.transactions = transactions;
    return this.transactions;
  }

  /**
   * Get transaction status
   * @param {string} transactionId - Transaction ID (GUID)
   * @returns {Promise<Object>} Transaction details
   */
  async getTransactionStatus(transactionId) {
    const response = await this.get(`/transaction/status?transactionId=${transactionId}`);

    if (response.exception) {
      throw new Error(response.exception.description);
    }

    return response.payload;
  }

  /**
   * Get token transactions for the current user (paginated)
   * @param {Object} params - Pagination parameters
   * @returns {Promise<Object>} Paginated token transactions with metadata
   */
  async getTokenTransactions(params = {}) {
    const queryParams = new URLSearchParams({
      pageLimit: params.pageLimit || 10,
      pageOffset: params.pageOffset || 0,
      ...(params.sortField && { sortField: params.sortField }),
      ...(params.sortOrder && { sortOrder: params.sortOrder }),
      ...(params.searchTerm && { searchTerm: params.searchTerm }),
      ...(params.transactionType && { transactionType: params.transactionType })
    });

    const response = await this.get(`/transaction/token?${queryParams}`);

    if (response.exception) {
      throw new Error(response.exception.description);
    }

    return response.payload || { data: [], metadata: { total: 0 } };
  }

  /**
   * Create a new data transaction
   * @param {Object} transactionData - Transaction data (buyerId, sellerId, datasetId, amount)
   * @returns {Promise<Object>} Created transaction
   */
  async createTransaction(transactionData) {
    const response = await this.post('/transaction/create', transactionData);

    if (response.exception) {
      throw new Error(response.exception.description);
    }

    return response.payload;
  }

  /**
   * Create multiple data transactions in bulk
   * @param {Object} bulkData - Bulk transaction data
   * @param {Array<Object>} bulkData.transactions - Array of transaction objects
   * @returns {Promise<Object>} Result with successful and failed transactions
   *   { successful: Array, failed: Array }
   */
  async createBulkTransactions(bulkData) {
    const response = await this.post('/transaction/create-bulk', {
      transactions: bulkData.transactions
    });

    if (response.exception) {
      throw new Error(response.exception.description);
    }

    return response.payload;
  }
}

export default new DataTransactionService();
