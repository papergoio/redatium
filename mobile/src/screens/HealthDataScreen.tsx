import React, { useMemo, useState, useRef, useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  Text,
  FlatList,
  Dimensions,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSelector, useDispatch } from 'react-redux';
import { useAppDispatch, useAppSelector } from '../core/store/hooks';
import { colors } from '../theme/palette';
import { BalanceCard } from '../modules/home/components/BalanceCard';
import {
  Undo as BackIcon,
  Notification as NotificationIcon,
  UserAvatar as UserIcon,
} from '../assets/icons';
import { RootStackParamList } from '../core/navigation/RootNavigator';
import { RootState } from '../core/store';
import { HealthDatasetCard } from '../components/HealthDatasetCard';
import { deleteHealthDataset, loadHealthDatasets, updateBlockchainSubmission } from '../slices/healthDataSlice';
import HealthDataFileService from '../services/HealthDataFileService';
import { ActionSheet, useActionSheet, ConfirmationModal } from '../shared';
import type { ActionSheetOption } from '../shared';
import type { StoredHealthData } from '../slices/healthDataSlice';
import { useWalletContext } from '../wallet/WalletProvider';
import BlockchainService from '../services/BlockchainService';
import { ethers } from 'ethers';
import { ALCHEMY_API_KEY } from '@env';
import Toast from 'react-native-toast-message';
import WalletReconnectionBanner from '../modules/home/components/WalletReconnectionBanner';
import { setExternalOperationInProgress } from '../modules/auth/slices/authSlice';
import DataSharingRequestService from '../services/DataSharingRequestService';

type HealthDataNavigationProp = StackNavigationProp<RootStackParamList>;

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_PADDING = 40; // 20px on each side
const CARD_GAP = 12; // Space between cards
const CARD_WIDTH = SCREEN_WIDTH - CARD_PADDING;
const CARD_HEIGHT = 290;

const HealthDataScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<HealthDataNavigationProp>();
  const dispatch = useDispatch();
  const appDispatch = useAppDispatch();
  const { connect, isConnecting, service: metaMaskService, isConnected } = useWalletContext();
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const [selectedDatasetId, setSelectedDatasetId] = useState<string | null>(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const actionSheet = useActionSheet();

  // Get datasets and initialization state from Redux
  const datasets = useSelector((state: RootState) => state.healthData?.datasets ?? []);
  const isInitialized = useSelector((state: RootState) => state.healthData?.isInitialized ?? false);
  const persistedAccount = useAppSelector((state) => state.wallet?.persist?.account);
  const justCompletedOnboarding = useAppSelector(state => state.app.justCompletedOnboarding);

  // Claimed earnings state
  const [claimedEarnings, setClaimedEarnings] = useState(0);

  // Wallet reconnection state
  const [isBannerDismissed, setIsBannerDismissed] = useState(false);

  // Determine if we should show reconnection UI - ONLY when wallet has lost connection
  const shouldShowReconnectionUI =
    persistedAccount &&              // Had a wallet connected before
    !isConnected &&                 // Wallet is NOT currently connected
    !justCompletedOnboarding;       // Not just completed onboarding

  const showBanner = shouldShowReconnectionUI && !isBannerDismissed;

  // Handle wallet reconnection
  const handleReconnect = async () => {
    if (isConnecting) {
      console.log('[HealthDataScreen] Connection already in progress');
      return;
    }

    try {
      appDispatch(setExternalOperationInProgress(true));

      Toast.show({
        type: 'info',
        text1: 'Connecting to MetaMask...',
        text2: 'Opening MetaMask',
        position: 'top',
        visibilityTime: 3000,
      });

      await connect();

      Toast.show({
        type: 'success',
        text1: 'Wallet Connected',
        text2: 'Connected on Sepolia testnet',
        position: 'bottom',
        visibilityTime: 3000,
      });
    } catch (error) {
      console.error('Failed to reconnect wallet:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to reconnect wallet';

      if (errorMessage.includes('Sepolia')) {
        Toast.show({
          type: 'error',
          text1: 'Wrong Network',
          text2: 'Please switch to Sepolia testnet in MetaMask',
          position: 'bottom',
          visibilityTime: 5000,
        });
      } else {
        Toast.show({
          type: 'error',
          text1: 'Connection Failed',
          text2: errorMessage,
          position: 'bottom',
          visibilityTime: 4000,
        });
      }
    } finally {
      appDispatch(setExternalOperationInProgress(false));
    }
  };

  // Re-verify datasets with a tx hash stuck in "Confirming..." state on screen focus
  // Uses a direct Alchemy RPC provider — no wallet session needed
  useFocusEffect(
    useCallback(() => {
      // Only check datasets that have a tx hash — if there's no tx hash,
      // either the submission is still in progress or the error handler will catch it
      const pendingWithTxHash = datasets.filter(
        d => d.blockchainPending && d.blockchainTransactionHash && !d.blockchainSubmitted
      );
      if (pendingWithTxHash.length === 0) return;

      console.log(`🔄 [HealthDataScreen] Found ${pendingWithTxHash.length} pending dataset(s) with tx hash, verifying...`);

      const verifyPending = async () => {
        const rpcUrl = `https://eth-sepolia.g.alchemy.com/v2/${ALCHEMY_API_KEY}`;
        const rpcProvider = new ethers.providers.JsonRpcProvider(rpcUrl);

        for (const dataset of pendingWithTxHash) {
          try {
            const receipt = await rpcProvider.getTransactionReceipt(dataset.blockchainTransactionHash!);
            if (receipt && receipt.status === 1) {
              console.log(`✅ [HealthDataScreen] Tx confirmed for ${dataset.id} in block ${receipt.blockNumber}`);
              dispatch(updateBlockchainSubmission({
                id: dataset.id,
                blockchainPending: false,
                blockchainSubmitted: true,
                blockchainError: '',
                blockchainTransactionHash: dataset.blockchainTransactionHash,
                blockchainSubmittedAt: new Date().toISOString(),
              }));
            } else if (receipt && receipt.status === 0) {
              console.log(`❌ [HealthDataScreen] Tx reverted for ${dataset.id}`);
              dispatch(updateBlockchainSubmission({
                id: dataset.id,
                blockchainPending: false,
                blockchainSubmitted: false,
                blockchainError: 'Transaction reverted on chain',
              }));
            } else {
              console.log(`⏳ [HealthDataScreen] No receipt yet for ${dataset.id}, still pending`);
            }
          } catch (err) {
            console.warn(`⚠️ [HealthDataScreen] Could not verify tx for ${dataset.id}:`, err);
          }
        }
      };

      verifyPending();
    }, [datasets, dispatch])
  );

  // Log datasets when screen opens or datasets change
  React.useEffect(() => {
    console.log('📊 [HealthDataScreen] Current datasets:', {
      count: datasets.length,
      datasets: datasets.map(d => ({
        id: d.id,
        name: d.requestName,
        dataTypes: d.dataTypes,
        totalRecords: d.totalRecords,
        fileSize: d.fileSize,
        price: d.price,
        blockchainPending: d.blockchainPending,
        blockchainSubmitted: d.blockchainSubmitted,
        blockchainError: d.blockchainError,
        blockchainTransactionHash: d.blockchainTransactionHash,
        monetizationEnabled: d.monetizationEnabled,
      })),
    });
  }, [datasets]);

  // Load health data files from filesystem only once
  // After that, rely on Redux updates when saving new datasets
  useFocusEffect(
    useCallback(() => {
      // Only load if not already initialized
      if (isInitialized) {
        return;
      }

      const loadHealthDataFromFiles = async () => {
        try {
          console.log('🔄 [HealthDataScreen] Loading health data from filesystem...');

          const files = await HealthDataFileService.listHealthDataFiles();

          if (files.length === 0) {
            console.log('📁 [HealthDataScreen] No health data files found');
            dispatch(loadHealthDatasets([]));
            return;
          }

          console.log(`📊 [HealthDataScreen] Found ${files.length} health data file(s)`);

          // Convert file metadata to StoredHealthData format
          const storedHealthData: StoredHealthData[] = files.map((file) => ({
            // Identification
            id: file.id,
            requestName: file.requestName || `Health Data - ${new Date(file.timestamp).toLocaleDateString()}`,

            // Source Info
            sourceId: 'health-connect',
            sourceName: 'Health Connect',

            // Request Details
            dataTypes: file.dataTypes,
            dateFrom: file.timestamp,
            dateTo: file.timestamp,
            requestedAt: file.timestamp,

            // File Information
            filePath: file.filePath,
            fileName: file.fileName,
            fileSize: file.size,

            // Data Summary
            totalRecords: file.recordCount,
            recordsMetadata: file.dataTypes.map((dataType) => ({
              dataType,
              recordCount: 0,
              dateFrom: file.timestamp,
              dateTo: file.timestamp,
            })),

            // Status
            status: 'completed' as const,

            // Monetization - use values from file metadata
            monetizationEnabled: file.monetizationEnabled ?? false,
            monetizationType: file.monetizationType ?? null,
            price: file.price,
            monetizedAt: undefined,

            // Transaction tracking
            soldInTransaction: false,
            transactionHash: undefined,

            // Data placeholder (actual data is in the file)
            data: {},
          }));

          // Load into Redux state (this will set isInitialized to true)
          dispatch(loadHealthDatasets(storedHealthData));
          console.log('✅ [HealthDataScreen] Health data loaded successfully');
        } catch (error) {
          console.error('❌ [HealthDataScreen] Failed to load health data:', error);
        }
      };

      loadHealthDataFromFiles();
    }, [dispatch, isInitialized])
  );

  // Fetch claimed earnings on every focus
  useFocusEffect(
    useCallback(() => {
      DataSharingRequestService.getAllRequests({ pageLimit: 100 })
        .then(allRequests => {
          const claimed = allRequests.filter(r => r.escrowState === 'claimed');
          const total = claimed.reduce((sum, r) => sum + (r.price || 0), 0);
          setClaimedEarnings(total);
        })
        .catch(err => console.warn('[HealthDataScreen] Failed to fetch claimed earnings:', err));
    }, [])
  );

  // Total earnings = sum of claimed escrow amounts
  const totalEarnings = claimedEarnings;

  // Handle menu press - show action sheet with blockchain and delete options
  const handleMenuPress = (datasetId: string) => {
    setSelectedDatasetId(datasetId);

    const dataset = datasets.find(d => d.id === datasetId);
    if (!dataset) return;

    const actionSheetOptions: ActionSheetOption[] = [];

    // Add blockchain actions based on state
    const needsBlockchainAction = !dataset.blockchainSubmitted;

    if (needsBlockchainAction && !isConnected) {
      // Wallet not connected - show Connect Wallet option
      actionSheetOptions.push({
        label: 'Connect Wallet',
        value: 'connect',
        variant: 'primary',
        onPress: () => {
          actionSheet.close();
          setTimeout(async () => {
            try {
              await connect();
            } catch (error: any) {
              console.error('❌ [HealthDataScreen] Wallet connect failed:', error);
            }
          }, 300);
        },
      });
    } else if (!dataset.blockchainSubmitted && !dataset.blockchainError) {
      // Connected + not yet submitted - show Submit option
      actionSheetOptions.push({
        label: 'Submit to Blockchain',
        value: 'submit',
        variant: 'primary',
        onPress: () => {
          actionSheet.close();
          setTimeout(() => {
            handleSubmitBlockchain(dataset);
          }, 300);
        },
      });
    } else if (dataset.blockchainError && !dataset.blockchainSubmitted) {
      if (isConnected) {
        // Connected + failed - show Retry option
        actionSheetOptions.push({
          label: 'Retry Blockchain Submission',
          value: 'retry',
          variant: 'primary',
          onPress: () => {
            actionSheet.close();
            setTimeout(() => {
              handleRetryBlockchain(dataset);
            }, 300);
          },
        });
      } else {
        // Not connected + failed - show Connect Wallet
        actionSheetOptions.push({
          label: 'Connect Wallet',
          value: 'connect',
          variant: 'primary',
          onPress: () => {
            actionSheet.close();
            setTimeout(async () => {
              try {
                await connect();
              } catch (error: any) {
                console.error('❌ [HealthDataScreen] Wallet connect failed:', error);
              }
            }, 300);
          },
        });
      }
    }

    // Always show delete option
    actionSheetOptions.push({
      label: 'Delete Health Data',
      value: 'delete',
      variant: 'destructive',
      onPress: () => {
        // Close action sheet and show confirmation modal
        actionSheet.close();
        setTimeout(() => {
          setShowConfirmModal(true);
        }, 300); // Small delay for smooth transition
      },
    });

    actionSheet.open({
      title: 'Manage Health Data',
      message: 'Choose an action for this health dataset',
      options: actionSheetOptions,
      cancelLabel: 'Cancel',
      showCancel: true,
    });
  };

  // Handle delete confirmation
  const handleConfirmDelete = async () => {
    if (!selectedDatasetId) return;

    const dataset = datasets.find(d => d.id === selectedDatasetId);
    if (!dataset) {
      console.error('❌ [HealthDataScreen] Dataset not found for deletion:', selectedDatasetId);
      return;
    }

    try {
      // Get the index of the dataset being deleted
      const deletingIndex = datasets.findIndex(d => d.id === selectedDatasetId);

      // Delete the file from filesystem
      await HealthDataFileService.deleteHealthData(dataset.filePath);

      // Delete from Redux store
      dispatch(deleteHealthDataset(selectedDatasetId));

      // Close modal
      setShowConfirmModal(false);
      setSelectedDatasetId(null);

      // Adjust scroll position after deletion
      setTimeout(() => {
        const newDatasetCount = datasets.length - 1;

        if (newDatasetCount > 0) {
          let targetIndex: number;

          // If we deleted the last item, scroll to the new last item
          if (deletingIndex >= newDatasetCount) {
            targetIndex = newDatasetCount - 1;
          } else {
            // If we deleted an item in the middle or beginning, stay at the same index
            targetIndex = deletingIndex;
          }

          setCurrentIndex(targetIndex);

          // Use scrollToOffset for precise positioning with snap interval
          const offset = targetIndex * (CARD_WIDTH + CARD_GAP);
          flatListRef.current?.scrollToOffset({
            offset,
            animated: true,
          });
        }
      }, 100);
    } catch (error: any) {
      Alert.alert('Error', `Failed to delete: ${error.message}`);
      setShowConfirmModal(false);
    }
  };

  // Handle cancel delete
  const handleCancelDelete = () => {
    setShowConfirmModal(false);
    setSelectedDatasetId(null);
  };

  // Handle blockchain submission (first time)
  const handleSubmitBlockchain = async (dataset: StoredHealthData) => {
    console.log('🔍 [HealthDataScreen] Submit - Checking wallet connection:', {
      persistedAccount: persistedAccount || 'null',
      metaMaskServiceExists: !!metaMaskService,
      hasEthersProvider: metaMaskService ? !!metaMaskService.getEthersProvider() : false,
    });

    if (!persistedAccount || !metaMaskService) {
      console.log('❌ [HealthDataScreen] Wallet check failed:', {
        noPersist: !persistedAccount,
        noService: !metaMaskService,
      });
      Toast.show({
        type: 'error',
        text1: 'Wallet Not Connected',
        text2: 'Please connect your MetaMask wallet first',
        visibilityTime: 3000,
        position: 'bottom',
      });
      return;
    }

    try {
      console.log('🔗 [HealthDataScreen] Submitting health data to blockchain for first time:', dataset.id);

      // Set pending state before submission
      dispatch(updateBlockchainSubmission({
        id: dataset.id,
        blockchainPending: true,
      }));

      // Ensure provider is ready
      if (!metaMaskService.getEthersProvider()) {
        console.log('🔄 [HealthDataScreen] Reconnecting MetaMask...');
        await metaMaskService.connect();
      }

      // Create blockchain metadata payload
      const blockchainMetadata = {
        type: 'data-sharing-submit',
        dataId: dataset.id,
        sourceId: dataset.sourceId,
        sourceName: dataset.sourceName,
        dataTypes: dataset.dataTypes,
        totalRecords: dataset.totalRecords,
        dateFrom: dataset.dateFrom,
        dateTo: dataset.dateTo,
        monetization: {
          enabled: dataset.monetizationEnabled || false,
          type: dataset.monetizationType || null,
          price: dataset.price || 0,
          currency: dataset.currency || '¢',
        },
        timestamp: Math.floor(Date.now() / 1000),
      };

      // Submit to blockchain (skipWait to avoid timeout during MetaMask switch)
      const result = await BlockchainService.storeRedatiumData(blockchainMetadata, {
        metaMaskService,
        skipWait: true,
      });

      if (result.success && result.transactionHash) {
        console.log('✅ [HealthDataScreen] Transaction sent:', result.transactionHash);
        dispatch(updateBlockchainSubmission({
          id: dataset.id,
          blockchainPending: true,
          blockchainTransactionHash: result.transactionHash,
        }));

        // Poll for confirmation after MetaMask returns
        try {
          const provider = metaMaskService.getEthersProvider();
          if (provider) {
            console.log('⏳ [HealthDataScreen] Waiting for transaction confirmation...');
            const receipt = await provider.waitForTransaction(result.transactionHash, 1, 60000);
            if (receipt && receipt.status === 1) {
              console.log('✅ [HealthDataScreen] Transaction confirmed in block:', receipt.blockNumber);
              dispatch(updateBlockchainSubmission({
                id: dataset.id,
                blockchainPending: false,
                blockchainSubmitted: true,
                blockchainError: '',
                blockchainTransactionHash: result.transactionHash,
                blockchainSubmittedAt: new Date().toISOString(),
              }));
              Toast.show({
                type: 'success',
                text1: 'Blockchain Submission Successful',
                text2: 'Health data metadata submitted to blockchain',
                visibilityTime: 3000,
                position: 'bottom',
              });
            } else {
              dispatch(updateBlockchainSubmission({
                id: dataset.id,
                blockchainPending: false,
                blockchainSubmitted: false,
                blockchainError: 'Transaction reverted on chain',
              }));
            }
          }
        } catch (confirmError: any) {
          console.warn('⚠️ [HealthDataScreen] Confirmation polling failed:', confirmError.message);
          // Leave as pending — the focus effect will re-check the receipt
        }
      } else {
        console.error('❌ [HealthDataScreen] Blockchain submission failed:', result.error);
        dispatch(updateBlockchainSubmission({
          id: dataset.id,
          blockchainPending: false,
          blockchainSubmitted: false,
          blockchainError: result.error,
          blockchainTransactionHash: result.transactionHash,
        }));
        Toast.show({
          type: 'error',
          text1: 'Blockchain Submission Failed',
          text2: result.transactionHash
            ? 'Transaction sent but confirmation timed out. Tap Verify to check.'
            : result.error || 'Unknown error occurred',
          visibilityTime: 5000,
          position: 'bottom',
        });
      }
    } catch (error: any) {
      console.error('❌ [HealthDataScreen] Blockchain submission error:', error);
      dispatch(updateBlockchainSubmission({
        id: dataset.id,
        blockchainPending: false,
        blockchainSubmitted: false,
        blockchainError: error.message || 'Unknown error',
      }));
      Toast.show({
        type: 'error',
        text1: 'Blockchain Submission Error',
        text2: error.message || 'Failed to submit to blockchain',
        visibilityTime: 4000,
        position: 'bottom',
      });
    }
  };

  // Handle blockchain retry
  const handleRetryBlockchain = async (dataset: StoredHealthData) => {
    console.log('🔍 [HealthDataScreen] Retry - Checking wallet connection:', {
      persistedAccount: persistedAccount || 'null',
      metaMaskServiceExists: !!metaMaskService,
      hasEthersProvider: metaMaskService ? !!metaMaskService.getEthersProvider() : false,
    });

    if (!persistedAccount || !metaMaskService) {
      console.log('❌ [HealthDataScreen] Wallet check failed:', {
        noPersist: !persistedAccount,
        noService: !metaMaskService,
      });
      Toast.show({
        type: 'error',
        text1: 'Wallet Not Connected',
        text2: 'Please connect your MetaMask wallet first',
        visibilityTime: 3000,
        position: 'bottom',
      });
      return;
    }

    try {
      console.log('🔗 [HealthDataScreen] Retrying blockchain submission for:', dataset.id);

      // Ensure WalletConnect session is active
      if (!metaMaskService.isConnected()) {
        console.log('🔄 [HealthDataScreen] No active session - reconnecting MetaMask...');
        Toast.show({
          type: 'info',
          text1: 'Connecting to MetaMask...',
          text2: 'Opening MetaMask to reconnect your wallet',
          visibilityTime: 3000,
          position: 'top',
        });

        try {
          await metaMaskService.connect();
          console.log('✅ [HealthDataScreen] Reconnected successfully');
        } catch (connectError: any) {
          console.error('❌ [HealthDataScreen] Failed to reconnect:', connectError);
          Toast.show({
            type: 'error',
            text1: 'Connection Failed',
            text2: connectError.message || 'Failed to reconnect wallet',
            visibilityTime: 4000,
            position: 'bottom',
          });
          return;
        }
      }

      console.log('📡 [HealthDataScreen] Wallet connected, submitting to blockchain...');

      // Set pending state before submission
      dispatch(updateBlockchainSubmission({
        id: dataset.id,
        blockchainPending: true,
      }));

      // Create blockchain metadata payload
      const blockchainMetadata = {
        type: 'data-sharing-submit',
        dataId: dataset.id,
        sourceId: dataset.sourceId,
        sourceName: dataset.sourceName,
        dataTypes: dataset.dataTypes,
        totalRecords: dataset.totalRecords,
        dateFrom: dataset.dateFrom,
        dateTo: dataset.dateTo,
        monetization: {
          enabled: dataset.monetizationEnabled || false,
          type: dataset.monetizationType || null,
          price: dataset.price || 0,
          currency: dataset.currency || '¢',
        },
        timestamp: Math.floor(Date.now() / 1000),
      };

      // Submit to blockchain (skipWait to avoid timeout during MetaMask switch)
      const result = await BlockchainService.storeRedatiumData(blockchainMetadata, {
        metaMaskService,
        skipWait: true,
      });

      if (result.success && result.transactionHash) {
        console.log('✅ [HealthDataScreen] Retry transaction sent:', result.transactionHash);
        dispatch(updateBlockchainSubmission({
          id: dataset.id,
          blockchainPending: true,
          blockchainTransactionHash: result.transactionHash,
        }));

        // Poll for confirmation after MetaMask returns
        try {
          const provider = metaMaskService.getEthersProvider();
          if (provider) {
            console.log('⏳ [HealthDataScreen] Waiting for retry confirmation...');
            const receipt = await provider.waitForTransaction(result.transactionHash, 1, 60000);
            if (receipt && receipt.status === 1) {
              console.log('✅ [HealthDataScreen] Retry confirmed in block:', receipt.blockNumber);
              dispatch(updateBlockchainSubmission({
                id: dataset.id,
                blockchainPending: false,
                blockchainSubmitted: true,
                blockchainError: '',
                blockchainTransactionHash: result.transactionHash,
                blockchainSubmittedAt: new Date().toISOString(),
              }));
              Toast.show({
                type: 'success',
                text1: 'Blockchain Submission Successful',
                text2: 'Health data metadata submitted to blockchain',
                visibilityTime: 3000,
                position: 'bottom',
              });
            } else {
              dispatch(updateBlockchainSubmission({
                id: dataset.id,
                blockchainPending: false,
                blockchainSubmitted: false,
                blockchainError: 'Transaction reverted on chain',
              }));
            }
          }
        } catch (confirmError: any) {
          console.warn('⚠️ [HealthDataScreen] Retry confirmation polling failed:', confirmError.message);
          // Leave as pending — the focus effect will re-check the receipt
        }
      } else {
        console.error('❌ [HealthDataScreen] Blockchain retry failed:', result.error);
        dispatch(updateBlockchainSubmission({
          id: dataset.id,
          blockchainPending: false,
          blockchainSubmitted: false,
          blockchainError: result.error,
          blockchainTransactionHash: result.transactionHash,
        }));
        Toast.show({
          type: 'error',
          text1: 'Blockchain Submission Failed',
          text2: result.transactionHash
            ? 'Transaction sent but confirmation timed out. Tap Verify to check.'
            : result.error || 'Unknown error occurred',
          visibilityTime: 5000,
          position: 'bottom',
        });
      }
    } catch (error: any) {
      console.error('❌ [HealthDataScreen] Blockchain retry error:', error);
      dispatch(updateBlockchainSubmission({
        id: dataset.id,
        blockchainPending: false,
        blockchainSubmitted: false,
        blockchainError: error.message || 'Unknown error',
      }));
      Toast.show({
        type: 'error',
        text1: 'Blockchain Submission Error',
        text2: error.message || 'Failed to submit to blockchain',
        visibilityTime: 4000,
        position: 'bottom',
      });
    }
  };

  // Memoize renderItem for better performance
  const renderItem = useCallback(({ item: dataset, index }: { item: any; index: number }) => (
    <View style={[
      styles.carouselItem,
      index < datasets.length - 1 && { marginRight: CARD_GAP }
    ]}>
      <HealthDatasetCard
        dataset={dataset}
        style={styles.fixedCard}
        onMenuPress={() => handleMenuPress(dataset.id)}
      />
    </View>
  ), [datasets, handleMenuPress]);

  // Optimize FlatList with getItemLayout
  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: CARD_WIDTH + CARD_GAP,
      offset: (CARD_WIDTH + CARD_GAP) * index,
      index,
    }),
    []
  );

  // Handle viewable items change for instant pagination updates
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
              onPress={() => navigation.navigate('Notifications' as never)}
            >
              <NotificationIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
            <Pressable
              style={styles.iconButton}
              onPress={() => navigation.navigate('Profile' as never)}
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
            <Text style={styles.pageTitle}>Health Data</Text>
            <Pressable
              style={[
                styles.addButton,
                shouldShowReconnectionUI && styles.addButtonDisabled
              ]}
              onPress={() => {
                if (!shouldShowReconnectionUI) {
                  navigation.navigate('HealthDataSources' as never);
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

          {/* Health Datasets Carousel */}
          {datasets.length > 0 && (
            <View style={styles.datasetsSection}>
              <FlatList
                ref={flatListRef}
                data={datasets}
                extraData={datasets}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                snapToInterval={CARD_WIDTH + CARD_GAP}
                decelerationRate="fast"
                contentContainerStyle={styles.carouselContent}
                renderItem={renderItem}
                getItemLayout={getItemLayout}
                keyExtractor={(item) => item.id}
                onViewableItemsChanged={onViewableItemsChanged}
                viewabilityConfig={viewabilityConfig}
                removeClippedSubviews={false}
                maxToRenderPerBatch={5}
                windowSize={5}
              />

              {/* Pagination Dots */}
              {datasets.length > 1 && (
                <View style={styles.pagination}>
                  {datasets.map((_, index) => (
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

      {/* Confirmation Modal */}
      <ConfirmationModal
        visible={showConfirmModal}
        title="Delete Health Data"
        message="Are you sure you want to delete this health dataset? This action cannot be undone."
        confirmText="Delete"
        cancelText="Cancel"
        variant="destructive"
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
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
  datasetsSection: {
    marginBottom: 16,
  },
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

export default HealthDataScreen;
