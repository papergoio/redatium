import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  Dimensions,
  ImageBackground,
  StatusBar,
  TouchableOpacity,
  Platform,
  BackHandler,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { BiometryTypes } from 'react-native-biometrics';
import { CustomText } from '../../../shared/components/ui/CustomText';
import { Icon } from '../../../shared/components/ui/Icon';
import { RedatiumBrand } from '../../../shared/components/brand/RedatiumBrand';
import { Spacing } from '../../../shared/styles/Constants';
import { PixelPattern } from '../../../shared/components/ui/PixelPattern';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from '../../../localization/useTranslation';
import { useAppDispatch } from '../../../core/store/hooks';
import { setBiometricEnabled, setBiometricAuthenticatedThisSession } from '../slices/authSlice';
import BiometricErrorModal from '../../../shared/components/modals/BiometricErrorModal';
import ExitConfirmationModal from '../../../shared/components/modals/ExitConfirmationModal';
import {
  checkBiometricAvailability,
  getBiometricName,
  performBiometricAuth,
} from '../../../utils/biometricUtils';

const { width, height } = Dimensions.get('window');

const BiometricLoginScreen = () => {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const dispatch = useAppDispatch();

  const [biometricType, setBiometricType] = useState<BiometryTypes | null>(null);
  const [showBlockingError, setShowBlockingError] = useState(false);
  const [errorTitle, setErrorTitle] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [showRetryPrompt, setShowRetryPrompt] = useState(false);
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);

  // Trigger biometric prompt when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      // Check availability and trigger biometric prompt after delay
      const timer = setTimeout(() => {
        checkAvailabilityAndAuth();
      }, 400); // 400ms delay to avoid race conditions

      return () => clearTimeout(timer);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );

  // Handle hardware back button - show exit confirmation
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      setShowExitModal(true);
      return true; // Prevent default back behavior
    });

    return () => backHandler.remove();
  }, []);

  const checkAvailabilityAndAuth = async () => {
    const { available, biometryType } = await checkBiometricAvailability();
    setBiometricType(biometryType);

    console.log('Biometric availability on login:', { available, biometryType });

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
        dispatch(setBiometricEnabled(true));
        dispatch(setBiometricAuthenticatedThisSession(true));
        console.log('Biometric authentication successful');

        // Reset navigation stack to prevent going back to auth screens
        navigation.reset({
          index: 0,
          routes: [{ name: 'MainTabs' as never }],
        });
      } else if (authResult.cancelled) {
        // User cancelled - show retry prompt
        console.log('User cancelled biometric authentication');
        setShowRetryPrompt(true);
      } else {
        // Authentication failed - show blocking error
        console.error('Biometric authentication failed:', authResult.error);
        setErrorTitle(t('biometric.authFailed'));
        setErrorMessage(t('biometric.authFailedMessageBlocking'));
        setShowBlockingError(true);
      }
    } catch (error) {
      console.error('Biometric authentication error:', error);
      setErrorTitle(t('biometric.authFailed'));
      setErrorMessage(t('biometric.authFailedMessageBlocking'));
      setShowBlockingError(true);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleExitApp = () => {
    setShowExitModal(false);
    setTimeout(() => {
      BackHandler.exitApp();
    }, 100);
  };

  const handleCancelExit = () => {
    setShowExitModal(false);
  };

  return (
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
            {/* Top Logo */}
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
                <TouchableOpacity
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
                </TouchableOpacity>
              </View>
            )}
          </View>
        </SafeAreaView>
      </ImageBackground>

      {/* Blocking Error Modal */}
      <BiometricErrorModal
        visible={showBlockingError}
        title={errorTitle}
        message={errorMessage}
      />

      {/* Exit Confirmation Modal */}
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
    alignItems: 'center',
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
    alignItems: 'center',
    paddingBottom: Platform.OS === 'ios' ? 20 : 30,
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

export default BiometricLoginScreen;
