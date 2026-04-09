import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';

import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../../core/navigation/RootNavigator';
import { RedatiumHeader } from '../../../shared/components/navigation/RedatiumHeader';
import { RequestCard, RequestStatus } from '../components/RequestCard';
import { useTheme } from '../../../theme/useTheme';
import { CustomText } from '../../../shared/components/ui/CustomText';
import { TabSelector, Tab } from '../../../shared/components/ui/TabSelector';
import { Spacing } from '../../../shared/styles/Constants';
import { useTransfer } from '../../../contexts/TransferContext';
import { torrentCreationService } from '../../../services/TorrentCreationService';
import { datasetFileService } from '../../../services/DatasetFileService';
import { getWebTorrentSeeder } from '../../../services/WebTorrentSeeder';
import { SeedingStatusBar } from '../../../components/SeedingStatusBar';
import DatasetService from '../../../services/DatasetService';
import ChannelService from '../../../services/ChannelService';
import type { AcceptPurchaseParams, Channel, SignedState } from '../../../services/ChannelService';
import StateStorageService from '../../../services/StateStorageService';
import DataSharingRequestService from '../../../services/DataSharingRequestService';
import type { DataSharingRequest } from '../../../services/DataSharingRequestService';
import { walletConnectService } from '../../../wallet/walletConnectServiceInstance';
import { escrowService } from '../../../services/EscrowService';
import ExitConfirmationModal from '../../../shared/components/modals/ExitConfirmationModal';

type TabType = 'proposed' | 'accepted' | 'completed' | 'expired';
type RequestsScreenNavigationProp = StackNavigationProp<RootStackParamList>;

