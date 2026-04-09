import BaseService from './BaseService';

/**
 * Data Sharing Request Service
 * Handles all data sharing request-related API calls
 */
class DataSharingRequestService extends BaseService {
  constructor() {
    super();
    this.requests = null;
  }

  /**
   * Get all data sharing requests for the current user
   * Returns requests where user is either the Requestor or the Owner
   * @param {Object} params - Query parameters
   * @param {number} params.pageLimit - Number of records per page (default: 10000 to get all)
   * @param {number} params.pageOffset - Starting offset (default: 0)
   * @param {string} params.status - Filter by status (optional)
   * @param {string} params.ownerId - Filter by owner ID (optional)
   * @param {string} params.requestorId - Filter by requestor ID (optional)
   * @returns {Promise<Array>} Array of DataSharingRequestDto
   */
  async getAllRequests(params = {}) {
    try {
      const payload = {
        // Use a very high pageLimit to get all records (no pagination in UI)
        pageLimit: params.pageLimit || 10000,
        pageOffset: params.pageOffset || 0,
        sortField: params.sortField || 'Created',
        sortOrder: params.sortOrder || 'desc',
        status: params.status || null,
        ownerId: params.ownerId || null,
        requestorId: params.requestorId || null
      };

      console.log('[DataSharingRequestService] Making POST request to /request/list');
      console.log('[DataSharingRequestService] Payload:', payload);
      console.log('[DataSharingRequestService] Full URL:', `${this.baseURL}/request/list`);

      const response = await this.post('/request/list', payload);

      console.log('[DataSharingRequestService] Response received:', response);

      if (response.exception) {
        console.error('[DataSharingRequestService] API returned exception:', response.exception);
        throw new Error(response.exception.description || 'Failed to fetch data sharing requests');
      }

      // Response has payload.data structure with metadata
      this.requests = response.payload?.data || [];
      console.log('[DataSharingRequestService] Parsed requests:', this.requests.length, 'items');
      console.log('[DataSharingRequestService] Total available:', response.payload?.metadata?.total || 0);

      return this.requests;
    } catch (error) {
      console.error('[DataSharingRequestService] Error fetching data sharing requests:', error);
      throw error;
    }
  }

  /**
   * Respond to a data sharing request (approve or deny)
   * @param {string} requestId - Request GUID
   * @param {string} status - New status ('approved', 'rejected', etc.)
   * @returns {Promise<Object>} Updated DataSharingRequestDto
   */
  async respondToRequest(requestId, status) {
    try {
      const payload = {
        id: requestId,
        status: status
      };

      const response = await this.post('/request/respond', payload);

      if (response.exception) {
        throw new Error(response.exception.description || 'Failed to respond to request');
      }

      return response.payload;
    } catch (error) {
      console.error('Error responding to data sharing request:', error);
      throw error;
    }
  }

  /**
   * Approve multiple data sharing requests at once
   * Used for "Transfer All" functionality
   * @param {Array<string>} requestIds - Array of request GUIDs
   * @returns {Promise<Array>} Array of results
   */
  async approveMultipleRequests(requestIds) {
    try {
      const promises = requestIds.map(id => this.respondToRequest(id, 'approved'));
      const results = await Promise.allSettled(promises);

      // Log any failures
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          console.error(`Failed to approve request ${requestIds[index]}:`, result.reason);
        }
      });

      // Return successful results
      return results
        .filter(r => r.status === 'fulfilled')
        .map(r => r.value);
    } catch (error) {
      console.error('Error approving multiple requests:', error);
      throw error;
    }
  }

  /**
   * Create a new data sharing request
   * @param {Object} requestData - CreateDataSharingRequestDto
   * @param {string} requestData.userId - User making the request (requestor)
   * @param {string} requestData.ownerId - Data owner
   * @param {string} requestData.datasetId - Requested dataset
   * @param {string} requestData.purpose - Purpose of the request (optional)
   * @returns {Promise<Object>} Created DataSharingRequestDto
   */
  async createRequest(requestData) {
    try {
      const payload = {
        requestorId: requestData.userId,
        ownerId: requestData.ownerId,
        datasetId: requestData.datasetId,
        purpose: requestData.purpose || ''
      };

      const response = await this.post('/request/create', payload);

      if (response.exception) {
        throw new Error(response.exception.description || 'Failed to create request');
      }

      return response.payload;
    } catch (error) {
      console.error('Error creating data sharing request:', error);
      throw error;
    }
  }

  /**
   * Create multiple data sharing requests in bulk
   * @param {Object} bulkData - Bulk request data
   * @param {string} bulkData.userId - User ID making the request (requestor)
   * @param {Array<Object>} bulkData.requests - Array of request objects (ownerId, datasetId, purpose)
   * @returns {Promise<Object>} Result with successful and failed requests
   *   { successful: Array, failed: Array }
   */
  async createBulkRequests(bulkData) {
    try {
      const payload = {
        requestorId: bulkData.userId,
        requests: bulkData.requests
      };

      console.log('[DataSharingRequestService] Creating bulk requests:', payload);

      const response = await this.post('/request/create-bulk', payload);

      if (response.exception) {
        throw new Error(response.exception.description || 'Failed to create bulk requests');
      }

      console.log('[DataSharingRequestService] Bulk request result:', response.payload);
      return response.payload;
    } catch (error) {
      console.error('[DataSharingRequestService] Error creating bulk requests:', error);
      throw error;
    }
  }

  /**
   * Confirm that escrow has been funded for a data sharing request
   * Called by the requestor/buyer after depositing ETH into escrow
   * @param {string} requestId - Request GUID
   * @param {string} escrowTxHash - The escrow deposit transaction hash
   * @param {number} price - The price in ETH that was deposited
   * @returns {Promise<Object>} Updated DataSharingRequestDto
   */
  async confirmFunded(requestId, escrowTxHash, price) {
    try {
      const payload = {
        escrowTxHash: escrowTxHash,
        price: price
      };

      console.log('[DataSharingRequestService] Confirming escrow funded for request:', requestId);
      const response = await this.post(`/request/${requestId}/confirm-funded`, payload);

      if (response.exception) {
        throw new Error(response.exception.description || 'Failed to confirm escrow funding');
      }

      return response.payload;
    } catch (error) {
      console.error('[DataSharingRequestService] Error confirming escrow funding:', error);
      throw error;
    }
  }

  /**
   * Clear cached requests
   */
  clearCache() {
    this.requests = null;
  }
}

// Export singleton instance
export default new DataSharingRequestService();
