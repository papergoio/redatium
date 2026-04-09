import React, { useEffect } from 'react';
import { LogBox, StatusBar, useColorScheme, View, Text, StyleSheet, Linking } from 'react-native';

// Suppress all log notifications on screen for demo/production
LogBox.ignoreAllLogs(true);
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
//import BootSplash from 'react-native-bootsplash';
import { StoreProvider } from './src/core/store/provider';
import { ALCHEMY_API_KEY, WALLETCONNECT_PROJECT_ID } from '@env';
import { ThemeProvider } from './src/theme/ThemeProvider';
import { LocalizationProvider } from './src/localization/LocalizationProvider';
import { TransferProvider } from './src/contexts/TransferContext';
import { WalletProvider } from './src/wallet/WalletProvider';
import { AppDataProvider } from './src/contexts';
import { NotificationsProvider } from './src/core/providers/NotificationsProvider';
import './src/localization/i18n';
import './src/utils/debugStorage'; // Import debug utilities
import RootNavigator from './src/core/navigation/RootNavigator';
import { useAppSelector, useAppDispatch } from './src/core/store/hooks';
import { useWalletContext } from './src/wallet/WalletProvider';
import { setBiometricAuthenticatedThisSession } from './src/modules/auth/slices/authSlice';
import Toast, { BaseToast, ErrorToast, ToastConfig } from 'react-native-toast-message';

// Navigation theme with consistent background color
const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: '#F8F7FE', // Light lavender background
    card: '#F8F7FE',
    primary: '#3B23A6',
  },
};

// Deep linking configuration for WalletConnect
const linking = {
  prefixes: ['redatium://', 'https://redatium.app'],
  config: {
    screens: {
      // Add your screen names here if you need specific routing
      // For now, WalletConnect will handle the deep link internally
    },
  },
  async getInitialURL() {
    // Check if app was opened from a deep link
    const url = await Linking.getInitialURL();
    if (url != null) {
      console.log('[App] Initial URL:', url);
      return url;
    }
    return null;
  },
  subscribe(listener: (url: string) => void) {
    // Listen for deep links while app is running
    const onReceiveURL = ({ url }: { url: string }) => {
      console.log('[App] Received URL:', url);
      listener(url);
    };

    const subscription = Linking.addEventListener('url', onReceiveURL);

    return () => {
      subscription.remove();
    };
  },
};

// Toast configuration with custom styling
const toastConfig: ToastConfig = {
  success: (props) => (
    <BaseToast
      {...props}
      style={toastStyles.successToast}
      contentContainerStyle={toastStyles.contentContainer}
      text1Style={toastStyles.text1}
      text2Style={toastStyles.text2}
      renderLeadingIcon={() => (
        <View style={toastStyles.iconContainer}>
          <Text style={toastStyles.checkIcon}>✓</Text>
        </View>
      )}
    />
  ),
  error: (props) => (
    <ErrorToast
      {...props}
      style={toastStyles.errorToast}
      contentContainerStyle={toastStyles.contentContainer}
      text1Style={toastStyles.text1}
      text2Style={toastStyles.text2}
    />
  ),
};

const toastStyles = StyleSheet.create({
  successToast: {
    borderLeftColor: '#10B981',
    backgroundColor: '#FFFFFF',
    height: 70,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  errorToast: {
    borderLeftColor: '#EF4444',
    backgroundColor: '#FFFFFF',
    height: 70,
    borderRadius: 12,
  },
  contentContainer: {
    paddingHorizontal: 12,
  },
  text1: {
    fontSize: 16,
    fontWeight: '600',
    color: '#3B23A6',
    fontFamily: 'Satoshi',
  },
  text2: {
    fontSize: 14,
    color: '#3B23A6',
    fontFamily: 'Satoshi',
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#10B981',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
    alignSelf: 'center',
  },
  checkIcon: {
    fontSize: 24,
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
});

// Component to handle auto-reconnection to wallet
const AutoConnectWallet: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const persistedAccount = useAppSelector(state => state.wallet.persist.account);
  const isConnected = useAppSelector(state => state.wallet.isConnected);
  const { connect, getBalance, service } = useWalletContext();

  useEffect(() => {
    const autoConnect = async () => {
      // Only auto-connect if we have a persisted account, not already connected, AND service is initialized
      if (persistedAccount && !isConnected && service) {
        console.log('Auto-connecting to wallet:', persistedAccount);
        try {
          // Connect to wallet - useMetaMask hook now handles Redux sync automatically
          await connect();

          // Fetch balance using Infura - no need to wait for MetaMask app
          try {
            const fetchedBalance = await getBalance();
            if (fetchedBalance) {
              console.log('Balance fetched on auto-connect:', fetchedBalance);
            }
          } catch (balanceError) {
            console.warn('Failed to fetch balance on auto-connect:', balanceError);
            // Don't fail auto-connect if balance fetch fails
          }
        } catch (error) {
          console.error('Auto-connect failed:', error);
        }
      } else if (persistedAccount && !isConnected && !service) {
        console.log('Auto-connect skipped: service not initialized yet');
      }
    };

    autoConnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [persistedAccount, isConnected, service]); // Include service in dependencies

  return <>{children}</>;
};

function App(): React.JSX.Element {
  const isDarkMode = useColorScheme() === 'dark';

  const walletConnectConfig = {
    projectId: WALLETCONNECT_PROJECT_ID,
    alchemyApiKey: ALCHEMY_API_KEY,
    dappMetadata: {
      name: 'Redatium',
      url: 'https://redatium.app',
      iconUrl: 'https://redatium.app/icon.png',
    },
  };

  return (
    <SafeAreaProvider>
      <StoreProvider>
          <WalletProvider config={walletConnectConfig}>
          <TransferProvider>
            <NotificationsProvider pollingInterval={30000}>
              <AppDataProvider>
                <LocalizationProvider>
                  <ThemeProvider>
                    <StatusBar
                      barStyle={isDarkMode ? 'light-content' : 'dark-content'}
                      backgroundColor="transparent"
                      translucent
                    />
                    <NavigationContainer
                      theme={navigationTheme}
                      // onReady={() => {
                      //   BootSplash.hide({ fade: true });
                      // }}
                    >
                      <RootNavigator />
                    </NavigationContainer>
                    <Toast config={toastConfig} />
                  </ThemeProvider>
                </LocalizationProvider>
              </AppDataProvider>
            </NotificationsProvider>
          </TransferProvider>
        </WalletProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
export default App;
