import BlockchainService from './BlockchainService';
import WalletConnectService from '../wallet/WalletConnectService';
import { StoredTransactionData } from '../slices/bankingSlice';

/**
 * Service for handling PSD2 data blockchain submissions
 */
class PSD2BlockchainService {
  /**
   * Submit PSD2 transaction metadata to blockchain
   * @param transactionData - The stored transaction data to submit
   * @param metaMaskService - MetaMask service instance
   * @returns Result object with success status, transaction hash, or error
   */
  static async submitToBlockchain(
    transactionData: StoredTransactionData,
    metaMaskService: WalletConnectService,
  ): Promise<{
    success: boolean;
    transactionHash?: string;
    error?: string;
  }> {
    try {
      // Create blockchain metadata payload
      const blockchainMetadata = {
        type: 'data-sharing-submit',
        dataId: transactionData.id,
        bankId: transactionData.bankId,
        bankName: transactionData.bankName,
        accountCount: transactionData.accountsMetadata.length,
        totalTransactions: transactionData.totalTransactions,
        monetization: {
          enabled: transactionData.monetizationEnabled || false,
          type: transactionData.monetizationType || null,
          price: transactionData.price || 0,
          currency: transactionData.currency || '¢',
        },
        timestamp: Math.floor(Date.now() / 1000),
      };

      // Submit to blockchain using BlockchainService
      const result = await BlockchainService.storeRedatiumData(blockchainMetadata, {
        metaMaskService,
      });

      if (result.success) {
        return {
          success: true,
          transactionHash: result.transactionHash,
        };
      } else {
        return {
          success: false,
          error: result.error || 'Unknown error during blockchain submission',
        };
      }
    } catch (error: any) {
      console.error('PSD2 blockchain submission error:', error);
      return {
        success: false,
        error: error.message || 'Unknown error during blockchain submission',
      };
    }
  }

  /**
   * Retry blockchain submission for a failed transaction
   * @param transactionData - The stored transaction data to retry
   * @param metaMaskService - MetaMask service instance
   * @returns Result object with success status, transaction hash, or error
   */
  static async retryBlockchainSubmission(
    transactionData: StoredTransactionData,
    metaMaskService: WalletConnectService,
  ): Promise<{
    success: boolean;
    transactionHash?: string;
    error?: string;
  }> {
    // Check if already submitted
    if (transactionData.blockchainSubmitted) {
      return {
        success: false,
        error: 'Data has already been submitted to blockchain',
      };
    }

    // Use the same submission logic
    return this.submitToBlockchain(transactionData, metaMaskService);
  }

  /**
   * Check if transaction data can be submitted to blockchain
   * @param transactionData - The stored transaction data to check
   * @returns Object with canSubmit flag and reason if not
   */
  static canSubmitToBlockchain(transactionData: StoredTransactionData): {
    canSubmit: boolean;
    reason?: string;
  } {
    // Already submitted successfully
    if (transactionData.blockchainSubmitted) {
      return {
        canSubmit: false,
        reason: 'Already submitted to blockchain',
      };
    }

    // Check if data is complete
    if (transactionData.status === 'failed') {
      return {
        canSubmit: false,
        reason: 'Transaction data is marked as failed',
      };
    }

    return {
      canSubmit: true,
    };
  }
}

export default PSD2BlockchainService;
