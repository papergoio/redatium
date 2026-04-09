import React, {useState, useEffect, useRef, useCallback} from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  Text,
  Alert,
  ActivityIndicator,
  FlatList,
  Dimensions,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {colors, typography} from '../../../theme/palette';
import {BalanceCard} from '../../home/components/BalanceCard';
import {DataCategoryCard} from '../components/DataCategoryCard';
import {
  Undo as BackIcon,
  Notification as NotificationIcon,
  UserAvatar as UserIcon,
} from '../../../assets/icons';
import {dataWalletDetails} from '../../../data/dummyData';
import {RootStackParamList} from '../../../core/navigation/RootNavigator';
import {ActionSheet, useActionSheet, Button} from '../../../shared';
import type {ActionSheetOption} from '../../../shared';
import DatasetService from '../../../services/DatasetService';
import type {MarketplaceDataset} from '../../../services/DatasetService';
import {useAppDispatch, useAppSelector} from '../../../core/store/hooks';
import {StoredTransactionData, removeStoredTransaction, updateBlockchainSubmission} from '../../../slices/bankingSlice';
import RNFS from 'react-native-fs';
import Toast from 'react-native-toast-message';
import ConfirmationModal from '../../../shared/components/modals/ConfirmationModal';
import {useWalletContext} from '../../../wallet/WalletProvider';
import PSD2BlockchainService from '../../../services/PSD2BlockchainService';
import BlockchainService from '../../../services/BlockchainService';
import WalletReconnectionBanner from '../../home/components/WalletReconnectionBanner';
import { setExternalOperationInProgress } from '../../auth/slices/authSlice';
import { BankingDatasetCard } from '../../../components/BankingDatasetCard';
import DataSharingRequestService from '../../../services/DataSharingRequestService';
import type { DataSharingRequest } from '../../../services/DataSharingRequestService';

type DataWalletDetailRouteProp = RouteProp<RootStackParamList, 'DataWalletDetail'>;
type DataWalletDetailNavigationProp = StackNavigationProp<RootStackParamList, 'DataWalletDetail'>;

// Card dimensions for carousel (matching HealthDataScreen)
const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_PADDING = 40; // 20px on each side
const CARD_GAP = 12; // Space between cards
const CARD_WIDTH = SCREEN_WIDTH - CARD_PADDING;
const CARD_HEIGHT = 290; // Enough room for blockchain status row

// Map data type to display title
const dataTitleMap = {
  banking: 'Banking Data',
  location: 'Location Data',
  browsing: 'Browsing History',
  health: 'Health Data',
};

// Map data type to API type machine name
const typeToMachineName = {
  banking: 'banking_data',
  location: 'location_data',
  browsing: 'browsing_data',
  health: 'health_data',
};

const DataWalletDetailScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DataWalletDetailNavigationProp>();
  const route = useRoute<DataWalletDetailRouteProp>();
  const {type} = route.params;
  const dispatch = useAppDispatch();

  // MetaMask context
  const {service: metaMaskService, isConnecting, connect, isConnected} = useWalletContext();
  const persistedAccount = useAppSelector((state) => state.wallet.persist.account);
  const justCompletedOnboarding = useAppSelector(state => state.app.justCompletedOnboarding);

  // Session state for wallet reconnection banner
  const [isBannerDismissed, setIsBannerDismissed] = useState(false);

  // Determine if we should show reconnection UI - ONLY when wallet has lost connection
  const shouldShowReconnectionUI =
    persistedAccount &&              // Had a wallet connected before
    !isConnected &&                 // Wallet is NOT currently connected
    !justCompletedOnboarding;       // Not just completed onboarding

  const showBanner = shouldShowReconnectionUI && !isBannerDismissed;

  // Handle wallet reconnection
  const handleReconnect = async () => {
    // Prevent multiple simultaneous connection attempts
    if (isConnecting) {
      console.log('[DataWalletDetailScreen] Connection already in progress, skipping reconnect');
      return;
    }

    try {
      // Set flag to skip biometric check during external operation
      dispatch(setExternalOperationInProgress(true));

      await connect();

      // On successful reconnection, banner will auto-hide because hasActiveProvider becomes true
      Toast.show({
        type: 'success',
        text1: 'Wallet Reconnected',
        text2: 'Your wallet has been successfully reconnected',
        position: 'bottom',
      });
    } catch (error) {
      console.error('Failed to reconnect wallet:', error);
      // Keep banner visible on error
      const errorMessage = error instanceof Error ? error.message : 'Failed to reconnect wallet';

      // Show toast for timeout or cancellation errors
      if (errorMessage.includes('timeout') || errorMessage.includes('cancelled')) {
        Toast.show({
          type: 'error',
          text1: 'Connection Failed',
          text2: errorMessage,
          position: 'bottom',
          visibilityTime: 4000,
        });
      }
    } finally {
      // Clear flag when operation completes (success or failure)
      dispatch(setExternalOperationInProgress(false));
    }
  };

  // ActionSheet hook
  const actionSheet = useActionSheet();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Get stored transaction data from Redux
  const storedTransactionData = useAppSelector((state) => state.banking.storedTransactionData);

  // Delete confirmation modal state
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<StoredTransactionData | null>(null);

  // Blockchain retry state
  const [retryingBlockchain, setRetryingBlockchain] = useState<string | null>(null);

  // Carousel state for banking cards
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  // API data state
  const [datasets, setDatasets] = useState<MarketplaceDataset[]>([]);
  const [claimedRequests, setClaimedRequests] = useState<DataSharingRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // Fetch datasets and claimed requests on mount
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const typeMachineName = typeToMachineName[type];
        const [data, allRequests] = await Promise.all([
          DatasetService.getDatasetsByType(typeMachineName),
          DataSharingRequestService.getAllRequests({ pageLimit: 100 }),
        ]);
        setDatasets(data);

        // Sum all claimed escrow requests as total earnings
        const claimed = allRequests.filter(r => r.escrowState === 'claimed');
        setClaimedRequests(claimed);

        console.log(`[DataWalletDetailScreen] Fetched ${data.length} ${type} datasets, ${claimed.length} claimed requests`);
      } catch (err) {
        console.error('[DataWalletDetailScreen] Error fetching data:', err);
        setError(err as Error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [type]);

  // Get current time
  const currentTime = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  // Compute wallet data: sum of actual claimed escrow amounts
  const totalEarnings = claimedRequests.reduce((sum, r) => sum + (r.price || 0), 0);

  // Map datasets to categories format expected by DataCategoryCard
  const categories = datasets.map(dataset => ({
    id: dataset.id,
    title: dataset.name,
    offerPrice: dataset.price,
    dataFrom: [], // TODO: Add when available from API
    sharedWith: [], // TODO: Add when available from API
    lastSync: new Date(dataset.created).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  }));

  // Get data for this wallet type (fallback to dummy data if API fails)
  const walletData = datasets.length > 0
    ? { totalEarnings, categories, pendingRequests: [] }
    : dataWalletDetails[type];

  const title = dataTitleMap[type];

  // Transform stored transaction data to card format
  const transformToCardFormat = (item: StoredTransactionData) => {
    const formatDate = (isoString: string) => {
      const date = new Date(isoString);
      return date.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    };

    return {
      id: item.id,
      title: item.requestName,
      offerPrice: item.monetizationEnabled ? item.price || 0 : 0,
      dataFrom: [{ id: item.bankName.toLowerCase(), name: item.bankName }],
      sharedWith: [], // Can be populated if we track this
      lastSync: formatDate(item.requestedAt),
    };
  };

  // Handle edit connected sources
  const handleEditSources = (categoryId: string) => {
    navigation.navigate('EditConnectedSources', {
      categoryId,
      dataType: type,
    });
  };

  // Handle delete all
  const handleDeleteAll = () => {
    if (!selectedCategory) return;

    // Find the item to delete based on selectedCategory ID
    const itemToDeleteData = storedTransactionData.find(item => item.id === selectedCategory);
    if (!itemToDeleteData) return;

    setItemToDelete(itemToDeleteData);

    // Delay modal opening to ensure ActionSheet has fully closed
    // This prevents race condition between ActionSheet close and modal open
    setTimeout(() => {
      setShowDeleteConfirmation(true);
    }, 300);
  };

  // Handle confirm delete
  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;

    try {
      // Delete the file from filesystem
      const fileExists = await RNFS.exists(itemToDelete.filePath);
      if (fileExists) {
        await RNFS.unlink(itemToDelete.filePath);
        console.log(`[DataWalletDetailScreen] Deleted file: ${itemToDelete.filePath}`);
      }

      // Remove from Redux store
      dispatch(removeStoredTransaction(itemToDelete.id));

      // Debug: Check connection state before blockchain submission
      console.log('[DataWalletDetail] Deletion - Checking blockchain submission conditions:', {
        persistedAccount: !!persistedAccount,
        metaMaskService: !!metaMaskService,
        hasProvider: metaMaskService ? !!metaMaskService.getEthersProvider() : false,
        itemId: itemToDelete.id,
      });

      // Submit deletion event to blockchain (if wallet connected)
      if (metaMaskService) {
        console.log('[DataWalletDetail] Proceeding with deletion blockchain event');
        try {
          // Ensure provider exists - reconnect if needed
          if (!metaMaskService.getEthersProvider()) {
            console.log('[DataWalletDetail] Provider not ready for deletion event, reconnecting...');
            await metaMaskService.connect();
          }

          if (metaMaskService.getEthersProvider()) {
            const deletionMetadata = {
              type: 'data-sharing-delete',
              dataId: itemToDelete.id,
              bankId: itemToDelete.bankId,
              bankName: itemToDelete.bankName,
              originalSubmittedAt: itemToDelete.blockchainSubmittedAt || itemToDelete.requestedAt,
              deletedAt: Math.floor(Date.now() / 1000),
              // Include blockchain tx hash if data was previously submitted
              ...(itemToDelete.blockchainTransactionHash && {
                originalTransactionHash: itemToDelete.blockchainTransactionHash
              }),
            };

            const result = await BlockchainService.storeRedatiumData(
              deletionMetadata,
              { metaMaskService }
            );

            if (result.success) {
              console.log('[DataWalletDetail] Deletion event recorded on blockchain:', result.transactionHash);
            } else {
              console.warn('[DataWalletDetail] Failed to record deletion on blockchain:', result.error);
            }
          }
        } catch (blockchainError: any) {
          // Don't block deletion if blockchain submission fails
          console.warn('[DataWalletDetail] Blockchain deletion event failed:', blockchainError);
        }
      }

      // Close modal and show success message
      setShowDeleteConfirmation(false);
      setItemToDelete(null);

      Toast.show({
        type: 'success',
        text1: 'Data Deleted',
        text2: `${itemToDelete.requestName} has been deleted`,
        visibilityTime: 3000,
        position: 'top',
        topOffset: 60,
      });
    } catch (error: any) {
      console.error('[DataWalletDetailScreen] Error deleting data:', error);
      Alert.alert('Error', `Failed to delete data: ${error.message}`);
      setShowDeleteConfirmation(false);
    }
  };

  // Handle cancel delete
  const handleCancelDelete = () => {
    setShowDeleteConfirmation(false);
    setItemToDelete(null);
  };

  // Handle blockchain retry
  const handleRetryBlockchain = async (item: StoredTransactionData) => {
    if (!metaMaskService) {
      Toast.show({
        type: 'error',
        text1: 'MetaMask Not Connected',
        text2: 'Please reconnect your MetaMask wallet to submit data to blockchain.',
        visibilityTime: 4000,
        position: 'top',
        topOffset: 60,
      });
      return;
    }

    // Check if can submit
    const { canSubmit, reason } = PSD2BlockchainService.canSubmitToBlockchain(item);
    if (!canSubmit) {
      Toast.show({
        type: 'info',
        text1: 'Cannot Submit',
        text2: reason || 'This data cannot be submitted to blockchain.',
        visibilityTime: 4000,
        position: 'top',
        topOffset: 60,
      });
      return;
    }

    setRetryingBlockchain(item.id);

    try {
      // Ensure WalletConnect session is active
      if (!metaMaskService.isConnected()) {
        console.log('[DataWalletDetail] No active session - reconnecting...');
        try {
          await metaMaskService.connect();
          console.log('[DataWalletDetail] Reconnected successfully');
        } catch (connectError: any) {
          throw new Error(`Failed to reconnect: ${connectError.message || 'Unknown error'}`);
        }
      }

      // Verify session is now active
      if (!metaMaskService.isConnected()) {
        throw new Error('Failed to establish active wallet session');
      }

      const result = await PSD2BlockchainService.retryBlockchainSubmission(item, metaMaskService);

      if (result.success) {
        // Update Redux with success
        dispatch(
          updateBlockchainSubmission({
            id: item.id,
            blockchainSubmitted: true,
            blockchainError: '',
            blockchainTransactionHash: result.transactionHash,
            blockchainSubmittedAt: new Date().toISOString(),
          }),
        );

        Toast.show({
          type: 'success',
          text1: 'Blockchain Submission Successful!',
          text2: `Transaction hash: ${result.transactionHash?.slice(0, 10)}...`,
          visibilityTime: 4000,
          position: 'top',
          topOffset: 60,
        });
      } else {
        // Update Redux with failure
        dispatch(
          updateBlockchainSubmission({
            id: item.id,
            blockchainSubmitted: false,
            blockchainError: result.error || 'Unknown error',
          }),
        );

        Toast.show({
          type: 'error',
          text1: 'Blockchain Submission Failed',
          text2: result.error || 'Unknown error occurred',
          visibilityTime: 4000,
          position: 'top',
          topOffset: 60,
        });
      }
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: error.message || 'Failed to retry blockchain submission',
        visibilityTime: 4000,
        position: 'top',
        topOffset: 60,
      });
    } finally {
      setRetryingBlockchain(null);
    }
  };

  // Handle menu press
  const handleMenuPress = (categoryId: string) => {
    setSelectedCategory(categoryId);

    const actionSheetOptions: ActionSheetOption[] = [
      {
        label: 'Edit Connected Sources',
        value: 'edit',
        variant: 'primary',
        onPress: () => handleEditSources(categoryId),
      },
      {
        label: 'Delete Data Set',
        value: 'delete',
        variant: 'destructive',
        onPress: handleDeleteAll,
      },
    ];

    actionSheet.open({
      title: 'Manage Data',
      options: actionSheetOptions,
      cancelLabel: 'Cancel',
      showCancel: true,
    });
  };

  // Carousel render function for banking cards
  const renderBankingCard = useCallback(({ item, index }: { item: StoredTransactionData; index: number }) => (
    <View style={[
      styles.carouselItem,
      index < (storedTransactionData?.length || 0) - 1 && { marginRight: CARD_GAP }
    ]}>
      <BankingDatasetCard
        dataset={item}
        style={styles.fixedCard}
        onMenuPress={() => handleMenuPress(item.id)}
        onRetryPress={() => handleRetryBlockchain(item)}
        isRetrying={retryingBlockchain === item.id}
        isReconnecting={shouldShowReconnectionUI}
      />
    </View>
  ), [storedTransactionData, retryingBlockchain, shouldShowReconnectionUI]);

  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: CARD_WIDTH + CARD_GAP,
      offset: (CARD_WIDTH + CARD_GAP) * index,
      index,
    }),
    []
  );

  const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
    if (viewableItems.length > 0) {
      const visibleIndex = viewableItems[0].index;
      if (visibleIndex !== null && visibleIndex !== currentIndex) {
        setCurrentIndex(visibleIndex);
      }
    }
  }, [currentIndex]);

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  return (
    <View style={styles.container}>
      {/* Purple Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          {/* Left: Back button and Time */}
          <View style={styles.headerLeft}>
            <Pressable
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <BackIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
          </View>

          {/* Right: Icons */}
          <View style={styles.headerIcons}>
            <Pressable
              style={styles.iconButton}
              onPress={() => navigation.navigate('Notifications')}
            >
              <NotificationIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
            <Pressable
              style={styles.iconButton}
              onPress={() => navigation.navigate('Profile')}
            >
              <UserIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>

      {/* Wallet Reconnection Banner */}
      {showBanner && persistedAccount && (
        <WalletReconnectionBanner
          walletAddress={persistedAccount}
          onReconnect={handleReconnect}
          onDismiss={() => setIsBannerDismissed(true)}
          isConnecting={isConnecting}
        />
      )}

      {/* White Content Area */}
      <View style={styles.contentArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Title and Add New Button */}
          <View style={styles.titleSection}>
            <Text style={styles.pageTitle}>{title}</Text>
            <Pressable
              style={[
                styles.addButton,
                shouldShowReconnectionUI && styles.addButtonDisabled
              ]}
              onPress={() => {
                if (!shouldShowReconnectionUI) {
                  navigation.navigate('ConnectDataSource', {dataType: type});
                }
              }}
              disabled={shouldShowReconnectionUI}
            >
              <Text style={[
                styles.addButtonText,
                shouldShowReconnectionUI && styles.addButtonTextDisabled
              ]}>
                + Add New
              </Text>
            </Pressable>
          </View>

          {/* Total Earnings Card */}
          <View style={styles.earningsSection}>
            <Text style={styles.sectionLabel}>Total Earnings:</Text>
            <BalanceCard
              balance={totalEarnings}
              showButtons={false}
            />
          </View>

          {/* Data Categories - Carousel */}
          {type === 'banking' ? (
            // Render cards from actual stored transaction data with carousel
            storedTransactionData && storedTransactionData.length > 0 && (
              <View style={styles.categoriesSection}>
                <FlatList
                  ref={flatListRef}
                  data={storedTransactionData}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  snapToInterval={CARD_WIDTH + CARD_GAP}
                  decelerationRate="fast"
                  contentContainerStyle={styles.carouselContent}
                  renderItem={renderBankingCard}
                  getItemLayout={getItemLayout}
                  keyExtractor={(item) => item.id}
                  onViewableItemsChanged={onViewableItemsChanged}
                  viewabilityConfig={viewabilityConfig}
                  removeClippedSubviews={true}
                  maxToRenderPerBatch={5}
                  windowSize={5}
                />

                {/* Pagination Dots */}
                {storedTransactionData.length > 1 && (
                  <View style={styles.pagination}>
                    {storedTransactionData.map((_, index) => (
                      <View
                        key={index}
                        style={[
                          styles.paginationDot,
                          currentIndex === index && styles.paginationDotActive,
                        ]}
                      />
                    ))}
                  </View>
                )}
              </View>
            )
          ) : (
            // Render dummy data for other types
            walletData.categories.length > 0 && (
              <View style={styles.categoriesSection}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.categoriesScroll}
                >
                  {walletData.categories.map((category) => (
                    <DataCategoryCard
                      key={category.id}
                      title={category.title}
                      offerPrice={category.offerPrice}
                      dataFrom={category.dataFrom}
                      sharedWith={category.sharedWith}
                      lastSync={category.lastSync}
                      onFetchData={() => console.log(`Fetch ${category.title}`)}
                      onMenuPress={() => handleMenuPress(category.id)}
                    />
                  ))}
                </ScrollView>
              </View>
            )
          )}

          {/* Pending Requests */}
          {walletData.pendingRequests && walletData.pendingRequests.length > 0 && (
            <View style={styles.requestsSection}>
              <Text style={styles.sectionTitle}>Pending Requests</Text>
              {walletData.pendingRequests.map((request) => (
                <View key={request.id} style={styles.requestCard}>
                  <Text style={styles.requestText}>
                    <Text style={styles.companyName}>{request.companyName}</Text>
                    {' is requesting access to your '}
                    <Text style={styles.requestType}>{request.requestType}</Text>
                    {' data.'}
                  </Text>
                  <Pressable
                    style={styles.manageButton}
                    onPress={() => {
                      // Navigate to MainTabs and then to Requests tab
                      navigation.navigate('MainTabs' as any, { screen: 'Requests' });
                    }}
                  >
                    <Text style={styles.manageButtonText}>
                      {request.buttonText}
                    </Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      </View>

      {/* Action Sheet */}
      <ActionSheet
        visible={actionSheet.visible}
        onClose={actionSheet.close}
        title={actionSheet.config.title}
        message={actionSheet.config.message}
        options={actionSheet.config.options}
        onOptionPress={actionSheet.config.onOptionPress}
        cancelLabel={actionSheet.config.cancelLabel}
        showCancel={actionSheet.config.showCancel}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        visible={showDeleteConfirmation}
        title="Delete Data"
        message={`Are you sure you want to delete "${itemToDelete?.requestName}"? This action cannot be undone.`}
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.indigoBlue,
  },
  header: {
    backgroundColor: colors.indigoBlue,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  timeText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'Satoshi',
  },
  headerIcons: {
    flexDirection: 'row',
    gap: 12,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentArea: {
    flex: 1,
    backgroundColor: colors.white,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  scrollContent: {
    paddingTop: 24,
    paddingBottom: 100,
  },
  titleSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  pageTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  addButton: {
    backgroundColor: '#E8E4F7',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  addButtonDisabled: {
    backgroundColor: '#F0F0F0',
    opacity: 0.5,
  },
  addButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  addButtonTextDisabled: {
    color: '#8E8E93',
  },
  earningsSection: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  sectionLabel: {
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: 8,
    fontFamily: 'Satoshi',
  },
  categoriesSection: {
    marginBottom: 32,
  },
  categoriesScroll: {
    paddingLeft: 20,
    paddingRight: 8,
  },
  requestsSection: {
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.indigoBlue,
    marginBottom: 16,
    fontFamily: 'Satoshi',
  },
  requestCard: {
    backgroundColor: '#DFF3E4',
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
  },
  requestText: {
    fontSize: 14,
    color: colors.textPrimary,
    marginBottom: 16,
    fontFamily: 'Satoshi',
    lineHeight: 20,
  },
  companyName: {
    fontWeight: '700',
    color: colors.indigoBlue,
  },
  requestType: {
    fontWeight: '700',
    color: colors.indigoBlue,
  },
  manageButton: {
    backgroundColor: colors.white,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 24,
    alignSelf: 'center',
    borderWidth: 2,
    borderColor: colors.indigoBlue,
  },
  manageButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: colors.textSecondary,
    fontFamily: 'Satoshi',
  },
  errorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  errorText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.indigoBlue,
    marginBottom: 8,
    fontFamily: 'Satoshi',
  },
  errorSubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    fontFamily: 'Satoshi',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.indigoBlue,
    marginBottom: 8,
    fontFamily: 'Satoshi',
  },
  emptySubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    fontFamily: 'Satoshi',
  },
  // Banking Data Card Styles
  carouselContent: {
    paddingHorizontal: 20,
  },
  carouselItem: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
  },
  fixedCard: {
    height: CARD_HEIGHT,
    marginBottom: 0,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    marginTop: 16,
  },
  paginationDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D1D5DB',
  },
  paginationDotActive: {
    backgroundColor: colors.indigoBlue,
    width: 24,
  },
});

export default DataWalletDetailScreen;