const RequestsScreen = () => {
  const navigation = useNavigation<RequestsScreenNavigationProp>();
  const { theme } = useTheme();
  const [activeTab, setActiveTab] = useState<TabType>('proposed');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [infoModal, setInfoModal] = useState<{visible: boolean; title: string; message: string}>({
    visible: false, title: '', message: ''
  });

  const showInfoModal = (title: string, message: string) => {
    setInfoModal({ visible: true, title, message });
  };

  const { startSeeding, getSeedingStatus, getTransferProgress } = useTransfer();

  const fetchPurchases = useCallback(async () => {
    try {
      setError(null);

      // Fetch DataSharingRequests (the primary source of truth for the seller)
      const dataSharingRequests = await DataSharingRequestService.getAllRequests({ pageLimit: 100 }).catch(() => []);

      // Filter DataSharingRequests where current user is the owner (seller)
      const account = walletConnectService.getAccount()?.toLowerCase() || '';
      const sellerRequests = dataSharingRequests.filter(
        (r: DataSharingRequest) => r.ownerUsername?.toLowerCase() === account &&
          (r.status === 'pending' || r.status === 'approved' || r.status === 'completed')
      );

      // Map DataSharingRequest status to purchase-like status
      const mapStatus = (status: string) => {
        switch (status) {
          case 'pending': return 'Proposed';
          case 'approved': return 'Accepted';
          case 'completed': return 'Completed';
          default: return 'Proposed';
        }
      };

      // Normalize DataSharingRequests into purchase-like shape for display
      const normalizedRequests = sellerRequests.map((r: DataSharingRequest) => ({
        purchaseId: r.id,
        id: r.id,
        datasetId: r.datasetId,
        datasetName: r.datasetName || r.datasetType || 'Dataset',
        buyerAddress: r.requestorUsername || r.requestorId || '',
        sellerAddress: r.ownerUsername || '',
        price: r.price || 0,
        status: mapStatus(r.status),
        created: r.created,
        _isDataSharingRequest: true,
      }));

      setPurchases(normalizedRequests);
    } catch (err: any) {
      console.warn('[RequestsScreen] Failed to fetch purchases:', err);
      setError(err.message || 'Failed to load purchases');
      setPurchases([]);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // One-time cleanup: clear stale channel data from previous tests
    StateStorageService.clearAllChannels().then(() => {
      console.log('[RequestsScreen] Cleared all stale channel data on mount');
    });
    fetchPurchases();
  }, [fetchPurchases]);

  /**
   * Decline a request.
   */
  const handleDecline = async (purchase: any) => {
    if (processingId) return;
    setProcessingId(purchase.purchaseId);
    try {
      if (purchase._isDataSharingRequest) {
        await DataSharingRequestService.respondToRequest(purchase.purchaseId, 'declined');
      }
      await fetchPurchases();
      showInfoModal('Declined', 'Request has been declined.');
    } catch (err: any) {
      showInfoModal('Error', err.message || 'Failed to decline request.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleCancel = async (purchase: any) => {
    if (processingId) return;
    setProcessingId(purchase.purchaseId);
    try {
      if (purchase._isDataSharingRequest) {
        await DataSharingRequestService.respondToRequest(purchase.purchaseId, 'cancelled');
      }
      await fetchPurchases();
      showInfoModal('Cancelled', 'Request has been cancelled.');
    } catch (err: any) {
      showInfoModal('Error', err.message || 'Failed to cancel request.');
    } finally {
      setProcessingId(null);
    }
  };

  /**
   * Accept a purchase request.
   *
   * For DataSharingRequests: approve via backend API.
   * For state channel purchases: use ChannelService.acceptPurchase() with
   * the new AcceptPurchaseParams interface, which handles ephemeral key
   * delegation (single wallet popup) and ChainWatcher setup.
   */
  const handleAccept = async (purchase: any) => {
    if (processingId) {
      showInfoModal('Processing', 'Please wait for the current operation to complete.');
      return;
    }

    setProcessingId(purchase.purchaseId);

    try {
      // DataSharingRequest: approve via the request API
      if (purchase._isDataSharingRequest) {
        await DataSharingRequestService.respondToRequest(purchase.purchaseId, 'approved');
        await fetchPurchases();
        showInfoModal('Accepted', 'Request approved. The buyer will be notified.');
        return;
      }

      // State channel purchase: use the new ChannelService.acceptPurchase() flow
      // which handles engine init, ephemeral key delegation, and ChainWatcher setup.

      // 1. Fetch dataset details
      const dataset = await DatasetService.getDatasetById(purchase.datasetId);
      if (!dataset?.sourceInfo) {
        throw new Error('Dataset sourceInfo is missing');
      }

      // 2. Parse sourceInfo to get blockchainDataId
      const sourceData = JSON.parse(dataset.sourceInfo);
      const blockchainDataId = sourceData.blockchainDataId;
      if (!blockchainDataId) {
        throw new Error('blockchainDataId not found in dataset sourceInfo');
      }

      // 3. Load file
      const datasetFile = await datasetFileService.getDatasetFile(blockchainDataId);

      // 4. Generate secret, store it, and compute hashLock
      const secret = escrowService.generateSecret();
      await escrowService.storeSecret(purchase.purchaseId, secret);
      const hashLock = escrowService.computeHashLock(secret);

      // 5. Create torrent
      const torrentResult = await torrentCreationService.createTorrent({
        buffer: datasetFile.fileBuffer,
        fileName: datasetFile.fileName,
        secret,
      });

      // 6. If purchase has a proposal and channel info, use the new engine workflow
      if (purchase.proposal && purchase.channel) {
        const acceptParams: AcceptPurchaseParams = {
          purchaseId: purchase.purchaseId,
          hashLock,
          magnetUri: torrentResult.magnetUri,
          proposal: purchase.proposal as SignedState,
          channel: purchase.channel as Channel,
        };

        // This triggers a single wallet popup for ephemeral key delegation
        const result = await ChannelService.acceptPurchase(acceptParams);
        console.log('[RequestsScreen] Engine accept result:', result.channelId);
      } else {
        // Fallback: legacy 3-arg accept (backend-only, no engine)
        await ChannelService.acceptPurchase(purchase.purchaseId, hashLock, torrentResult.magnetUri);
      }

      await fetchPurchases();
      showInfoModal('Accepted', 'Purchase accepted. Go to the Accepted tab and tap "Transfer Now" when ready to send.');
    } catch (err: any) {
      console.error('[RequestsScreen] Accept failed:', err);
      showInfoModal('Error', err.message || 'Failed to accept purchase. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  /**
   * Start seeding for an already-accepted purchase or DataSharingRequest.
   * Called when the seller taps "Transfer Now" on the Accepted tab.
   */
  const handleStartTransfer = async (purchase: any) => {
    if (processingId) {
      showInfoModal('Processing', 'Please wait for the current operation to complete.');
      return;
    }

    setProcessingId(purchase.purchaseId);

    try {
      // 1. Fetch dataset details
      const dataset = await DatasetService.getDatasetById(purchase.datasetId);
      if (!dataset?.sourceInfo) {
        throw new Error('Dataset sourceInfo is missing');
      }

      // 2. Parse sourceInfo to get blockchainDataId
      const sourceData = JSON.parse(dataset.sourceInfo);
      const blockchainDataId = sourceData.blockchainDataId;
      if (!blockchainDataId) {
        throw new Error('blockchainDataId not found in dataset sourceInfo');
      }

      // 3. Load file
      const datasetFile = await datasetFileService.getDatasetFile(blockchainDataId);

      let torrentResult;
      let magnetUri = purchase.magnetUri;

      if (magnetUri) {
        // VirtualEscrow purchase: recreate torrent with stored secret
        const storedSecret = await escrowService.getStoredSecret(purchase.purchaseId);
        if (!storedSecret) {
          throw new Error('Stored secret not found. Cannot recreate torrent.');
        }

        torrentResult = await torrentCreationService.createTorrent({
          buffer: datasetFile.fileBuffer,
          fileName: datasetFile.fileName,
          secret: storedSecret,
        });
      } else {
        // DataSharingRequest: reuse stored secret if available, otherwise generate new
        let secret = await escrowService.getStoredSecret(purchase.purchaseId);
        if (!secret) {
          secret = escrowService.generateSecret();
          await escrowService.storeSecret(purchase.purchaseId, secret);
        }

        torrentResult = await torrentCreationService.createTorrent({
          buffer: datasetFile.fileBuffer,
          fileName: datasetFile.fileName,
          secret,
        });

        magnetUri = torrentResult.magnetUri;

        // Notify backend that seeding is starting
        try {
          await DataSharingRequestService.startSeeding(purchase.purchaseId, magnetUri);
        } catch (seedErr) {
          console.warn('[RequestsScreen] Failed to notify backend of seeding start:', seedErr);
        }
      }

      const seeder = getWebTorrentSeeder();
      try {
        const wcProvider = walletConnectService.getProvider();
        if (wcProvider && wcProvider.session) {
          const { ethers } = require('ethers');
          const provider = new ethers.providers.Web3Provider(wcProvider);
          const signer = provider.getSigner();
          await seeder.configureForceMove(signer, provider, wcProvider);
        } else {
          console.warn('[RequestsScreen] No WC session — ForceMove unavailable');
        }
      } catch (fmErr: any) {
        console.warn('[RequestsScreen] Failed to configure ForceMove:', fmErr.message);
      }

      // Start seeding (connects to trackers and accepts WebRTC peers)
      await seeder.startSeeding({
        buffer: torrentResult.augmentedBuffer,
        name: datasetFile.fileName,
        size: torrentResult.augmentedBuffer.length,
        pieceLength: torrentResult.pieceLength,
        pieces: torrentResult.piecesBuffer,
        infoHash: torrentResult.infoHash,
      });

      // Configure per-chunk state channel payments if a channel exists
      let channelId: string | undefined;
      let numPieces = 0;
      try {
        console.log('[RequestsScreen] Looking for purchase channel. purchaseId:', purchase.purchaseId, 'datasetId:', purchase.datasetId);
        const allPurchases = await ChannelService.getMyPurchases();
        const matchingPurchase = allPurchases.find(
          (p: any) => p.purchaseId === purchase.purchaseId || p.datasetId === purchase.datasetId,
        );
        channelId = matchingPurchase?.buyerChannelId;

        if (channelId) {
          const states = await ChannelService.getChannelStates(channelId);
          const channels = await ChannelService.getMyChannels();
          const channelInfo = channels.find((c: any) => c.channelId === channelId);

          numPieces = Math.ceil(
            torrentResult.augmentedBuffer.length / torrentResult.pieceLength,
          );
          let totalPrice = channelInfo?.allocation0;
          if (!totalPrice) {
            // Price is stored in wei in the backend
            totalPrice = String(matchingPurchase.price || '0');
            console.log('[RequestsScreen] Price from backend (wei):', totalPrice);
          }
          const chunkPrice = (BigInt(totalPrice) / BigInt(numPieces)).toString();

          // Build initial state from latest backend state or channel allocations
          const latestState = states.length > 0 ? states[states.length - 1] : null;
          const initialState = {
            channelId,
            turnNum: latestState ? latestState.turnNum : 0,
            allocations: [
              latestState?.allocation0 || channelInfo?.allocation0 || totalPrice,
              latestState?.allocation1 || channelInfo?.allocation1 || '0',
            ] as [string, string],
            isFinal: false,
          };

          const sellerAddress = walletConnectService.getAccount() || '';

          // Pre-sign dispute fallback state with real wallet BEFORE WebRTC starts
          let preSignedWalletSig = '';
          console.log('[RequestsScreen] Requesting wallet signature for dispute fallback');
          try {
            const disputeState = {
              channelId,
              turnNum: 1,
              allocations: [totalPrice, '0'] as [string, string],
              isFinal: false,
            };
            preSignedWalletSig = await ChannelService.signStateWithWallet(disputeState);
            console.log('[RequestsScreen] Pre-signed dispute fallback with wallet');
          } catch (walletErr: any) {
            console.error('[RequestsScreen] Wallet pre-sign FAILED:', walletErr.message);
          }

          seeder.configurePayments(
            {
              channelId,
              chunkPrice,
              totalChunks: numPieces,
              sellerAddress,
            },
            initialState,
            preSignedWalletSig,
          );
          console.log('[RequestsScreen] Payment configured:', {
            channelId,
            chunkPrice,
            numPieces,
            hasWalletSig: !!preSignedWalletSig,
          });
        }
      } catch (paymentErr: any) {
        console.warn('[RequestsScreen] Failed to configure payments (transfer will proceed without):', paymentErr.message);
      }

      // Register transfer session with progress tracking
      await startSeeding({
        requestId: purchase.purchaseId,
        magnetUri,
        fileName: datasetFile.fileName,
        fileSize: datasetFile.fileSize,
        channelId,
        totalChunks: numPieces,
      });

      await fetchPurchases();
    } catch (err: any) {
      console.error('[RequestsScreen] Start transfer failed:', err);
      showInfoModal('Error', err.message || 'Failed to start transfer. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleStopTransfer = async (purchase: any) => {
    if (processingId) return;
    setProcessingId(purchase.purchaseId);
    try {
      const seeder = getWebTorrentSeeder();
      seeder.stopSeeding();
      await fetchPurchases();
      showInfoModal('Transfer Stopped', 'Seeding stopped.');
    } catch (err: any) {
      console.error('[RequestsScreen] Stop transfer failed:', err);
      showInfoModal('Error', err.message || 'Failed to stop transfer.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchPurchases();
  };

  const getPurchasesByStatus = (tab: TabType): any[] => {
    const now = Date.now();
    const sorted = [...purchases].sort((a, b) => new Date(b.created || 0).getTime() - new Date(a.created || 0).getTime());

    if (tab === 'proposed') {
      return sorted.filter(p => p.status === 'Proposed');
    }
    if (tab === 'accepted') {
      return sorted.filter(p => p.status === 'Accepted' && (!p.timeoutAt || new Date(p.timeoutAt).getTime() > now));
    }
    if (tab === 'completed') {
      return sorted.filter(p => p.status === 'Completed');
    }
    if (tab === 'expired') {
      return sorted.filter(p =>
        p.status === 'Expired' ||
        (p.status === 'Accepted' && p.timeoutAt && new Date(p.timeoutAt).getTime() <= now)
      );
    }
    return [];
  };

  const renderEmptyState = (type: TabType) => {
    const messages: Record<TabType, string> = {
      proposed: 'No new purchase requests',
      accepted: 'No accepted purchases',
      completed: 'No completed purchases yet',
      expired: 'No expired purchases',
    };

    return (
      <View style={styles.emptyState}>
        <CustomText textStyle="body" color={theme.colors.textSecondary}>
          {messages[type]}
        </CustomText>
      </View>
    );
  };

  const renderPurchases = () => {
    const filtered = getPurchasesByStatus(activeTab);

    if (loading && purchases.length === 0) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <CustomText textStyle="body" color={theme.colors.textSecondary} style={styles.loadingText}>
            Loading purchases...
          </CustomText>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.errorContainer}>
          <CustomText textStyle="body" color={theme.colors.error} style={styles.errorText}>
            {error}
          </CustomText>
        </View>
      );
    }

    if (filtered.length === 0) {
      return renderEmptyState(activeTab);
    }

    return filtered.map(purchase => {
      const now = Date.now();
      const isTimedOut = purchase.timeoutAt && new Date(purchase.timeoutAt).getTime() <= now;
      const seedingSession = getSeedingStatus(purchase.purchaseId);
      const isSeeding = purchase.status === 'Accepted' && seedingSession?.status === 'seeding';
      const progress = getTransferProgress(purchase.purchaseId);

      let cardStatus: RequestStatus = 'pending';
      if (purchase.status === 'Completed') {
        cardStatus = 'completed';
      } else if (purchase.status === 'Expired' || (purchase.status === 'Accepted' && isTimedOut)) {
        cardStatus = 'expired';
      } else if (purchase.status === 'Accepted') {
        cardStatus = isSeeding ? 'waiting' : 'accepted';
      }

      // Convert price from wei to ETH
      const priceEth = purchase.price ? Number(purchase.price) / 1e18 : 0;

      return (
        <View key={purchase.purchaseId || purchase.id} style={styles.requestCard}>
          <RequestCard
            companyName={purchase.buyerAddress ? `${purchase.buyerAddress.slice(0, 6)}...${purchase.buyerAddress.slice(-4)}` : 'Unknown'}
            companyId={purchase.buyerAddress || ''}
            dataType={purchase.datasetName || 'Dataset'}
            datasetName={purchase.datasetName}
            createdAt={purchase.created}
            price={priceEth}
            status={cardStatus}
            onAccept={() => handleAccept(purchase)}
            onDecline={() => handleDecline(purchase)}
            onCancel={() => handleCancel(purchase)}
            onTransferNow={isSeeding ? undefined : () => handleStartTransfer(purchase)}
            onStopTransfer={isSeeding ? () => handleStopTransfer(purchase) : undefined}
            transferComplete={purchase.status === 'Completed'}
            txLoading={processingId === purchase.purchaseId}
            requestId={purchase.purchaseId}
            transferProgress={progress ? progress.percent : undefined}
            chunksCompleted={progress?.chunksCompleted}
            totalChunks={progress?.totalChunks}
          />
        </View>
      );
    });
  };

  // Define tabs configuration
  const tabs: Tab[] = useMemo(() => [
    { key: 'proposed', label: 'New Requests', count: getPurchasesByStatus('proposed').length },
    { key: 'accepted', label: 'Accepted', count: getPurchasesByStatus('accepted').length },
    { key: 'completed', label: 'Completed', count: getPurchasesByStatus('completed').length },
    { key: 'expired', label: 'Expired', count: getPurchasesByStatus('expired').length },
  ], [purchases]);

  // Memoize styles based on theme
  const styles = useMemo(() => getStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <RedatiumHeader />
      <View style={styles.contentArea}>
        <CustomText textStyle="titleSmall" color={theme.colors.primary} style={styles.pageTitle}>
          Requests
        </CustomText>
        <View style={styles.infoSection}>
          <CustomText textStyle="body" color={theme.colors.textSecondary}>
            To complete the data transfer, both parties must be online at the same time.
          </CustomText>
        </View>
        <SeedingStatusBar />
        <TabSelector
          tabs={tabs}
          activeTab={activeTab}
          onTabChange={(tabKey) => setActiveTab(tabKey as TabType)}
          showCounts={false}
        />
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
          }
        >
          {renderPurchases()}
        </ScrollView>
      </View>
      <ExitConfirmationModal
        visible={infoModal.visible}
        onConfirm={() => setInfoModal(prev => ({ ...prev, visible: false }))}
        onCancel={() => setInfoModal(prev => ({ ...prev, visible: false }))}
        title={infoModal.title}
        message={infoModal.message}
        confirmText="OK"
        cancelText=""
      />
    </View>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.indigoBlue,
  },
  contentArea: {
    flex: 1,
    backgroundColor: theme.colors.white,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  pageTitle: {
    paddingHorizontal: Spacing.SCREEN_PADDING,
    paddingTop: Spacing.SPACING_24,
    marginBottom: Spacing.SPACING_12,
  },
  infoSection: {
    paddingHorizontal: Spacing.SCREEN_PADDING,
    marginBottom: Spacing.SPACING_16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.SCREEN_PADDING,
    paddingBottom: 100,
  },
  requestCard: {
    marginBottom: Spacing.SPACING_16,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.SPACING_56,
  },
  loadingContainer: {
    paddingVertical: Spacing.SPACING_40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: Spacing.SPACING_12,
  },
  errorContainer: {
    paddingVertical: Spacing.SPACING_24,
    paddingHorizontal: Spacing.SPACING_16,
    alignItems: 'center',
    backgroundColor: `${theme.colors.error}20`,
    borderRadius: Spacing.SPACING_12,
    margin: Spacing.SPACING_20,
  },
  errorText: {
    textAlign: 'center',
    marginBottom: Spacing.SPACING_12,
  },
});

export default RequestsScreen;
