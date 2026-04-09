import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { CustomText } from '../shared/components/ui/CustomText';
import { PrimaryButton } from '../shared/components/buttons/PrimaryButton';
import { RedatiumBrand } from '../shared/components/brand/RedatiumBrand';
import { Icon } from '../shared/components/ui/Icon';
import { useTheme } from '../theme/useTheme';
import { useWalletContext } from '../wallet/WalletProvider';
import { useAppSelector, useAppDispatch } from '../core/store/hooks';
import { walletSlice } from '../modules/wallet/slices/walletSlice';
import BlockchainService from '../services/BlockchainService';
import SignalRService from '../services/SignalRService';
import { httpClient } from '../services/BaseService';

import { TextStyles } from '../theme/textStyles';
import { Spacing } from '../shared/styles/Constants';

const { setRegistered, setRegistrationTxHash, setRegistering } = walletSlice.actions;

type RegistrationStep = 'checking' | 'ready' | 'sending' | 'waiting' | 'confirmed' | 'error';

const RegistrationScreen = () => {
  const navigation = useNavigation();
  const { theme } = useTheme();
  const { service } = useWalletContext();
  const dispatch = useAppDispatch();
  const account = useAppSelector(state => state.wallet.persist.account);

  const [step, setStep] = useState<RegistrationStep>('checking');
  const [txHash, setTxHash] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  const navigateForward = () => {
    navigation.reset({
      index: 0,
      routes: [{ name: 'BiometricSetup' as never }],
    });
  };

  // Check if user is already registered on the backend
  useEffect(() => {
    const checkRegistration = async () => {
      if (!account) return;
      try {
        const response = await httpClient.get<any>(`/user/wallet/check/${account}`);
        if (response?.payload?.isRegistered) {
          dispatch(setRegistered(true));
          navigateForward();
          return;
        }
      } catch (err) {
        console.log('[Registration] Backend check failed, assuming not registered');
      }
      setStep('ready');
    };
    checkRegistration();
  }, [account]);

  // Connect to SignalR for real-time notification
  useEffect(() => {
    if (!account) return;

    const connectSignalR = async () => {
      try {
        await SignalRService.connect(account);
        unsubscribeRef.current = SignalRService.onUserRegistered((data) => {
          console.log('[Registration] Received UserRegistered notification:', data);
          dispatch(setRegistered(true));
          if (data.transactionHash) {
            dispatch(setRegistrationTxHash(data.transactionHash));
          }
          setStep('confirmed');
          setTimeout(() => navigateForward(), 1500);
        });
      } catch (err) {
        console.warn('[Registration] SignalR connection failed, will fall back to polling');
      }
    };

    connectSignalR();

    return () => {
      unsubscribeRef.current?.();
      SignalRService.disconnect();
    };
  }, [account]);

  // Polling fallback: check backend every 5s while waiting for confirmation
  useEffect(() => {
    if (step !== 'waiting' || !account) return;

    const interval = setInterval(async () => {
      try {
        const response = await httpClient.get<any>(`/user/wallet/check/${account}`);
        if (response?.payload?.isRegistered) {
          console.log('[Registration] Polling detected registration');
          clearInterval(interval);
          dispatch(setRegistered(true));
          setStep('confirmed');
          setTimeout(() => navigateForward(), 1500);
        }
      } catch (err) {
        // ignore polling errors
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [step, account]);

  const handleRegister = async () => {
    if (!account || !service) return;

    setStep('sending');
    setErrorMessage(null);
    dispatch(setRegistering(true));

    try {
      const result = await BlockchainService.registerUser(account, {
        metaMaskService: service,
      });

      if (result.success) {
        setTxHash(result.transactionHash);
        dispatch(setRegistrationTxHash(result.transactionHash));
        setStep('waiting');
      } else {
        setErrorMessage(result.error || 'Registration transaction failed');
        setStep('error');
      }
    } catch (err: any) {
      const msg = err?.message || 'Registration failed';
      if (msg.includes('USER_REJECTED') || msg.includes('rejected by user')) {
        setErrorMessage('Transaction was rejected. Please try again.');
      } else {
        setErrorMessage(msg);
      }
      setStep('error');
    } finally {
      dispatch(setRegistering(false));
    }
  };

  const styles = React.useMemo(() => getStyles(theme), [theme]);

  const renderContent = () => {
    switch (step) {
      case 'checking':
        return (
          <>
            <ActivityIndicator size="large" color={theme.colors.mintGreen} />
            <CustomText textStyle="body" color={theme.colors.textInverse} style={styles.statusText}>
              Checking registration status...
            </CustomText>
          </>
        );

      case 'ready':
        return (
          <>
            <View style={styles.textContainer}>
              <CustomText textStyle="large" color={theme.colors.textInverse} style={styles.title}>
                Register on Blockchain
              </CustomText>
              <CustomText textStyle="body" color={theme.colors.textInverse} style={styles.subtitle}>
                To use Redatium, your wallet needs to be registered on the blockchain. This is a one-time transaction that costs a small amount of gas.
              </CustomText>
            </View>

            <View style={styles.infoCard}>
              <View style={styles.iconContainer}>
                <Icon name="wallet" size={32} />
              </View>
              <View style={styles.infoContent}>
                <CustomText textStyle="body" style={styles.infoTitle}>
                  One-time registration
                </CustomText>
                <CustomText textStyle="small" style={styles.infoSubtitle}>
                  Requires Sepolia ETH for gas
                </CustomText>
              </View>
            </View>
          </>
        );

      case 'sending':
        return (
          <>
            <ActivityIndicator size="large" color={theme.colors.mintGreen} />
            <CustomText textStyle="body" color={theme.colors.textInverse} style={styles.statusText}>
              Sending registration transaction...
            </CustomText>
            <CustomText textStyle="small" color={theme.colors.textInverse} style={[styles.statusText, { opacity: 0.7 }]}>
              Please approve in MetaMask
            </CustomText>
          </>
        );

      case 'waiting':
        return (
          <>
            <ActivityIndicator size="large" color={theme.colors.mintGreen} />
            <CustomText textStyle="body" color={theme.colors.textInverse} style={styles.statusText}>
              Transaction submitted!
            </CustomText>
            <CustomText textStyle="small" color={theme.colors.textInverse} style={[styles.statusText, { opacity: 0.7 }]}>
              Waiting for blockchain confirmation...
            </CustomText>
            {txHash && (
              <CustomText textStyle="small" color={theme.colors.textInverse} style={[styles.statusText, { opacity: 0.5, fontSize: 11 }]}>
                Tx: {txHash.slice(0, 10)}...{txHash.slice(-8)}
              </CustomText>
            )}
          </>
        );

      case 'confirmed':
        return (
          <>
            <View style={styles.infoCard}>
              <View style={styles.iconContainer}>
                <Icon name="security" size={32} />
              </View>
              <View style={styles.infoContent}>
                <CustomText textStyle="body" style={styles.infoTitle}>
                  Registration confirmed!
                </CustomText>
              </View>
            </View>
          </>
        );

      case 'error':
        return (
          <>
            <View style={styles.textContainer}>
              <CustomText textStyle="large" color={theme.colors.textInverse} style={styles.title}>
                Registration Failed
              </CustomText>
              <CustomText textStyle="body" color={theme.colors.textInverse} style={styles.subtitle}>
                {errorMessage}
              </CustomText>
            </View>
          </>
        );
    }
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.content}>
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

          {renderContent()}

          <View style={styles.spacer} />

          {(step === 'ready' || step === 'error') && (
            <View style={styles.buttonContainer}>
              <PrimaryButton
                label={step === 'error' ? 'Try Again' : 'Register Now'}
                onPress={handleRegister}
                fullWidth
                style={styles.button}
                textStyle={styles.buttonText}
              />
            </View>
          )}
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
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.mintGreen,
    padding: Spacing.SPACING_8,
    borderRadius: Spacing.CARD_RADIUS,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: theme.colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: Spacing.SPACING_16,
  },
  infoContent: {
    flex: 1,
    backgroundColor: 'rgba(91, 63, 228, 0.3)',
    paddingVertical: Spacing.SPACING_12,
    paddingHorizontal: Spacing.SPACING_12,
    borderRadius: Spacing.BUTTON_RADIUS,
    minHeight: Spacing.BUTTON_HEIGHT,
    justifyContent: 'center',
  },
  infoTitle: {
    ...TextStyles.body,
    fontSize: 15,
    fontWeight: '700',
    color: theme.colors.indigoBlue,
    textAlign: 'center',
  },
  infoSubtitle: {
    fontSize: 12,
    color: theme.colors.indigoBlue,
    textAlign: 'center',
    opacity: 0.7,
    marginTop: Spacing.SPACING_4,
  },
  statusText: {
    textAlign: 'center',
    marginTop: Spacing.SPACING_16,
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

export default RegistrationScreen;
