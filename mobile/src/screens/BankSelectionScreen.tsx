import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Alert,
} from 'react-native';

import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/palette';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  initiateConsentStart,
  initiateConsentSuccess,
  initiateConsentFailure,
} from '../slices/bankingSlice';
import psd2Service from '../services/psd2Service';
import { RootStackParamList } from '../navigation/RootNavigator';
import { Button, CompanyLogo } from '../shared';
import { Undo as BackIcon } from '../assets/icons';

type NavigationProp = StackNavigationProp<RootStackParamList, 'BankSelection'>;

const BankSelectionScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();

  const { isInitiatingConsent } = useAppSelector((state) => state.banking);
  const [error, setError] = useState<string | null>(null);
  // Automatically initiate consent for NBG when screen loads
  useEffect(() => {
    initiateNBGConsent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initiateNBGConsent = async () => {
    dispatch(initiateConsentStart());
    setError(null);

    try {
      // TODO: Get actual userId from auth state
      const userId = 'user-123';

      const response = await psd2Service.initiateConsent(userId);

      dispatch(
        initiateConsentSuccess({
          consentId: response.consentId,
          authorizationUrl: response.authorizationUrl,
        }),
      );

      // Navigate to OAuth WebView
      navigation.navigate('NBGOAuth', {
        consentId: response.consentId,
        authorizationUrl: response.authorizationUrl,
      });
    } catch (error: any) {
      console.error('Error initiating consent:', error);
      dispatch(initiateConsentFailure(error.message));
      setError(error.message);
    }
  };

  const handleRetry = () => {
    initiateNBGConsent();
  };

  return (
    <View style={styles.container}>
      {/* Purple Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          <Pressable
            style={styles.backButton}
            onPress={() => navigation.navigate('DataWalletDetail', { type: 'banking' })}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <BackIcon width={24} height={24} fill="#FFFFFF" />
          </Pressable>
          <Text style={styles.headerTitle}>Connecting to NBG</Text>
          <View style={styles.placeholder} />
        </View>
      </View>

      {/* White Content Area */}
      <View style={styles.contentArea}>
        <View style={styles.content}>
          {isInitiatingConsent ? (
            <View style={styles.loadingContainer}>
              <CompanyLogo
                companyId="national-bank-of-greece"
                size={80}
                fallbackColor="#002D72"
              />
              <Text style={styles.bankName}>
                National Bank of Greece
              </Text>
              <ActivityIndicator
                size="large"
                color={colors.indigoBlue}
                style={styles.loader}
              />
              <Text style={styles.loadingText}>
                Initiating secure connection...
              </Text>
              <Text style={styles.subtitle}>
                Please wait while we establish a secure connection with your bank using PSD2 protocols.
              </Text>
            </View>
          ) : error ? (
            <View style={styles.errorContainer}>
              <View style={styles.errorIcon}>
                <Text style={styles.errorIconText}>!</Text>
              </View>
              <Text style={styles.errorTitle}>
                Connection Failed
              </Text>
              <Text style={styles.errorMessage}>
                {error}
              </Text>
              <View style={styles.buttonContainer}>
                <Button
                  label="Retry Connection"
                  onPress={handleRetry}
                  variant="primary"
                  size="large"
                  fullWidth
                  style={styles.retryButton}
                />
                <Button
                  label="Go Back"
                  onPress={() => navigation.goBack()}
                  variant="ghost"
                  size="large"
                  fullWidth
                  style={styles.backButtonStyle}
                />
              </View>
            </View>
          ) : null}

          <View style={styles.infoCard}>
            <View style={styles.infoIconContainer}>
              <Text style={styles.infoIconText}>i</Text>
            </View>
            <Text style={styles.infoText}>
              Your bank credentials are never stored. We use secure PSD2 protocols to access your data with your consent.
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.indigoBlue,
  },
  retryButton: {
    marginTop: 16,
    height: 56,
    borderRadius: 28,
  },
  // Header styles
  header: {
    backgroundColor: colors.indigoBlue,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Satoshi',
    flex: 1,
    textAlign: 'center',
  },
  placeholder: {
    width: 40,
  },
  // Content area
  contentArea: {
    flex: 1,
    backgroundColor: colors.white,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  content: {
    flex: 1,
    padding: 24,
    justifyContent: 'space-between',
  },
  // Loading state
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  bankName: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.indigoBlue,
    marginTop: 20,
    marginBottom: 8,
    fontFamily: 'Satoshi',
    textAlign: 'center',
  },
  loader: {
    marginVertical: 32,
  },
  loadingText: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.indigoBlue,
    marginBottom: 12,
    fontFamily: 'Satoshi',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    fontFamily: 'Satoshi',
    paddingHorizontal: 20,
  },
  // Error state
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  errorIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.error,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  errorIconText: {
    fontSize: 40,
    fontWeight: '700',
    color: colors.white,
    fontFamily: 'Satoshi',
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.indigoBlue,
    marginBottom: 12,
    textAlign: 'center',
    fontFamily: 'Satoshi',
  },
  errorMessage: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
    fontFamily: 'Satoshi',
  },
  buttonContainer: {
    width: '100%',
    maxWidth: 300,
  },
  backButtonStyle: {
    marginTop: 12,
  },
  // Info card
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#E8F5E9',
    padding: 20,
    borderRadius: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
  },
  infoIconContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.indigoBlue,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoIconText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
    fontFamily: 'Satoshi',
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: colors.textPrimary,
    lineHeight: 22,
    fontFamily: 'Satoshi',
  },
});

export default BankSelectionScreen;
