import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import DataTransactionService from '../../services/DataTransactionService';
import RequestsTable from './RequestsTable';
import WaitingModal from './WaitingModal';
import './DataLobbyModal.css';

function DataLobbyModal({ isOpen, onClose, dataType, lobbyData, onTransferComplete }) {
  const { t } = useTranslation();
  const { walletAddress } = useAuth();
  const [showWaitingModal, setShowWaitingModal] = useState(false);
  const [waitingMessage, setWaitingMessage] = useState('');

  // Get current user ID from connected wallet
  const currentUserId = walletAddress;

  // Handle ESC key to close modal
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      // Prevent body scroll when modal is open
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  // Handle click outside modal
  const handleOverlayClick = (e) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleTransferNow = async (item) => {
    console.log('[DataLobbyModal] Transfer Now clicked for:', item);

    try {
      // Show waiting modal
      setWaitingMessage('Processing your data transfer request. Please wait...');
      setShowWaitingModal(true);

      // Create a DataTransaction to complete the purchase
      const transactionData = {
        userId: currentUserId,
        buyerId: currentUserId,
        sellerId: item.ownerId || item.sellerId,
        datasetId: item.datasetId,
        amount: item.price || 0
      };

      const transaction = await DataTransactionService.createTransaction(transactionData);
      console.log('[DataLobbyModal] Transaction created successfully:', transaction);

      // Close waiting modal
      setShowWaitingModal(false);

      // Notify parent to refresh data
      if (onTransferComplete) {
        onTransferComplete();
      }
    } catch (err) {
      console.error('[DataLobbyModal] Failed to complete transfer:', err);
      setShowWaitingModal(false);
      // TODO: Show error message to user
    }
  };

  const handleTransferAll = async () => {
    console.log('[DataLobbyModal] Transfer All clicked for:', dataType);
    console.log('[DataLobbyModal] Lobby data:', lobbyData);

    // Filter for approved requests only
    const approvedRequests = lobbyData.filter(item => item.status === 'approved');

    if (approvedRequests.length === 0) {
      console.log('[DataLobbyModal] No approved requests to transfer');
      return;
    }

    try {
      // Show waiting modal with count
      setWaitingMessage(`Processing ${approvedRequests.length} data transfer request${approvedRequests.length > 1 ? 's' : ''}. Please wait...`);
      setShowWaitingModal(true);

      // Prepare bulk transaction data
      const transactions = approvedRequests.map(item => ({
        buyerId: currentUserId,
        sellerId: item.ownerId || item.sellerId,
        datasetId: item.datasetId,
        amount: item.price || 0
      }));

      const result = await DataTransactionService.createBulkTransactions({
        userId: currentUserId,
        transactions: transactions
      });

      console.log('[DataLobbyModal] Bulk transfer result:', result);
      console.log(`[DataLobbyModal] Successful: ${result.successful?.length || 0}, Failed: ${result.failed?.length || 0}`);

      // Close waiting modal
      setShowWaitingModal(false);

      // TODO: Show success/failure summary to user

      // Notify parent to refresh data
      if (onTransferComplete) {
        onTransferComplete();
      }
    } catch (err) {
      console.error('[DataLobbyModal] Failed to complete bulk transfer:', err);
      setShowWaitingModal(false);
      // TODO: Show error message to user
    }
  };

  const handleCancelTransfer = () => {
    setShowWaitingModal(false);
    console.log('[DataLobbyModal] Transfer cancelled by user');
  };

  if (!isOpen) return null;

  return (
    <div className="lobby-modal-overlay" onClick={handleOverlayClick}>
      <div className="lobby-modal-container">
        {/* Header */}
        <div className="lobby-modal-header">
          <button
            className="lobby-back-button"
            onClick={onClose}
            aria-label="Close modal"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12.5 15L7.5 10L12.5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
          <h2 className="lobby-modal-title">
            {t('lobby.title', { dataType })}
          </h2>
          <button
            className="lobby-transfer-all-button"
            onClick={handleTransferAll}
          >
            {t('lobby.transferAll')}
          </button>
        </div>

        {/* Table */}
        <div className="lobby-table">
          <RequestsTable
            requests={lobbyData}
            onTransferNow={handleTransferNow}
            showExpiry={false}
            showActions={false}
          />
        </div>
      </div>

      {/* Waiting Modal */}
      <WaitingModal
        isOpen={showWaitingModal}
        onCancel={handleCancelTransfer}
        message={waitingMessage}
      />
    </div>
  );
}

export default DataLobbyModal;
