import React, { useEffect, useState } from "react";
import { View, StyleSheet, ScrollView, Pressable, Alert } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { StackNavigationProp } from "@react-navigation/stack";
import { RootStackParamList } from "../../../core/navigation/RootNavigator";
import { colors } from "../../../theme/palette";
import { CustomText } from "../../../shared/components/ui/CustomText";
import { Icon } from "../../../shared/components/ui/Icon";
import { useAppSelector, useAppDispatch } from "../../../core/store/hooks";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useWalletContext } from "../../../wallet/WalletProvider";
import { walletSlice } from "../../wallet/slices/walletSlice";
import { logoutAction } from "../../../core/store/actions";
import HealthDataFileService from "../../../services/HealthDataFileService";
import BankingDataFileService from "../../../services/BankingDataFileService";
import { persistor } from "../../../store";
import ExitConfirmationModal from "../../../shared/components/modals/ExitConfirmationModal";

const { setWalletConnected } = walletSlice.actions;

type ProfileScreenNavigationProp = StackNavigationProp<
  RootStackParamList,
  "Profile"
>;

const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<ProfileScreenNavigationProp>();
  const dispatch = useAppDispatch();
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // Get entire wallet state for debugging
  const walletState = useAppSelector(state => state.wallet);

  // Get wallet account from Redux persist (primary source)
  const persistedAccount = useAppSelector(state => state.wallet.persist.account);

  // Fallback to MetaMask context if Redux doesn't have it
  const { account: contextAccount, chainId, disconnect, switchNetwork, isConnected } = useWalletContext();
  const [isReconnecting, setIsReconnecting] = useState(false);

  // Use persisted account first, fallback to context account
  const account = persistedAccount || contextAccount;

  // Debug log - comprehensive
  console.log('=== ProfileScreen Debug ===');
  console.log('Full wallet state:', JSON.stringify(walletState, null, 2));
  console.log('Redux persisted account:', persistedAccount);
  console.log('Context account:', contextAccount);
  console.log('Final account used:', account);
  console.log('=========================');

  // Sync context account to Redux if it's missing
  useEffect(() => {
    if (contextAccount && chainId && !persistedAccount) {
      console.log('ProfileScreen: Syncing context account to Redux persist');
      dispatch(setWalletConnected({
        account: contextAccount,
        chainId: chainId,
      }));
    }
  }, [contextAccount, chainId, persistedAccount, dispatch]);

  // Check AsyncStorage directly on mount
  useEffect(() => {
    const checkAsyncStorage = async () => {
      try {
        const persistKey = 'persist:redatium';
        const persistedState = await AsyncStorage.getItem(persistKey);

        console.log('=== AsyncStorage Direct Check (ProfileScreen) ===');
        if (persistedState) {
          const parsed = JSON.parse(persistedState);
          if (parsed.wallet) {
            const walletState = JSON.parse(parsed.wallet);
            console.log('Wallet from AsyncStorage:', walletState);
            console.log('Account from AsyncStorage:', walletState?.persist?.account);
          }
        } else {
          console.log('No persisted state in AsyncStorage');
        }
        console.log('================================================');
      } catch (error) {
        console.error('Error reading AsyncStorage:', error);
      }
    };

    checkAsyncStorage();
  }, []);

  const handleClose = () => {
    navigation.goBack();
  };

  const handleDataWallet = () => {
    navigation.navigate("MainTabs");
    // Navigate to Wallet tab
  };

  const handleSecurity = () => {
    // Navigate to Security screen (to be implemented)
    console.log("Security pressed");
  };

  const handleHelp = () => {
    // Navigate to Help screen (to be implemented)
    console.log("Help pressed");
  };

  const getNetworkName = (id: string | null): string => {
    if (!id) return 'Unknown';
    const decimal = parseInt(id, 16);
    if (decimal === 11155111) return 'Sepolia';
    if (decimal === 1) return 'Mainnet';
    return `Chain ${decimal}`;
  };

  const [isSwitchingNetwork, setIsSwitchingNetwork] = useState(false);

  const handleChangeNetwork = async () => {
    if (!isConnected) {
      Alert.alert('Not Connected', 'Please connect your wallet first.');
      return;
    }

    const targetChainId = '0xaa36a7'; // Sepolia
    const currentNetwork = getNetworkName(chainId);
    const targetNetwork = 'Sepolia';

    if (chainId === targetChainId) {
      Alert.alert('Already Connected', `You are already on ${targetNetwork}.`);
      return;
    }

    try {
      setIsSwitchingNetwork(true);
      await switchNetwork(targetChainId);
      Alert.alert('Network Changed', `Switched to ${targetNetwork}.`);
    } catch (error: any) {
      console.error('Failed to switch network:', error);
      Alert.alert('Network Switch Failed', error.message || 'Could not switch network. Please try in MetaMask.');
    } finally {
      setIsSwitchingNetwork(false);
    }
  };

  const handleReconnectWallet = async () => {
    try {
      setIsReconnecting(true);
      console.log('🔄 [ProfileScreen] Disconnecting wallet to trigger reconnect overlay...');
      await disconnect();
      // DisconnectedOverlay will appear automatically and handle the reconnect flow
    } catch (err) {
      console.warn('[ProfileScreen] Disconnect error:', err);
    } finally {
      setIsReconnecting(false);
    }
  };

  const handleTerms = () => {
    // Navigate to Terms & Conditions (to be implemented)
    console.log("Terms & Conditions pressed");
  };

  const handleLogout = () => {
    // Show confirmation modal
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    // Hide modal first
    setShowLogoutModal(false);

    console.log('🔄 [ProfileScreen] Starting logout process...');

    // Step 1: Disconnect wallet and clear WalletConnect session
    try {
      console.log('🔌 [ProfileScreen] Disconnecting wallet...');
      await disconnect();
      console.log('✅ [ProfileScreen] Wallet disconnected');
    } catch (error) {
      console.error('❌ [ProfileScreen] Failed to disconnect wallet:', error);
      // Continue with logout even if wallet disconnect fails
    }

    // Step 2: Clean up ALL health data files from filesystem before logout
    // This deletes all files in the health_data directory, regardless of Redux state
    try {
      await HealthDataFileService.deleteAllHealthData();
    } catch (error) {
      console.error('❌ [ProfileScreen] Failed to clean up health data files:', error);
      // Continue with logout even if file deletion fails
    }

    // Step 3: Clean up ALL banking data files from filesystem before logout
    // This deletes all files in the banking_data directory, regardless of Redux state
    try {
      await BankingDataFileService.deleteAllBankingData();
    } catch (error) {
      console.error('❌ [ProfileScreen] Failed to clean up banking data files:', error);
      // Continue with logout even if file deletion fails
    }

    // Step 4: Clear the onboarding flag
    await AsyncStorage.removeItem('hasSeenOnboarding');
    console.log('✅ [ProfileScreen] Cleared hasSeenOnboarding flag');

    // Step 5: Dispatch logout action to reset all Redux state in memory
    dispatch(logoutAction());
    console.log('✅ [ProfileScreen] Dispatched logoutAction');

    // Step 6: Wait for state to update
    await new Promise(resolve => setTimeout(resolve, 200));

    // Step 7: Flush to persist the cleared state to AsyncStorage
    await persistor.flush();
    console.log('✅ [ProfileScreen] Flushed cleared state to AsyncStorage');

    // Step 8: Purge to completely clear persisted storage
    await persistor.purge();
    console.log('✅ [ProfileScreen] Purged persisted state');

    // Step 9: Verify AsyncStorage is clear
    const keys = await AsyncStorage.getAllKeys();
    console.log('🔍 [ProfileScreen] Remaining AsyncStorage keys:', keys);
    const persistKey = await AsyncStorage.getItem('persist:redatium');
    console.log('🔍 [ProfileScreen] persist:redatium value:', persistKey);

    // Navigate to onboarding
    navigation.reset({
      index: 0,
      routes: [{ name: "Onboarding" }],
    });
  };

  const cancelLogout = () => {
    setShowLogoutModal(false);
  };
