import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  Dimensions,
  ActivityIndicator,
  RefreshControl,
  BackHandler,
  AppState,
} from 'react-native';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../../core/navigation/RootNavigator';
import { useTheme } from '../../../theme/useTheme';
import { CustomText } from '../../../shared';
import { RedatiumHeader } from '../../../shared/components/navigation/RedatiumHeader';
import { DataWalletCard } from '../components/DataWalletCard';
import { BalanceCard } from '../components/BalanceCard';
import { EarningListItem } from '../components/EarningListItem';
import { useDataWallet, useRecentEarnings } from '../hooks';
import { useAppSelector, useAppDispatch } from '../../../core/store/hooks';
import { useWalletContext } from '../../../wallet/WalletProvider';
import { walletSlice } from '../../wallet/slices/walletSlice';
import ExitConfirmationModal from '../../../shared/components/modals/ExitConfirmationModal';
import {
  Notification as NotificationIcon,
  UserAvatar as UserIcon,
} from '../../../assets/icons';

const { setBalance: setBalanceAction, setWalletError, clearWalletError } = walletSlice.actions;

const { width } = Dimensions.get('window');

type HomeScreenNavigationProp = StackNavigationProp<RootStackParamList>;

const HomeScreen = () => {
  const { theme } = useTheme();
  const navigation = useNavigation<HomeScreenNavigationProp>();
  const dispatch = useAppDispatch();
  const { getBalance } = useWalletContext();
  const isFocused = useIsFocused();

  // Exit confirmation modal state
  const [showExitModal, setShowExitModal] = useState(false);

  // Get wallet balance and error from Redux
  const walletBalance = useAppSelector(state => state.wallet.persist.balance);
  const persistedAccount = useAppSelector(state => state.wallet.persist.account);
  const walletError = useAppSelector(state => state.wallet.error);


  // Convert ETH balance string to number, default to 0 if not connected or null
  const balance = walletBalance ? parseFloat(walletBalance) : 0;

  // Fetch data wallet items from API
  const { walletItems, loading, error, refetch } = useDataWallet();

  // Fetch recent earnings from API
  const {
    earnings: recentEarnings,
    loading: earningsLoading,
    error: earningsError,
    refetch: refetchEarnings,
  } = useRecentEarnings();

  // Handle Android back button press - only when Home screen is focused
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      // Only show exit modal if Home screen is currently focused
      if (isFocused) {
        setShowExitModal(true);
        // Return true to prevent default back behavior
        return true;
      }
      // Return false to allow default behavior on other tabs
      return false;
    });

    return () => backHandler.remove();
  }, [isFocused]);

  // Reset modal state when app comes to foreground
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        // Reset modal when app becomes active
        setShowExitModal(false);
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // Handle exit confirmation
  const handleExitApp = () => {
    // Close modal immediately before exiting
    setShowExitModal(false);
    // Small delay to allow modal close animation
    setTimeout(() => {
      BackHandler.exitApp();
    }, 100);
  };

  const handleCancelExit = () => {
    setShowExitModal(false);
  };

  // Retry fetching balance
  const handleRetryBalance = async () => {
    console.log('========================================');
    console.log('🔄 MetaMask [HomeScreen] handleRetryBalance called');
    console.log('📊 MetaMask [HomeScreen] Redux state:', {
      persistedAccount,
      walletIsConnected,
      walletBalance,
      walletError,
    });

    try {
      console.log('🧹 MetaMask [HomeScreen] Clearing wallet error from Redux');
      dispatch(clearWalletError());

      console.log('🎯 MetaMask [HomeScreen] Calling getBalance with address:', persistedAccount || 'undefined');
      // Pass the persisted account address explicitly to bypass service connection check
      const fetchedBalance = await getBalance(persistedAccount || undefined);

      console.log('✅ MetaMask [HomeScreen] Balance fetched successfully:', fetchedBalance);
      dispatch(setBalanceAction(fetchedBalance));
      console.log('💾 MetaMask [HomeScreen] Balance saved to Redux');
    } catch (err) {
      console.error('❌ MetaMask [HomeScreen] Failed to fetch balance:', err);
      console.error('❌ MetaMask [HomeScreen] Error details:', {
        message: err instanceof Error ? err.message : 'Unknown error',
        stack: err instanceof Error ? err.stack : undefined,
      });
      dispatch(setWalletError(err instanceof Error ? err.message : 'Failed to fetch balance'));
    }
    console.log('========================================');
  };

  // Calculate card width to fit 2 cards per row with proper spacing
  const gap = 10;
  const sectionPadding = 20;
  const cardWidth = (width - (sectionPadding * 2) - gap) / 2;

  return (
    <View style={styles.container}>
      {/* Reusable Header Component */}
      <RedatiumHeader />

      {/* White Content Area */}
      <View style={styles.contentArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={loading || earningsLoading}
              onRefresh={() => {
                refetch();
                refetchEarnings();
              }}
            />
          }
        >
          {/* Your Balance Section */}
          <View style={styles.balanceSection}>
            <CustomText style={styles.balanceTitle}>Your Balance</CustomText>

            <BalanceCard
              balance={balance}
              onSeeRequests={() => navigation.navigate('Requests' as any)}
              onAddNewData={() => navigation.navigate('Wallet' as any)}
              error={walletError}
              onRetry={handleRetryBalance}
            />
          </View>

          {/* Data Wallet Section */}
          <View style={styles.dataWalletSection}>
            <View style={styles.sectionHeader}>
              <CustomText style={styles.sectionTitle}>Data Wallet</CustomText>
              <Pressable onPress={() => navigation.navigate('Wallet' as any)}>
                <CustomText style={styles.showAllText}>Show All</CustomText>
              </Pressable>
            </View>

            {/* Loading State */}
            {loading && walletItems.length === 0 && (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#3B23A6" />
                <CustomText style={styles.loadingText}>
                  Loading data wallet...
                </CustomText>
              </View>
            )}

            {/* Error State */}
            {error && !loading && (
              <View style={styles.errorContainer}>
                <CustomText style={styles.errorText}>
                  Failed to load data: {error}
                </CustomText>
                <Pressable onPress={refetch} style={styles.retryButton}>
                  <CustomText style={styles.retryText}>Retry</CustomText>
                </Pressable>
              </View>
            )}

            {/* Data Wallet Cards - Real Data */}
            {!loading && !error && walletItems.length > 0 && (
              <View style={styles.dataWalletGrid}>
                {walletItems.map((item) => (
                  <DataWalletCard
                    key={item.type}
                    type={item.type}
                    requestCount={item.requestCount}
                    sharingCount={item.sharingCount}
                    isEmpty={false}
                    comingSoon={item.comingSoon}
                    onPress={() => {
                      if (item.type === 'health') {
                        navigation.navigate('Health');
                      } else {
                        navigation.navigate('DataWalletDetail', {
                          type: item.type,
                        });
                      }
                    }}
                    width={cardWidth}
                    height={146}
                  />
                ))}
              </View>
            )}
          </View>
          <View style={styles.recentEarningsSection}>
            <View style={styles.sectionHeader}>
              <CustomText style={styles.sectionTitle}>Recent Transactions</CustomText>
              <Pressable onPress={() => navigation.navigate('RecentEarning', {})}>
                <CustomText style={styles.showAllText}>See all</CustomText>
              </Pressable>
            </View>

            {/* Loading State */}
            {earningsLoading && recentEarnings.length === 0 && (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#3B23A6" />
                <CustomText style={styles.loadingText}>
                  Loading transactions...
                </CustomText>
              </View>
            )}

            {/* Error State */}
            {earningsError && !earningsLoading && (
              <View style={styles.errorContainer}>
                <CustomText style={styles.errorText}>
                  {earningsError}
                </CustomText>
                <Pressable onPress={refetchEarnings} style={styles.retryButton}>
                  <CustomText style={styles.retryText}>Retry</CustomText>
                </Pressable>
              </View>
            )}

            {/* Transactions List - Real Data */}
            {!earningsLoading && !earningsError && recentEarnings.length > 0 && (
              <View style={styles.earningsList}>
                {recentEarnings.slice(0, 3).map((earning, index) => (
                  <EarningListItem
                    key={earning.id}
                    title={earning.title}
                    subtitle={earning.subtitle}
                    amount={earning.amount}
                    onPress={() => navigation.navigate('RecentEarning', {})}
                    showDivider={index < 2}
                  />
                ))}
              </View>
            )}

            {/* Empty State */}
            {!earningsLoading && !earningsError && recentEarnings.length === 0 && (
              <View style={styles.loadingContainer}>
                <CustomText style={styles.loadingText}>
                  No transactions yet
                </CustomText>
              </View>
            )}
          </View>
        </ScrollView>
      </View>

      <ExitConfirmationModal
        visible={showExitModal}
        onConfirm={handleExitApp}
        onCancel={handleCancelExit}
        title="Exit App?"
        message="Are you sure you want to exit the app?"
        confirmText="Exit"
        cancelText="Cancel"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#3B23A6',
  },
  contentArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  scrollContent: {
    paddingTop: 24,
    paddingBottom: 100,
  },
  balanceSection: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  balanceTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1C1E',
    marginBottom: 16,
    fontFamily: 'Satoshi',
  },
  dimensionLabel: {
    backgroundColor: '#E8F4FF',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignSelf: 'center',
    marginTop: 12,
  },
  dimensionText: {
    color: '#007AFF',
    fontSize: 12,
    fontWeight: '500',
  },
  dataWalletSection: {
    paddingHorizontal: 20,
    marginBottom: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1C1C1E',
    fontFamily: 'Satoshi',
  },
  showAllText: {
    fontSize: 14,
    color: '#8E8E93',
    fontFamily: 'Satoshi',
  },
  dataWalletGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  recentEarningsSection: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  earningsList: {
    backgroundColor: '#FFFFFF',
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#8E8E93',
    fontFamily: 'Satoshi',
  },
  errorContainer: {
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    borderRadius: 12,
  },
  errorText: {
    fontSize: 14,
    color: '#FF3B30',
    fontFamily: 'Satoshi',
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#3B23A6',
    borderRadius: 8,
  },
  retryText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    fontFamily: 'Satoshi',
  },
});

export default HomeScreen;
