import React, { useRef, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/palette';
import { useAppDispatch } from '../store/hooks';
import {
  exchangeTokenStart,
  exchangeTokenSuccess,
  exchangeTokenFailure,
  clearConsentFlow,
} from '../slices/bankingSlice';
import { setExternalOperationInProgress } from '../modules/auth/slices/authSlice';
import psd2Service from '../services/psd2Service';
import { RootStackParamList } from '../navigation/RootNavigator';
import { CompanyLogo } from '../shared';
import { Undo as BackIcon } from '../assets/icons';

type NavigationProp = StackNavigationProp<RootStackParamList, 'NBGOAuth'>;
type RoutePropType = RouteProp<RootStackParamList, 'NBGOAuth'>;

const NBGOAuthScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const route = useRoute<RoutePropType>();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const webViewRef = useRef<WebView>(null);

  const { consentId, authorizationUrl } = route.params;

  const [isLoading, setIsLoading] = useState(true);
  const [isProcessingCallback, setIsProcessingCallback] = useState(false);

  // Set external operation flag when component mounts, clear on unmount
  useEffect(() => {
    console.log('[NBGOAuthScreen] Setting external operation in progress flag');
    dispatch(setExternalOperationInProgress(true));

    return () => {
      console.log('[NBGOAuthScreen] Clearing external operation in progress flag on unmount');
      dispatch(setExternalOperationInProgress(false));
    };
  }, [dispatch]);

  const handleOAuthCallback = async (url: string) => {
    if (isProcessingCallback) {
      return; // Prevent duplicate processing
    }

    try {
      setIsProcessingCallback(true);

      // Extract authorization code from URL
      const urlObj = new URL(url);
      const code = urlObj.searchParams.get('code');

      if (!code) {
        throw new Error('Authorization code not found in callback URL');
      }

      console.log('Authorization code received:', code);

      // Exchange code for token
      dispatch(exchangeTokenStart());

      // TODO: Get actual userId from auth state
      const userId = 'user-123';

      const tokenResponse = await psd2Service.exchangeToken(userId, code);

      dispatch(
        exchangeTokenSuccess({
          bankId: 'nbg',
          bankName: 'National Bank of Greece',
          accessToken: tokenResponse.access_token,
          expiresIn: tokenResponse.expires_in,
        }),
      );

      // Clear external operation flag before navigation
      dispatch(setExternalOperationInProgress(false));

      // Navigate directly to account selection
      navigation.navigate('AccountSelection');
    } catch (error: any) {
      console.error('Error handling OAuth callback:', error);
      dispatch(exchangeTokenFailure(error.message));

      Alert.alert(
        'Connection Failed',
        `Failed to complete bank connection. Please try again.\n\nError: ${error.message}`,
        [
          {
            text: 'Retry',
            onPress: () => navigation.goBack(),
          },
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () => {
              dispatch(clearConsentFlow());
              dispatch(setExternalOperationInProgress(false));
              navigation.navigate('DataWalletDetail', { type: 'banking' });
            },
          },
        ],
      );
    } finally {
      setIsProcessingCallback(false);
    }
  };

  const handleCancel = () => {
    Alert.alert(
      'Cancel Connection',
      'Are you sure you want to cancel connecting your bank account?',
      [
        {
          text: 'No',
          style: 'cancel',
        },
        {
          text: 'Yes',
          onPress: () => {
            dispatch(clearConsentFlow());
            dispatch(setExternalOperationInProgress(false));
            navigation.navigate('DataWalletDetail', { type: 'banking' });
          },
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      {/* Purple Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          <Pressable
            style={styles.backButton}
            onPress={handleCancel}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <BackIcon width={24} height={24} fill="#FFFFFF" />
          </Pressable>
          <Text style={styles.headerTitle}>NBG Authentication</Text>
          <View style={styles.placeholder} />
        </View>
      </View>

      {/* Processing Overlay */}
      {isProcessingCallback && (
        <View style={styles.processingOverlay}>
          <View style={styles.processingCard}>
            <CompanyLogo
              companyId="national-bank-of-greece"
              size={64}
              fallbackColor="#002D72"
            />
            <ActivityIndicator
              size="large"
              color={colors.indigoBlue}
              style={styles.processingLoader}
            />
            <Text style={styles.processingText}>
              Completing connection...
            </Text>
            <Text style={styles.processingSubtext}>
              Securing your bank connection
            </Text>
          </View>
        </View>
      )}

      {/* WebView Container */}
      <View style={styles.webViewContainer}>
        {/* Loading Overlay */}
        {isLoading && (
          <View style={styles.loadingContainer}>
            <View style={styles.loadingCard}>
              <CompanyLogo
                companyId="national-bank-of-greece"
                size={64}
                fallbackColor="#002D72"
              />
              <ActivityIndicator
                size="large"
                color={colors.indigoBlue}
                style={styles.loader}
              />
              <Text style={styles.loadingText}>
                Loading NBG login...
              </Text>
              <Text style={styles.loadingSubtext}>
                Please wait while we connect to National Bank of Greece
              </Text>
            </View>
          </View>
        )}

        <WebView
          ref={webViewRef}
          source={{ uri: authorizationUrl }}
          onLoadStart={() => setIsLoading(true)}
          onLoadEnd={() => setIsLoading(false)}
          onError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            console.error('WebView error:', nativeEvent);
            Alert.alert(
              'Loading Error',
              'Failed to load authentication page. Please check your internet connection.',
            );
          }}
          onShouldStartLoadWithRequest={(request) => {
            // Check if this is our callback URL
            if (request.url.startsWith('https://www.nbg.gr')) {
              console.log('OAuth callback intercepted:', request.url);
              handleOAuthCallback(request.url);
              return false; // Don't load in WebView
            }
            return true;
          }}
          style={styles.webView}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={true}
          scalesPageToFit={true}
          mixedContentMode="compatibility"
          allowsBackForwardNavigationGestures={false}
          sharedCookiesEnabled={true}
          thirdPartyCookiesEnabled={true}
          incognito={true}
          cacheEnabled={false}
          allowFileAccess={false}
          allowUniversalAccessFromFileURLs={false}
          javaScriptCanOpenWindowsAutomatically={false}
          setSupportMultipleWindows={false}
        />
      </View>

      {/* Footer Info Card */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.infoCard}>
          <View style={styles.infoIconContainer}>
            <Text style={styles.infoIconText}>i</Text>
          </View>
          <Text style={styles.infoText}>
            Secure PSD2 connection via National Bank of Greece
          </Text>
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
  // WebView container
  webViewContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: colors.white,
  },
  webView: {
    flex: 1,
    backgroundColor: colors.white,
  },
  // Loading overlay
  loadingContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.white,
    zIndex: 1,
  },
  loadingCard: {
    alignItems: 'center',
    paddingHorizontal: 40,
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
  loadingSubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    fontFamily: 'Satoshi',
    paddingHorizontal: 20,
  },
  // Processing overlay
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    zIndex: 10,
  },
  processingCard: {
    backgroundColor: colors.white,
    paddingVertical: 40,
    paddingHorizontal: 48,
    borderRadius: 24,
    alignItems: 'center',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    maxWidth: 320,
  },
  processingLoader: {
    marginVertical: 24,
  },
  processingText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.indigoBlue,
    marginBottom: 8,
    fontFamily: 'Satoshi',
    textAlign: 'center',
  },
  processingSubtext: {
    fontSize: 14,
    color: colors.textSecondary,
    fontFamily: 'Satoshi',
    textAlign: 'center',
  },
  // Footer
  footer: {
    backgroundColor: colors.white,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  infoCard: {
    flexDirection: 'row',
    backgroundColor: '#E8F5E9',
    padding: 16,
    borderRadius: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    alignItems: 'center',
  },
  infoIconContainer: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.indigoBlue,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoIconText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.white,
    fontFamily: 'Satoshi',
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: colors.textPrimary,
    lineHeight: 18,
    fontFamily: 'Satoshi',
  },
});

export default NBGOAuthScreen;
