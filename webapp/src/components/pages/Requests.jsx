import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import DataSharingRequestService from '../../services/DataSharingRequestService';
import DataTransactionService from '../../services/DataTransactionService';
import BlockchainService from '../../services/BlockchainService';
import ChannelService from '../../services/ChannelService';
import config from '../../config/env';
import { useChannel } from '../../contexts/ChannelContext';
import { useWebTorrentReceiver } from '../../hooks/useWebTorrentReceiver';
import TopBar from '../ui/TopBar';
import RequestsTable from '../ui/RequestsTable';
import WaitingModal from '../ui/WaitingModal';
import ConfirmModal from '../ui/ConfirmModal';
import './Requests.css';

function Requests() {
  const { t } = useTranslation();
  const { walletAddress } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [showWaitingModal, setShowWaitingModal] = useState(false);
  const [waitingMessage, setWaitingMessage] = useState('');
  const [waitingTitle, setWaitingTitle] = useState('Waiting to Connect');
  const [confirmModal, setConfirmModal] = useState({ isOpen: false, title: '', message: '', details: null, onConfirm: null, onCancel: null, variant: 'default', confirmText: 'Confirm', cancelText: 'Cancel' });
  const [infoModal, setInfoModal] = useState({ isOpen: false, title: '', message: '', details: null, variant: 'default' });

  // Channel context for balance refresh after download
  const { refreshChannels, closePurchase, initiatePurchase } = useChannel();

  // WebTorrent hook for P2P data transfer
  const { isReady, peerId, downloadFromMagnet, cancelDownload } = useWebTorrentReceiver();

  // Ref to track if polling should be cancelled
  const cancelPollingRef = useRef(false);

  // Ref to track the request being transferred (for cancel)
  const activeRequestIdRef = useRef(null);

  // Get current user ID from connected wallet
  const currentUserId = walletAddress;

  // Tab configuration matching Figma design
  const tabs = [
    { key: 'all', label: t('requests.tabs.all') },
    { key: 'approved', label: t('requests.tabs.accepted') },
    { key: 'completed', label: t('requests.tabs.completed') },
    { key: 'expired', label: t('requests.tabs.expired') }
  ];

  // Fetch requests on component mount, cross-reference with purchases for timeout info
  useEffect(() => {
    const fetchRequests = async () => {
      try {
        setLoading(true);
        console.log('[Requests] Fetching data sharing requests...');

        const allRequests = await DataSharingRequestService.getAllRequests();
        console.log('[Requests] Received requests:', allRequests);

        // Filter to show only requests where current user is the Requestor (Data Consumer making requests)
        const requestorRequests = allRequests.filter(req => req.requestorUsername?.toLowerCase() === currentUserId?.toLowerCase());
        console.log('[Requests] Filtered requestor requests:', requestorRequests);

        // Fetch buyer purchases to get timeout info
        let purchaseMap = {};
        if (currentUserId) {
          try {
            const purchaseRes = await fetch(`${config.API_BASE_URL}/api/statechannel/purchases/buyer/${currentUserId}`, {
              headers: { 'ngrok-skip-browser-warning': 'true' },
            });
            if (purchaseRes.ok) {
              const purchaseData = await purchaseRes.json();
              const purchases = purchaseData.payload || [];
              // Build a map of purchaseId -> purchase for quick lookup
              for (const p of purchases) {
                purchaseMap[p.purchaseId] = p;
              }
            }
          } catch (purchaseErr) {
            console.warn('[Requests] Failed to fetch purchases for timeout info:', purchaseErr);
          }
        }

        // Cross-reference: mark requests as expired if their purchase timed out
        const now = Date.now();
        const enrichedRequests = requestorRequests.map(req => {
          if (req.status !== 'approved') return req;
          const purchaseId = extractPurchaseId(req.purpose);
          if (!purchaseId) return req;
          const purchase = purchaseMap[purchaseId];
          if (purchase && purchase.timeoutAt && new Date(purchase.timeoutAt).getTime() <= now && purchase.status !== 'Completed') {
            return { ...req, status: 'expired' };
          }
          return req;
        });

        setRequests(enrichedRequests);
        setError(null);
      } catch (err) {
        console.error('[Requests] Failed to fetch requests:', err);
        setError(err.message || 'Failed to load requests');
        setRequests([]);
      } finally {
        setLoading(false);
      }
    };

    fetchRequests();
  }, [currentUserId]);

  // Filter requests based on active tab
  const getFilteredRequests = () => {
    if (!requests || requests.length === 0) return [];

    switch (statusFilter) {
      case 'approved':
        return requests.filter(req => req.status === 'approved');
      case 'completed':
        return requests.filter(req => req.status === 'completed');
      case 'expired':
        return requests.filter(req => req.status === 'expired');
      case 'all':
      default:
        return requests;
    }
  };

  // Helper function to truncate wallet address
  const truncateWalletAddress = (address) => {
    if (!address) return 'Unknown';
    // If it's a wallet address (starts with 0x), truncate it
    if (address.startsWith('0x') && address.length > 10) {
      return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
    }
    // If it's a GUID, show truncated version
    if (address.length > 10 && address.includes('-')) {
      return `#${address.substring(0, 8)}`;
    }
    return address;
  };

  // Map API response to RequestsTable format
  const mapRequestsForTable = (requestsList) => {
    return requestsList.map(req => ({
      id: req.id,
      requestId: req.id,
      user: truncateWalletAddress(req.ownerUsername) || `#${req.ownerId?.substring(0, 8)}` || 'Unknown',
      price: req.price || 0,
      dataType: req.datasetName || req.datasetType || 'Unknown',
      datasetName: req.datasetName || req.datasetType || 'Unknown',
      created: req.created,
      status: req.status,
      transferStatus: req.transferStatus
    }));
  };

  const handleSearch = (searchValue) => {
    console.log('[Requests] Search:', searchValue);
    // TODO: Implement search logic
  };

  const handleTabChange = (tabKey) => {
    setStatusFilter(tabKey);
  };

  /**
   * Trigger browser download for received file
   */
  const triggerDownload = (data, fileName, type) => {
    try {
      let downloadUrl;
      let blob;

      if (type === 'json') {
        // Convert JSON object to formatted string and create blob
        const jsonString = JSON.stringify(data, null, 2);
        blob = new Blob([jsonString], { type: 'application/json' });
        downloadUrl = URL.createObjectURL(blob);
      } else if (type === 'text') {
        // Create text blob
        blob = new Blob([data], { type: 'text/plain' });
        downloadUrl = URL.createObjectURL(blob);
      } else if (type.startsWith('image/')) {
        // For images, data is already a blob URL
        downloadUrl = data;
      } else {
        // For other binary files, data is already a blob URL
        downloadUrl = data;
      }

      // Create temporary link and trigger download
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      // Clean up blob URL after a delay (except for blob URLs created by hook)
      if (type === 'json' || type === 'text') {
        setTimeout(() => URL.revokeObjectURL(downloadUrl), 100);
      }

      console.log('[Requests] File download triggered:', fileName);
    } catch (err) {
      console.error('[Requests] Error triggering download:', err);
      setError('Failed to download file: ' + err.message);
    }
  };

  /**
   * Poll backend for magnet URI with retry logic
   * @param {object} request - The request object
   * @returns {Promise<string>} - The magnet URI
   */
  const pollForMagnetUri = async (request) => {
    const maxAttempts = 40; // 2 minutes total (3 second intervals)
    const pollInterval = 3000; // 3 seconds

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      // Check if cancelled
      if (cancelPollingRef.current) {
        console.log('[Requests] Polling cancelled by user');
        throw new Error('CANCELLED');
      }

      try {
        console.log(`[Requests] Polling for magnet URI (attempt ${attempt}/${maxAttempts})...`);

        // Call backend API to get magnet URI
        const response = await fetch(`${config.API_BASE_URL}/request/${request.requestId}/magnet-uri`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'ngrok-skip-browser-warning': 'true',
            'X-User-Id': currentUserId,
          },
        });

        if (response.ok) {
          const text = await response.text();
          if (text) {
            try {
              const data = JSON.parse(text);
              if (data && data.payload) {
                console.log('[Requests] Magnet URI received successfully');
                return data.payload;
              }
            } catch {
              console.warn('[Requests] Non-JSON response from magnet-uri endpoint');
            }
          }
        } else if (response.status === 404) {
          // 404 means owner hasn't started seeding yet - continue polling
          console.log('[Requests] Magnet URI not available yet, continuing to poll...');
        } else {
          console.log('[Requests] Magnet URI poll returned status:', response.status);
        }
      } catch (error) {
        console.error('[Requests] Error polling for magnet URI:', error);
        // Continue polling on network errors
      }

      // Update waiting message with countdown
      const secondsRemaining = (maxAttempts - attempt) * (pollInterval / 1000);
      setWaitingMessage(
        `Waiting for the data owner to start seeding... (${Math.floor(secondsRemaining)}s remaining)`
      );

      // Wait before next attempt (unless this was the last attempt)
      if (attempt < maxAttempts) {
        await new Promise(resolve => setTimeout(resolve, pollInterval));
      }
    }

    // Timeout - owner never started seeding
    throw new Error('Timeout: Data owner has not started seeding after 2 minutes. Please contact the data owner or try again later.');
  };

  const confirmAsync = (title, message, details, confirmText = 'Confirm') => {
    return new Promise((resolve) => {
      setConfirmModal({
        isOpen: true, title, message, details, confirmText, cancelText: 'Cancel', variant: 'default',
        onConfirm: () => { setConfirmModal(prev => ({ ...prev, isOpen: false })); resolve(true); },
        onCancel: () => { setConfirmModal(prev => ({ ...prev, isOpen: false })); resolve(false); },
      });
    });
  };

  /**
   * Extract purchaseId from a DataSharingRequest's purpose field
   * Purpose format: "Off-chain purchase via payment channel (PurchaseId: 0x...)"
   */
  const extractPurchaseId = (purpose) => {
    if (!purpose) return null;
    const match = purpose.match(/PurchaseId:\s*(0x[a-f0-9]+)/i);
    return match ? match[1] : null;
  };

  /**
   * P2P channel transfer: download via WebRTC with per-chunk payments.
   * No HTLC, no secret reveal — payments happen incrementally off-chain.
   */
  const handleChannelTransfer = async (request, originalRequest) => {
    // Step 1: Check if magnetUri is already available on the request
    let magnetUri = originalRequest.magnetUri;

    if (!magnetUri) {
      // Poll for magnet URI (seller may not have accepted yet)
      setWaitingTitle('Waiting for Data Owner');
      setWaitingMessage('Waiting for the data owner to accept and start seeding...');

      magnetUri = await pollForMagnetUri(request);
    }

    // Check cancellation after polling
    if (cancelPollingRef.current) throw new Error('CANCELLED');

    console.log('[Requests] P2P channel transfer - magnetUri:', magnetUri);

    // Step 2: P2P download with per-chunk state channel payments
    setWaitingTitle('Waiting to Connect');
    setWaitingMessage('Establishing peer-to-peer connection. No gas fees required.');

    // Channel options are passed from the purchase flow (initiatePurchase)
    const channelOptions = originalRequest._channelOptions || {};

    const result = await downloadFromMagnet(
      magnetUri,
      (progressData) => {
        if (progressData.progress > 0) {
          setWaitingTitle('Transferring Data Securely');
          setWaitingMessage(`Downloading data via P2P connection... ${(progressData.progress * 100).toFixed(1)}%`);
        }
      },
      (statusUpdate) => {
        if (statusUpdate.peerConnected) {
          setWaitingTitle('Transferring Data Securely');
          setWaitingMessage('Connected to data provider. Transferring data securely...');
        }
      },
      channelOptions
    );

    console.log('[Requests] P2P channel download completed:', result);

    // Step 3: Close the channel cooperatively (payment already happened per-chunk)
    if (channelOptions.channelId) {
      setWaitingTitle('Closing Channel');
      setWaitingMessage('Submitting cooperative close on-chain...');
      try {
        await closePurchase(channelOptions.channelId);
        console.log('[Requests] Channel closed cooperatively');
        refreshChannels();
      } catch (closeErr) {
        console.warn('[Requests] Channel close failed (can retry later):', closeErr);
      }
    }

    // Step 4: Signal download completion
    try {
      await fetch(`${config.API_BASE_URL}/request/${request.requestId}/complete-download`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-User-Id': currentUserId },
      });
    } catch (signalError) {
      console.warn('[Requests] Error sending completion signal:', signalError);
    }

    // Step 5: Trigger file download and close modal
    activeRequestIdRef.current = null;
    setShowWaitingModal(false);
    triggerDownload(result.data, result.fileName, result.type);

    // Refresh requests list
    const allRequests = await DataSharingRequestService.getAllRequests();
    const requestorRequests = allRequests.filter(req => req.requestorUsername === currentUserId);
    setRequests(requestorRequests);

    console.log('[Requests] Channel P2P transfer completed successfully');
  };

  const handleTransferNow = async (request) => {
    console.log('[Requests] Transfer Now clicked for:', request);

    // Reset cancellation flag for new transfer
    cancelPollingRef.current = false;
    activeRequestIdRef.current = request.requestId;

    try {
      // Find the original request data
      const originalRequest = requests.find(req => req.id === request.requestId);

      if (!originalRequest) {
        throw new Error('Request not found');
      }

      // Show initial modal
      setShowWaitingModal(true);
      setError(null);

      // Open state channel for per-chunk payments before starting transfer
      if (originalRequest.price && originalRequest.ownerUsername) {
        try {
          setWaitingTitle('Opening Payment Channel');
          setWaitingMessage('Opening on-chain state channel (MetaMask will prompt for approval)...');

          const channelOptions = await initiatePurchase({
            id: originalRequest.datasetId || originalRequest.id,
            ownerAddress: originalRequest.ownerUsername,
            price: originalRequest.price,
          });

          originalRequest._channelOptions = channelOptions;
          originalRequest._channelOptions.onForceMove = async ({ channelId, reason, txHash: existingTxHash }) => {
            console.log('[Dispute] onForceMove for channel:', channelId, 'reason:', reason);
            if (existingTxHash) {
              setWaitingTitle('Dispute Opened');
              setWaitingMessage(
                'Dispute opened. You can close this \u2014 we\'ll handle the rest automatically and notify you when funds are ready.'
              );
            } else {
              setWaitingTitle('Opening Dispute');
              setWaitingMessage('Other party not responding. Opening dispute...');
            }
          };
          console.log('[Requests] Channel opened:', channelOptions.channelId);
        } catch (channelErr) {
          console.error('[Requests] Payment channel setup failed:', channelErr);
          setShowWaitingModal(false);
          setError('Payment channel setup failed: ' + (channelErr.message || 'Unknown error'));
          return; // Block transfer — no data without payment
        }
      }

      // All transfers use P2P channel path
      await handleChannelTransfer(request, originalRequest);
    } catch (err) {
      console.error('[Requests] Failed to transfer data:', err);
      setShowWaitingModal(false);

      // Don't show error if user cancelled
      if (err.message !== 'CANCELLED') {
        setError(err.message || 'Failed to transfer data via P2P connection');
      }
    }
  };

  const handleCancelTransfer = async () => {
    console.log('[Requests] Transfer cancelled by user');
    cancelPollingRef.current = true;

    // Step 1: "Closing channel..."
    setWaitingTitle('Closing Channel');
    setWaitingMessage('Closing channel...');

    try {
      await cancelDownload();
    } catch {
      // cancelDownload rejects with CANCELLED — expected
    }

    // Mark the request as cancelled on the backend
    const requestId = activeRequestIdRef.current;
    if (requestId && currentUserId) {
      try {
        await fetch(`${config.API_BASE_URL}/request/${requestId}/cancel-download`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-User-Id': currentUserId },
        });
        console.log('[Requests] Request marked as cancelled on backend');
      } catch (err) {
        console.warn('[Requests] Failed to update request status:', err.message);
      }
    }
    activeRequestIdRef.current = null;

    setShowWaitingModal(false);

    // Refresh requests list to reflect the new status
    try {
      const allRequests = await DataSharingRequestService.getAllRequests();
      const requestorRequests = allRequests.filter(req => req.requestorUsername === currentUserId);
      setRequests(requestorRequests);
    } catch {
      // Non-critical — UI will be stale until next page load
    }
  };

  const filteredRequests = getFilteredRequests();
  const tableData = mapRequestsForTable(filteredRequests);

  return (
    <div className="requests-page">
      {/* Top Bar */}
      <TopBar onSearch={handleSearch} />

      {/* Page Title */}
      <h1 className="page-title">{t('requests.title')}</h1>

      {/* Status Filter Tabs */}
      <div className="requests-header">
        <div className="requests-tabs">
          {tabs.map(tab => (
            <button
              key={tab.key}
              className={`requests-tab ${statusFilter === tab.key ? 'active' : ''}`}
              onClick={() => handleTabChange(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      {/* Requests Table */}
      <div className="requests-table-wrapper">
        {loading ? (
          <div className="loading-message">
            {t('requests.loading')}
          </div>
        ) : (
          <RequestsTable
            requests={tableData}
            onTransferNow={handleTransferNow}
            showActions={false}
            emptyMessage={t('requests.noRequests')}
          />
        )}
      </div>

      {/* Waiting Modal */}
      <WaitingModal
        isOpen={showWaitingModal}
        onCancel={handleCancelTransfer}
        message={waitingMessage}
        title={waitingTitle}
      />

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        details={confirmModal.details}
        onConfirm={confirmModal.onConfirm || (() => {})}
        onCancel={confirmModal.onCancel || (() => setConfirmModal(prev => ({ ...prev, isOpen: false })))}
        confirmText={confirmModal.confirmText}
        cancelText={confirmModal.cancelText}
        variant={confirmModal.variant}
      />

      {/* Info Modal (for success messages) */}
      <ConfirmModal
        isOpen={infoModal.isOpen}
        title={infoModal.title}
        message={infoModal.message}
        details={infoModal.details}
        onConfirm={() => setInfoModal(prev => ({ ...prev, isOpen: false }))}
        onCancel={() => setInfoModal(prev => ({ ...prev, isOpen: false }))}
        confirmText="OK"
        cancelText=""
        variant={infoModal.variant}
      />
    </div>
  );
}

export default Requests;
