import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  Pressable,
  Modal,
  Dimensions,
  ImageBackground,
  StatusBar,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BiometryTypes } from 'react-native-biometrics';
import { CustomText } from '../../../shared/components/ui/CustomText';
import { Icon } from '../../../shared/components/ui/Icon';
import { PixelPattern } from '../../../shared/components/ui/PixelPattern';
import { RedatiumBrand } from '../../../shared/components/brand/RedatiumBrand';
import { Spacing } from '../../../shared/styles/Constants';
import { useTranslation } from '../../../localization/useTranslation';
import { useAppDispatch, useAppSelector } from '../../../core/store/hooks';
import { setBiometricAuthenticatedThisSession } from '../slices/authSlice';
import BiometricErrorModal from '../../../shared/components/modals/BiometricErrorModal';
import {
  checkBiometricAvailability,
  getBiometricName,
  performBiometricAuth,
} from '../../../utils/biometricUtils';

const { width, height } = Dimensions.get('window');

const BiometricAuthGuard: React.FC = () => {
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  // Check if user has wallet, enabled biometrics, and hasn't authenticated this session
  const hasWalletConnected = useAppSelector(state => !!state.wallet.persist.account);
  const biometricEnabled = useAppSelector(state => state.auth.biometricEnabled);
  const biometricAuthenticatedThisSession = useAppSelector(
    state => state.auth.biometricAuthenticatedThisSession
  );

  const [biometricType, setBiometricType] = useState<BiometryTypes | null>(null);
  const [showBlockingError, setShowBlockingError] = useState(false);
  const [errorTitle, setErrorTitle] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [showRetryPrompt, setShowRetryPrompt] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [showGuard, setShowGuard] = useState(false);

  useEffect(() => {
    if (hasWalletConnected && biometricEnabled && !biometricAuthenticatedThisSession) {
      setShowGuard(true);
      checkAvailabilityAndAuth();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasWalletConnected, biometricEnabled, biometricAuthenticatedThisSession]);

  const checkAvailabilityAndAuth = async () => {
    const { available, biometryType } = await checkBiometricAvailability();
    setBiometricType(biometryType);

    console.log('BiometricAuthGuard - Availability check:', { available, biometryType });

    if (!available) {
      // Show blocking error if biometrics are not available
      setErrorTitle(t('biometric.notAvailableTitle'));
      setErrorMessage(t('biometric.notAvailableMessage'));
      setShowBlockingError(true);
    } else {
      // Trigger authentication
      handleBiometricAuth();
    }
  };

  const handleBiometricAuth = async () => {
    if (isAuthenticating) {
      return;
    }

    setIsAuthenticating(true);
    setShowRetryPrompt(false);

    try {
      const biometricName = getBiometricName(biometricType);
      const authResult = await performBiometricAuth(
        t('biometric.loginPrompt').replace('Redatium', biometricName)
      );

      if (authResult.success) {
        // Authentication successful
        console.log('BiometricAuthGuard - Authentication successful');
        dispatch(setBiometricAuthenticatedThisSession(true));
        setShowGuard(false); // Hide guard and allow app access
      } else if (authResult.cancelled) {
        // User cancelled - show retry prompt
        console.log('BiometricAuthGuard - User cancelled authentication');
        setShowRetryPrompt(true);
      } else {
        // Authentication failed - show blocking error
        console.error('BiometricAuthGuard - Authentication failed:', authResult.error);
        setErrorTitle(t('biometric.authFailed'));
        setErrorMessage(t('biometric.authFailedMessageBlocking'));
        setShowBlockingError(true);
      }
    } catch (error) {
      console.error('BiometricAuthGuard - Authentication error:', error);
      setErrorTitle(t('biometric.authFailed'));
      setErrorMessage(t('biometric.authFailedMessageBlocking'));
      setShowBlockingError(true);
    } finally {
      setIsAuthenticating(false);
    }
  };

  // Don't render if guard shouldn't be shown
  if (!showGuard) {
    return null;
  }

  return (
    <>
      {/* Full screen overlay that blocks interaction */}
      <Modal
        visible={showGuard}
        transparent={false}
        animationType="fade"
        onRequestClose={() => {
          // Prevent dismissal - this is a blocking guard
        }}
      >
        <View style={styles.container}>
          <StatusBar barStyle="light-content" />

          <ImageBackground
            source={require('../../../assets/images/onboarding-bg-1.png')}
            style={styles.backgroundImage}
            resizeMode="cover"
          >
            <View style={styles.pixelOverlay}>
              <PixelPattern opacity={0.6} />
            </View>

            <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
              <View style={styles.content}>
                {/* Logo at top */}
                <View style={styles.logoContainer}>
                  <RedatiumBrand
                    iconSize={{ width: 24, height: 30 }}
                    boxSize={{ width: 44, height: 44 }}
                    boxBorderRadius={5}
                    textStyle="h2"
                    textColor="#FFFFFF"
                    textExtraStyle={{ fontWeight: "700" }}
                    gap={Spacing.SPACING_16}
                  />
                </View>

                {/* Spacer */}
                <View style={styles.spacer} />

                {/* Text Content */}
                <View style={styles.textContent}>
                  <CustomText textStyle="large" color="#FFFFFF" style={styles.title}>
                    {showRetryPrompt ? t('biometric.authCancelled') : t('biometric.loginTitle')}
                  </CustomText>
                  <CustomText textStyle="body" color="#FFFFFF" style={styles.subtitle}>
                    {showRetryPrompt
                      ? t('biometric.authCancelledMessage')
                      : t('biometric.loginSubtitle')}
                  </CustomText>
                </View>

                {/* Retry Button */}
                {showRetryPrompt && (
                  <View style={styles.buttonContainer}>
                    <Pressable
                      style={styles.retryButton}
                      onPress={handleBiometricAuth}
                      disabled={isAuthenticating}
                    >
                      <View style={styles.retryIconCircle}>
                        <Icon
                          name={Platform.OS === 'ios' ? 'biometricsFaceId' : 'fingerprint'}
                          size={40}
                        />
                      </View>
                    </Pressable>
                  </View>
                )}
              </View>
            </SafeAreaView>
          </ImageBackground>
        </View>
      </Modal>

      {/* Blocking Error Modal (shown on top of guard) */}
      <BiometricErrorModal
        visible={showBlockingError}
        title={errorTitle}
        message={errorMessage}
      />
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  backgroundImage: {
    flex: 1,
    width: width,
    height: height,
  },
  pixelOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  safeArea: {
    flex: 1,
    zIndex: 2,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  logoContainer: {
    paddingTop: Platform.OS === 'ios' ? 20 : 40,
    alignItems: 'flex-start',
  },
  spacer: {
    flex: 1,
  },
  textContent: {
    marginBottom: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    lineHeight: 40,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    opacity: 0.9,
    lineHeight: 24,
    textAlign: 'center',
  },
  buttonContainer: {
    paddingBottom: Platform.OS === 'ios' ? 20 : 30,
    alignItems: 'center',
  },
  retryButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default BiometricAuthGuard;
