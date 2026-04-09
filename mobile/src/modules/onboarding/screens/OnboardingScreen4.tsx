import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PrimaryButton } from '../../../shared/components/buttons/PrimaryButton';
import { CustomText } from '../../../shared/components/ui/CustomText';
import { RedatiumBrand } from '../../../shared/components/brand/RedatiumBrand';
import { UserAvatar } from '../../../assets/icons';
import { useWalletContext } from '../../../wallet/WalletProvider';
import { useAppDispatch } from '../../../core/store/hooks';
import { walletSlice } from '../../wallet/slices/walletSlice';
import { setJustCompletedOnboarding } from '../../../core/slices/appSlice';
import { useTranslation } from '../../../localization/useTranslation';
import { useTheme } from '../../../theme/useTheme';
import { useAppSelector } from '../../../core/store/hooks';

import { TextStyles } from '../../../theme/textStyles';
import { Spacing } from '../../../shared/styles/Constants';

const { setBalance } = walletSlice.actions;

// Display full wallet address
const formatWalletAddress = (address: string | null) => {
  if (!address) return '';
  return address;
};

const OnboardingScreen4 = () => {
  const navigation = useNavigation();
  const [isFetchingBalance, setIsFetchingBalance] = useState(false);
  const { t } = useTranslation();
  const { theme } = useTheme();

  const { account, isConnected, getBalance } = useWalletContext();
  const dispatch = useAppDispatch();

  const handleGoHome = async () => {
    setIsFetchingBalance(true);

    // Check if wallet is actually connected
    console.log('Wallet connection status:', { isConnected, account });

    if (isConnected && account) {
      try {
        // Fetch wallet balance before going to home
        console.log('Fetching balance for account:', account);

        // Fetch balance using Infura - should be fast and reliable
        const balance = await getBalance();
        if (balance) {
          console.log('Balance fetched successfully:', balance);
          dispatch(setBalance(balance));
        } else {
          console.warn('Balance is null or undefined');
        }
      } catch (error) {
        console.error('Failed to fetch balance:', error);
        // Don't block navigation if balance fetch fails - user can see balance later
      }
    } else {
      console.warn('Wallet not connected, skipping balance fetch');
    }

    // Mark onboarding as completed
    try {
      await AsyncStorage.setItem('hasSeenOnboarding', 'true');
    } catch (error) {
      console.error('Failed to save onboarding status:', error);
    }

    // Set flag to indicate user just completed onboarding (prevents immediate reconnection modal)
    dispatch(setJustCompletedOnboarding(true));

    setIsFetchingBalance(false);

    // Navigate to network switch first (ensures correct chain before registration)
    navigation.navigate('NetworkSwitch' as never);
  };

  const styles = React.useMemo(() => getStyles(theme), [theme]);

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.content}>
          {/* Top Logo */}
          <View style={styles.topLogoContainer}>
            <RedatiumBrand
              iconSize={{ width: 24, height: 30 }}
              boxSize={{ width: 44, height: 44 }}
              boxBorderRadius={5}
              textStyle="h2"
              textColor={theme.colors.textInverse}
              textExtraStyle={{ fontWeight: '700' }}
              gap={Spacing.SPACING_16}
            />
          </View>

          {/* Title and Subtitle */}
          <View style={styles.textContainer}>
            <CustomText textStyle="large" color={theme.colors.textInverse} style={styles.title}>
              {t('onboarding.title4')}
            </CustomText>
            <CustomText textStyle="body" color={theme.colors.textInverse} style={styles.subtitle}>
              {t('onboarding.subtitle4')}
            </CustomText>
          </View>

          {/* Wallet Address Card */}
          <View style={styles.walletCard}>
            <View style={styles.avatarContainer}>
              <UserAvatar width={32} height={32} />
            </View>
            <View style={styles.walletAddressContainer}>
              <CustomText textStyle="body" style={styles.walletAddressText}>
                {formatWalletAddress(account)}
              </CustomText>
            </View>
          </View>

          {/* Spacer */}
          <View style={styles.spacer} />

          {/* Button */}
          <View style={styles.buttonContainer}>
            <PrimaryButton
              label={isFetchingBalance ? '' : t('onboarding.goHome')}
              onPress={handleGoHome}
              fullWidth
              disabled={isFetchingBalance}
              style={styles.button}
              textStyle={styles.buttonText}
            >
              {isFetchingBalance && (
                <ActivityIndicator size="small" color={theme.colors.indigoBlue} />
              )}
            </PrimaryButton>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.indigoBlue,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.SCREEN_PADDING,
  },
  topLogoContainer: {
    paddingTop: Platform.OS === 'ios' ? Spacing.SPACING_12 : Spacing.SPACING_20,
    marginBottom: Spacing.SPACING_32,
  },
  textContainer: {
    marginBottom: Spacing.SPACING_24,
  },
  title: {
    ...TextStyles.large,
    fontWeight: '700',
    marginBottom: Spacing.SPACING_8,
  },
  subtitle: {
    ...TextStyles.body,
    opacity: 0.9,
  },
  walletCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.mintGreen,
    padding: Spacing.SPACING_8,
    borderRadius: Spacing.CARD_RADIUS,
  },
  avatarContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.SPACING_16,
  },
  walletAddressContainer: {
    flex: 1,
    backgroundColor: 'rgba(91, 63, 228, 0.3)',
    paddingVertical: Spacing.SPACING_12,
    paddingHorizontal: Spacing.SPACING_12,
    borderRadius: Spacing.BUTTON_RADIUS,
    minHeight: Spacing.BUTTON_HEIGHT,
  },
  walletAddressText: {
    ...TextStyles.body,
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.indigoBlue,
    textAlign: 'center',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  spacer: {
    flex: 1,
  },
  buttonContainer: {
    paddingBottom: Platform.OS === 'ios' ? Spacing.SPACING_32 : Spacing.SPACING_40,
  },
  button: {
    borderRadius: Spacing.BUTTON_RADIUS,
    backgroundColor: theme.colors.mintGreen,
  },
  buttonText: {
    color: theme.colors.indigoBlue,
  },
});

export default OnboardingScreen4;
