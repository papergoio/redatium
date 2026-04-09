import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Platform,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { BiometryTypes } from 'react-native-biometrics';
import { CustomText } from '../../../shared/components/ui/CustomText';
import { RedatiumBrand } from '../../../shared/components/brand/RedatiumBrand';
import { Icon } from '../../../shared/components/ui/Icon';
import { PrimaryButton } from '../../../shared/components/buttons/PrimaryButton';
import { useTranslation } from '../../../localization/useTranslation';
import { useTheme } from '../../../theme/useTheme';
import { useAppDispatch } from '../../../core/store/hooks';
import { setBiometricEnabled, setBiometricAuthenticatedThisSession } from '../slices/authSlice';
import BiometricErrorModal from '../../../shared/components/modals/BiometricErrorModal';
import ExitConfirmationModal from '../../../shared/components/modals/ExitConfirmationModal';
import { Spacing } from '../../../shared/styles/Constants';
import {
  checkBiometricAvailability,
  getBiometricName,
  performBiometricAuth,
  createBiometricKeys,
} from '../../../utils/biometricUtils';

const BiometricSetupScreen = () => {
  const navigation = useNavigation();
  const { t } = useTranslation();
  const { theme } = useTheme();
  const dispatch = useAppDispatch();

  const [biometricType, setBiometricType] = useState<BiometryTypes | null>(null);
  const [isAvailable, setIsAvailable] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showBlockingError, setShowBlockingError] = useState(false);
  const [errorTitle, setErrorTitle] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [showRetryPrompt, setShowRetryPrompt] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);

  useEffect(() => {
    checkAvailability();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle hardware back button - show exit confirmation
  useEffect(() => {
    const backHandler = BackHandler.addEventListener('hardwareBackPress', () => {
      setShowExitModal(true);
      return true; // Prevent default back behavior
    });

    return () => backHandler.remove();
  }, []);

  const checkAvailability = async () => {
    const { available, biometryType } = await checkBiometricAvailability();
    setIsAvailable(available);
    setBiometricType(biometryType);

    console.log('Biometric availability:', { available, biometryType });

    // Show blocking error if biometrics are not available
    if (!available) {
      setErrorTitle(t('biometric.notAvailableTitle'));
      setErrorMessage(t('biometric.notAvailableMessage'));
      setShowBlockingError(true);
    }
  };

  const handleEnableBiometric = async () => {
    if (!isAvailable) {
      return;
    }

    setIsLoading(true);
    setShowRetryPrompt(false);

    try {
      // Create biometric keys
      const publicKey = await createBiometricKeys();
      console.log('Biometric keys created:', publicKey);

      // Perform biometric authentication
      const biometricName = getBiometricName(biometricType);
      const authResult = await performBiometricAuth(`Enable ${biometricName}`);

      if (authResult.success) {
        // Authentication successful
        console.log('BiometricSetupScreen - Setting biometricEnabled=true and biometricAuthenticatedThisSession=true');
        dispatch(setBiometricEnabled(true));
        dispatch(setBiometricAuthenticatedThisSession(true));
        console.log('Biometric authentication enabled successfully');

        // Reset navigation stack to prevent going back to auth screens
        navigation.reset({
          index: 0,
          routes: [{ name: 'MainTabs' as never }],
        });
      } else if (authResult.cancelled) {
        // User cancelled - show retry prompt
        console.log('User cancelled biometric setup');
        setShowRetryPrompt(true);
      } else {
        // Authentication failed - show blocking error
        console.error('Biometric authentication failed:', authResult.error);
        setErrorTitle(t('biometric.authFailed'));
        setErrorMessage(t('biometric.authFailedMessageBlocking'));
        setShowBlockingError(true);
      }
    } catch (error) {
      console.error('Biometric setup error:', error);
      setErrorTitle(t('biometric.setupFailed'));
      setErrorMessage(t('biometric.setupFailedMessage'));
      setShowBlockingError(true);
    } finally {
      setIsLoading(false);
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

  const styles = React.useMemo(() => getStyles(theme), [theme]);

  return (
    <SafeAreaView style={styles.container}>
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

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Biometric Icon */}
          <View style={styles.iconContainer}>
            <View style={styles.iconCircle}>
              <Icon
                name={Platform.OS === 'ios' ? 'biometricsFaceId' : 'fingerprint'}
                size={80}
              />
            </View>
          </View>

          {/* Text Content */}
          <View style={styles.textContainer}>
            <CustomText textStyle="large" color={theme.colors.textInverse} style={styles.title}>
              {showRetryPrompt ? t('biometric.authCancelled') : t('biometric.setupTitle')}
            </CustomText>
            <CustomText textStyle="body" color={theme.colors.textInverse} style={styles.subtitle}>
              {showRetryPrompt
                ? t('biometric.setupCancelledMessage')
                : t('biometric.setupSubtitle').replace(
                    'Face ID/Touch ID',
                    getBiometricName(biometricType)
                  )}
            </CustomText>
          </View>
        </View>

        {/* Spacer */}
        <View style={styles.spacer} />

        {/* Bottom Buttons */}
        <View style={styles.buttonContainer}>
          {isAvailable && (
            <PrimaryButton
              label={
                isLoading
                  ? t('common.loading')
                  : showRetryPrompt
                  ? t('biometric.tryAgain')
                  : t('biometric.enableButton')
              }
              onPress={handleEnableBiometric}
              fullWidth
              disabled={isLoading}
              loading={isLoading}
              style={styles.button}
              textStyle={styles.buttonText}
            />
          )}
        </View>
      </View>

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
    </SafeAreaView>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.indigoBlue,
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.SCREEN_PADDING,
  },
  topLogoContainer: {
    paddingTop: Platform.OS === 'ios' ? Spacing.SPACING_12 : Spacing.SPACING_20,
    alignItems: 'flex-start',
    marginBottom: Spacing.SPACING_32,
  },
  mainContent: {
    alignItems: 'center',
    paddingTop: 40,
  },
  iconContainer: {
    marginBottom: 40,
  },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: Spacing.SPACING_16,
  },
  subtitle: {
    fontSize: 16,
    textAlign: 'center',
    opacity: 0.9,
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

export default BiometricSetupScreen;