console.log(account);
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {/* Header with Close Button and Title */}
        <View style={styles.headerContainer}>
          <View style={styles.header}>
            <Pressable style={styles.closeButton} onPress={handleClose}>
              <Icon name="misuseOutline" size={27} color={colors.indigoBlue} />
            </Pressable>
            <CustomText style={styles.title}>My Profile</CustomText>
            <View style={styles.placeholder} />
          </View>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.profileSection}>
            <View style={styles.photoContainer}>
              <View style={styles.profilePhoto}>
                <Icon name="userAvatar" size={80} color={colors.indigoBlue} />
              </View>
              <View style={styles.editBadge}>
                <Icon name="add" size={12} color={colors.white} />
              </View>
            </View>
            {/*<CustomText style={styles.userName}>George T.</CustomText>*/}
            <View style={styles.walletAddressChip}>
              <CustomText style={styles.walletAddressText}>
                {account || 'No wallet connected'}
              </CustomText>
            </View>
          </View>
          <View style={styles.reviewsContainer}>
            <View style={styles.ratingSection}>
              <CustomText style={styles.ratingNumber}>5.0</CustomText>
              <View style={styles.starsContainer}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <CustomText key={star} style={styles.star}>
                    ★
                  </CustomText>
                ))}
              </View>
            </View>
            <View style={styles.divider} />
            <View style={styles.reviewsSection}>
              <CustomText style={styles.reviewsNumber}>4</CustomText>
              <CustomText style={styles.reviewsLabel}>Reviews</CustomText>
            </View>
          </View>

          {/* Settings Section */}
          <CustomText style={styles.settingsTitle}>Settings</CustomText>

          {/* Setting Cards */}
          <View style={styles.settingsGrid}>
            <Pressable style={styles.settingCard} onPress={handleDataWallet}>
              <Icon name="dataVolumeAlt" size={32} color={colors.indigoBlue} />
              <CustomText style={styles.settingCardTitle}>
                Data Wallet
              </CustomText>
              <CustomText style={styles.settingCardSubtitle}>
                Manage Data
              </CustomText>
            </Pressable>

            <Pressable
              style={styles.settingCard}
              onPress={() => {
                console.log("🔘 Security button pressed!");
                handleSecurity();
              }}
            >
              <Icon name="security" size={32} color={colors.indigoBlue} />
              <CustomText style={styles.settingCardTitle}>Security</CustomText>
              <CustomText style={styles.settingCardSubtitle}>
                Protect Your Account
              </CustomText>
            </Pressable>
          </View>

          <View style={styles.settingsGrid}>
            <Pressable
              style={[styles.settingCard, isReconnecting && styles.settingCardDisabled]}
              onPress={handleReconnectWallet}
              disabled={isReconnecting}
            >
              <Icon name="wallet" size={32} color={colors.indigoBlue} />
              <CustomText style={styles.settingCardTitle}>
                {isReconnecting ? 'Connecting...' : 'Reconnect'}
              </CustomText>
              <CustomText style={styles.settingCardSubtitle}>
                Reconnect Wallet
              </CustomText>
            </Pressable>

            <Pressable style={styles.settingCard} onPress={handleHelp}>
              <Icon name="help" size={32} color={colors.indigoBlue} />
              <CustomText style={styles.settingCardTitle}>Help</CustomText>
              <CustomText style={styles.settingCardSubtitle}>
                Support & Assistance
              </CustomText>
            </Pressable>
          </View>

          {/* Terms & Conditions */}
          <Pressable style={styles.termsContainer} onPress={handleTerms}>
            <CustomText style={styles.termsText}>Terms & Conditions</CustomText>
          </Pressable>

          {/* Logout Button */}
          <Pressable style={styles.logoutButton} onPress={handleLogout}>
            <Icon name="undo" size={20} color={colors.indigoBlue} />
            <CustomText style={styles.logoutText}>Log out</CustomText>
          </Pressable>
        </ScrollView>
      </View>

      {/* Logout Confirmation Modal */}
      <ExitConfirmationModal
        visible={showLogoutModal}
        onConfirm={confirmLogout}
        onCancel={cancelLogout}
        title="Logout Warning"
        message="All user data will be permanently deleted if you proceed. Are you sure you want to logout?"
        confirmText="Logout"
        cancelText="Cancel"
      />

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.indigoBlue,
    paddingTop: 60,
  },
  content: {
    flex: 1,
    backgroundColor: colors.white,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    paddingHorizontal: 20,
  },
  headerContainer: {
    marginTop: 24,
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  closeButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.indigoBlue,
    textAlign: "center",
    flex: 1,
  },
  placeholder: {
    width: 32,
    height: 32,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  profileSection: {
    alignItems: "center",
    marginBottom: 24,
  },
  photoContainer: {
    position: "relative",
    marginBottom: 16,
  },
  profilePhoto: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.lightLavender,
    alignItems: "center",
    justifyContent: "center",
  },
  editBadge: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.indigoBlue,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: colors.white,
  },
  userName: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.indigoBlue,
    marginBottom: 12,
  },
  walletAddressChip: {
    backgroundColor: colors.lightLavender,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    maxWidth: '90%',
  },
  walletAddressText: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.indigoBlue,
    letterSpacing: 0.3,
  },
  reviewsContainer: {
    flexDirection: "row",
    backgroundColor: colors.lightLavender,
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    alignItems: "center",
  },
  ratingSection: {
    flex: 1,
    alignItems: "center",
  },
  ratingNumber: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.indigoBlue,
    marginBottom: 8,
  },
  starsContainer: {
    flexDirection: "row",
    gap: 4,
  },
  star: {
    fontSize: 14,
    color: colors.indigoBlue,
  },
  divider: {
    width: 1,
    height: 40,
    backgroundColor: colors.indigoBlue,
    opacity: 0.2,
    marginHorizontal: 20,
  },
  reviewsSection: {
    flex: 1,
    alignItems: "center",
  },
  reviewsNumber: {
    fontSize: 24,
    fontWeight: "700",
    color: colors.indigoBlue,
    marginBottom: 4,
  },
  reviewsLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: colors.indigoBlue,
  },
  settingsTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: colors.indigoBlue,
    marginBottom: 16,
  },
  settingsGrid: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 12,
  },
  settingCard: {
    flex: 1,
    backgroundColor: colors.lightLavender,
    borderRadius: 16,
    padding: 16,
    minHeight: 140,
  },
  fullWidthCard: {
    width: "100%",
    marginBottom: 24,
  },
  settingCardDisabled: {
    opacity: 0.5,
  },
  settingCardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.indigoBlue,
    marginTop: 12,
    marginBottom: 4,
  },
  settingCardSubtitle: {
    fontSize: 12,
    fontWeight: "400",
    color: colors.textSecondary,
  },
  termsContainer: {
    alignItems: "center",
    paddingVertical: 16,
  },
  termsText: {
    fontSize: 14,
    fontWeight: "400",
    color: colors.textLight,
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
  },
  logoutText: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.indigoBlue,
  },
});

export default ProfileScreen;
