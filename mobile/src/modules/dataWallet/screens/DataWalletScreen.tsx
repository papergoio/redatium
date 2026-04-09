import React, { useState, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { RootStackParamList } from '../../../core/navigation/RootNavigator';
import { RedatiumHeader } from '../../../shared/components/navigation/RedatiumHeader';
import { RedatiumLogo } from '../../../shared/components/ui/RedatiumLogo';
import { DataWalletCard } from '../../home/components/DataWalletCard';
import {
  Notification as NotificationIcon,
  UserAvatar as UserIcon,
} from '../../../assets/icons';
import { useTheme } from '../../../theme/useTheme';
import { CustomText } from '../../../shared/components/ui/CustomText';
import { Spacing } from '../../../shared/styles/Constants';
import { colors } from '../../../theme/palette';
import { useDataWallet } from '../../home/hooks';
import { useAppSelector, useAppDispatch } from '../../../core/store/hooks';
import { useWalletContext } from '../../../wallet/WalletProvider';
import WalletReconnectionBanner from '../../home/components/WalletReconnectionBanner';
import Toast from 'react-native-toast-message';
import { setExternalOperationInProgress } from '../../auth/slices/authSlice';

const { width } = Dimensions.get('window');

type DataWalletScreenNavigationProp = StackNavigationProp<RootStackParamList>;

const DataWalletScreen = () => {
  const navigation = useNavigation<DataWalletScreenNavigationProp>();
  const dispatch = useAppDispatch();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { connect, isConnecting, isConnected } = useWalletContext();

  // Fetch data wallet items from API using the same hook as HomeScreen
  const { walletItems, loading, error, refetch } = useDataWallet();

  // Get wallet state from Redux
  const persistedAccount = useAppSelector(state => state.wallet.persist.account);
  const justCompletedOnboarding = useAppSelector(state => state.app.justCompletedOnboarding);

  // Session state for modal and banner dismissal
  const [hasModalBeenShown, setHasModalBeenShown] = useState(false);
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
      console.log('[DataWalletScreen] Connection already in progress, skipping reconnect');
      return;
    }

    try {
      // Set flag to skip biometric check during external operation
      dispatch(setExternalOperationInProgress(true));

      // Show initial connecting toast
      Toast.show({
        type: 'info',
        text1: 'Connecting to MetaMask...',
        text2: 'Opening MetaMask',
        position: 'top',
        visibilityTime: 3000,
      });

      await connect();

      // On successful reconnection, banner will auto-hide because hasActiveProvider becomes true
      Toast.show({
        type: 'success',
        text1: 'Wallet Connected',
        text2: 'Connected on Sepolia testnet',
        position: 'bottom',
        visibilityTime: 3000,
      });
    } catch (error) {
      console.error('Failed to reconnect wallet:', error);
      // Keep banner visible on error
      const errorMessage = error instanceof Error ? error.message : 'Failed to reconnect wallet';

      // Check for specific error types and show appropriate messages
      if (errorMessage.includes('Sepolia')) {
        Toast.show({
          type: 'error',
          text1: 'Wrong Network',
          text2: 'Please switch to Sepolia testnet in MetaMask',
          position: 'bottom',
          visibilityTime: 5000,
        });
      } else if (errorMessage.includes('timeout') || errorMessage.includes('closed')) {
        Toast.show({
          type: 'error',
          text1: 'Connection Timeout',
          text2: 'MetaMask did not respond. Please try again.',
          position: 'bottom',
          visibilityTime: 4000,
        });
      } else if (errorMessage.includes('rejected') || errorMessage.includes('User')) {
        Toast.show({
          type: 'info',
          text1: 'Connection Cancelled',
          text2: 'You cancelled the connection request',
          position: 'bottom',
          visibilityTime: 3000,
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
      // Clear flag when operation completes (success or failure)
      dispatch(setExternalOperationInProgress(false));
    }
  };

  // Calculate card width to fit 2 cards per row with proper spacing
  const gap = 10;
  const cardWidth = (width - (Spacing.SCREEN_PADDING * 2) - gap) / 2;

  // Memoize styles based on theme
  const styles = useMemo(() => getStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      {/* Purple Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          <RedatiumLogo size="small" showText={true} />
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
          {/* Data Wallet Header */}
          <View style={styles.titleSection}>
            <CustomText textStyle="titleSmall" color={theme.colors.primary} style={styles.pageTitle}>
              Data Wallet
            </CustomText>
          </View>

          {/* Loading Indicator */}
          {loading && walletItems.length === 0 && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
              <CustomText textStyle="body" color={theme.colors.textSecondary} style={styles.loadingText}>
                Loading data wallet...
              </CustomText>
            </View>
          )}

          {/* Error State */}
          {error && !loading && (
            <View style={styles.errorContainer}>
              <CustomText textStyle="body" color={theme.colors.error} style={styles.errorText}>
                Failed to load data: {error}
              </CustomText>
              <Pressable onPress={refetch} style={styles.retryButton}>
                <CustomText textStyle="button" color={theme.colors.white}>
                  Retry
                </CustomText>
              </Pressable>
            </View>
          )}

          {/* Data Wallet Cards Grid */}
          {!loading && !error && Array.isArray(walletItems) && walletItems.length > 0 && (
            <View style={styles.cardsGrid}>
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
                      navigation.navigate('DataWalletDetail' as any, { type: item.type });
                    }
                  }}
                  width={cardWidth}
                  height={146}
                />
              ))}
            </View>
          )}

        </ScrollView>
      </View>
    </View>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.indigoBlue,
  },
  header: {
    backgroundColor: theme.colors.indigoBlue,
    paddingHorizontal: Spacing.SCREEN_PADDING,
    paddingBottom: Spacing.SPACING_20,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerIcons: {
    flexDirection: 'row',
    gap: Spacing.SPACING_12,
  },
  iconButton: {
    padding: Spacing.SPACING_8,
  },
  contentArea: {
    flex: 1,
    backgroundColor: theme.colors.white,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  scrollContent: {
    paddingTop: Spacing.SPACING_24,
    paddingBottom: 100,
  },
  titleSection: {
    paddingHorizontal: Spacing.SCREEN_PADDING,
    marginBottom: Spacing.SPACING_24,
  },
  pageTitle: {
    marginBottom: Spacing.SPACING_16,
  },
  cardsGrid: {
    paddingHorizontal: Spacing.SCREEN_PADDING,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.SPACING_56,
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
    marginHorizontal: Spacing.SPACING_20,
  },
  errorText: {
    textAlign: 'center',
    marginBottom: Spacing.SPACING_12,
  },
  retryButton: {
    paddingVertical: Spacing.SPACING_8,
    paddingHorizontal: Spacing.SPACING_16,
    backgroundColor: theme.colors.primary,
    borderRadius: Spacing.SPACING_8,
  },
});

export default DataWalletScreen;
