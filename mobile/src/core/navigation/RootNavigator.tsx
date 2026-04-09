import React, { useState, useEffect, useRef,  } from "react";
import { createStackNavigator, CardStyleInterpolators } from "@react-navigation/stack";
import { View, StyleSheet, Platform, AppState, AppStateStatus } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import OnboardingNavigator from "../../modules/onboarding/navigation/OnboardingNavigator";
import TabNavigator from "./TabNavigator";
import SettingsScreen from "../../modules/profile/screens/SettingsScreen";
import LanguageSelectorScreen from "../../modules/profile/screens/LanguageSelectorScreen";
import ProfileScreen from "../../modules/profile/screens/ProfileScreen";
import BiometricSetupScreen from "../../modules/auth/screens/BiometricSetupScreen";
import BiometricLoginScreen from "../../modules/auth/screens/BiometricLoginScreen";
import NotificationsScreen from "../../modules/notifications/screens/NotificationsScreen";
import RecentEarningScreen from "../../modules/wallet/screens/RecentEarningScreen";
import ChannelScreen from "../../modules/wallet/screens/ChannelScreen";
import DataWalletDetailScreen from "../../modules/dataWallet/screens/DataWalletDetailScreen";
import ConnectDataSourceScreen from "../../modules/dataWallet/screens/ConnectDataSourceScreen";
import ConnectionDetailsScreen from "../../modules/dataWallet/screens/ConnectionDetailsScreen";
import DataSourceSuccessScreen from "../../modules/dataWallet/screens/DataSourceSuccessScreen";
import EditConnectedSourcesScreen from "../../modules/dataWallet/screens/EditConnectedSourcesScreen";
import SourceActionSheetScreen from "../../modules/dataWallet/screens/SourceActionSheetScreen";
import HealthDataScreen from "../../screens/HealthDataScreen";
import HealthDataSourcesScreen from "../../screens/HealthDataSourcesScreen";
import ConnectHealthScreen from "../../screens/ConnectHealthScreen";
import SetHealthPriceScreen from "../../screens/SetHealthPriceScreen";
import DataSourceSelectionScreen from "../../screens/DataSourceSelectionScreen";
import BankSelectionScreen from "../../screens/BankSelectionScreen";
import NBGOAuthScreen from "../../screens/NBGOAuthScreen";
import AccountSelectionScreen from "../../screens/AccountSelectionScreen";
import SetOfferPriceScreen from "../../screens/SetOfferPriceScreen";
import TransactionResultsScreen from "../../screens/TransactionResultsScreen";
import DataBrowserScreen from "../../screens/DataBrowserScreen";
import NetworkSwitchScreen from "../../screens/NetworkSwitchScreen";
import RegistrationScreen from "../../screens/RegistrationScreen";
import { useNavigation, NavigationProp } from "@react-navigation/native";
import { useAppSelector } from "../store/hooks";
import { useTheme } from "../../theme/useTheme.ts";
import DisconnectedOverlay from '../../shared/components/overlays/DisconnectedOverlay';


const BiometricNavigationGuard: React.FC = () => {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const hasWalletConnected = useAppSelector(
    (state) => !!state.wallet.persist.account
  );
  const biometricEnabled = useAppSelector(
    (state) => state.auth.biometricEnabled
  );
  const biometricAuthenticatedThisSession = useAppSelector(
    (state) => state.auth.biometricAuthenticatedThisSession
  );
  const isExternalOperationInProgress = useAppSelector(
    (state) => state.auth.isExternalOperationInProgress
  );

  // Track if we've already checked on mount to avoid duplicate navigation
  const hasCheckedOnMount = useRef(false);
  // Track when app goes to background to implement grace period
  const backgroundTimestamp = useRef<number | null>(null);

  /**
   * Determines if biometric authentication is needed
   * Skip if external operation (OAuth/wallet) is in progress to avoid interruption
   */
  const needsBiometricAuth = () => {
    return (
      hasWalletConnected &&
      biometricEnabled &&
      !biometricAuthenticatedThisSession &&
      !isExternalOperationInProgress
    );
  };

  /**
   * Navigate to BiometricLogin if auth is needed
   * Uses reset to ensure clean navigation and prevent back button issues
   */
  const checkAndNavigate = (source: string) => {
    if (needsBiometricAuth()) {
      console.log(`[BiometricGuard] Navigating to BiometricLogin (source: ${source})`, {
        hasWalletConnected,
        biometricEnabled,
        biometricAuthenticatedThisSession,
        isExternalOperationInProgress,
      });
      // Use reset to ensure clean navigation stack
      navigation.reset({
        index: 0,
        routes: [{ name: "BiometricLogin" }],
      });
    } else if (isExternalOperationInProgress) {
      console.log(`[BiometricGuard] Skipping biometric check - External operation in progress (source: ${source})`);
    }
  };

  // Check on mount for cold starts
  useEffect(() => {
    if (!hasCheckedOnMount.current) {
      hasCheckedOnMount.current = true;
      console.log("[BiometricGuard] Initial check on mount", {
        hasWalletConnected,
        biometricEnabled,
        biometricAuthenticatedThisSession,
      });
      // Small delay to ensure navigation is ready
      const timer = setTimeout(() => {
        checkAndNavigate("cold-start");
      }, 100);
      return () => clearTimeout(timer);
    }
  }, []);

  // Listen for app state changes (background -> foreground)
  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      (nextAppState: AppStateStatus) => {
        if (nextAppState === "background" || nextAppState === "inactive") {
          // Track when app goes to background
          backgroundTimestamp.current = Date.now();
          console.log("[BiometricGuard] App going to background");
        } else if (nextAppState === "active") {
          console.log("[BiometricGuard] App became active");

          // Implement grace period: if app was in background for < 30 seconds,
          // don't require re-authentication (useful for wallet connections)
          const timeInBackground = backgroundTimestamp.current
            ? Date.now() - backgroundTimestamp.current
            : Infinity;

          const GRACE_PERIOD_MS = 30000; // 30 seconds

          if (timeInBackground < GRACE_PERIOD_MS) {
            console.log(`[BiometricGuard] Grace period active (${Math.round(timeInBackground / 1000)}s in background) - skipping auth`);
          } else {
            console.log(`[BiometricGuard] Grace period expired (${Math.round(timeInBackground / 1000)}s in background) - checking auth`);
            checkAndNavigate("foreground");
          }

          // Reset timestamp
          backgroundTimestamp.current = null;
        }
      }
    );

    return () => {
      subscription.remove();
    };
  }, [
    hasWalletConnected,
    biometricEnabled,
    biometricAuthenticatedThisSession,
    isExternalOperationInProgress,
  ]);

  return null;
};

export type RootStackParamList = {
  Onboarding: undefined;
  Registration: undefined;
  NetworkSwitch: undefined;
  BiometricSetup: undefined;
  BiometricLogin: undefined;
  MainTabs: undefined;
  Settings: undefined;
  LanguageSelector: undefined;
  Notifications: undefined;
  RecentEarning: { dataType?: string };
  DataWalletDetail: { type: "banking" | "location" | "browsing" | "health" };
  ConnectDataSource: {
    dataType: "banking" | "location" | "browsing" | "health";
  };
  ConnectionDetails: { sourceId: string; dataType: 'banking' | 'location' | 'browsing' | 'health' };
  DataSourceSuccess: { sourceId: string };
  EditConnectedSources: {
    categoryId: string;
    dataType: "banking" | "location" | "browsing" | "health";
  };
  SourceActionSheet: {
    sourceId: string;
    sourceName: string;
    lastSync?: string;
    type: "dataFrom" | "sharedWith";
    categoryId: string;
    dataType: "banking" | "location" | "browsing" | "health";
  };
  Profile: undefined;
  DataSourceSelection: undefined;
  BankSelection: undefined;
  NBGOAuth: {
    consentId: string;
    authorizationUrl: string;
  };
  AccountSelection: undefined;
  SetOfferPrice: {
    bankName: string;
    bankId: string;
    accountCount: number;
    onConfirm: (price: number) => void;
  };
  TransactionResults: {
    dataId: string;
  };
  DataBrowser: undefined;
  Health: undefined;
  HealthData: undefined;
  HealthDataSources: undefined;
  ConnectHealth: undefined;
  SetHealthPrice: {
    onConfirm: (price: number, description: string) => void;
  };
  Channel: undefined;
};

const Stack = createStackNavigator<RootStackParamList>();

/**
 * RootNavigator
 *
 * Manages the main navigation stack and determines the initial route based on:
 * - Whether user has seen onboarding
 * - Whether wallet is connected
 * - Whether biometrics are configured
 *
 * Initial route is calculated ONCE on mount. Runtime navigation changes
 * (like requiring biometric auth when app comes to foreground) are handled
 * by BiometricNavigationGuard.
 */
const RootNavigator = () => {
  const [initialRoute, setInitialRoute] = useState<
    "Onboarding" | "BiometricSetup" | "BiometricLogin" | "MainTabs"
  >("Onboarding");
  const [isInitializing, setIsInitializing] = useState(true);

  // Get auth state from Redux
  const hasWalletConnected = useAppSelector(
    (state) => !!state.wallet.persist.account
  );
  const biometricEnabled = useAppSelector(
    (state) => state.auth.biometricEnabled
  );
  const biometricAuthenticatedThisSession = useAppSelector(
    (state) => state.auth.biometricAuthenticatedThisSession
  );
  const { theme } = useTheme();

  /**
   * Calculate initial route ONCE on mount
   * This determines where the app starts, but doesn't handle runtime navigation
   */
  useEffect(() => {
    const determineInitialRoute = async () => {
      try {
        const hasSeenOnboarding = await AsyncStorage.getItem("hasSeenOnboarding");

        console.log("[RootNavigator] Determining initial route", {
          hasWalletConnected,
          biometricEnabled,
          biometricAuthenticatedThisSession,
          hasSeenOnboarding,
        });

        let route: "Onboarding" | "BiometricSetup" | "BiometricLogin" | "MainTabs" = "Onboarding";

        // Priority 1: Wallet connected but biometrics not set up -> require biometric setup
        if (hasWalletConnected && !biometricEnabled) {
          console.log("[RootNavigator] Initial route: BiometricSetup (wallet connected, no biometrics)");
          route = "BiometricSetup";
        }
        // Priority 2: Wallet connected, biometrics enabled, but not authenticated this session
        // -> require authentication (note: session auth is never persisted, so this is always the case on cold start)
        else if (
          hasWalletConnected &&
          biometricEnabled &&
          !biometricAuthenticatedThisSession
        ) {
          console.log("[RootNavigator] Initial route: BiometricLogin (needs auth)");
          route = "BiometricLogin";
        }
        // Priority 3: Wallet connected, biometrics enabled, and authenticated
        // -> go to MainTabs (shouldn't happen on cold start since session isn't persisted)
        else if (
          hasWalletConnected &&
          biometricEnabled &&
          biometricAuthenticatedThisSession
        ) {
          console.log("[RootNavigator] Initial route: MainTabs (already authenticated)");
          route = "MainTabs";
        }
        // Priority 4: Has seen onboarding but no wallet -> go to MainTabs
        else if (hasSeenOnboarding === "true") {
          console.log("[RootNavigator] Initial route: MainTabs (seen onboarding, no wallet)");
          route = "MainTabs";
        }
        // Priority 5: First time user -> show onboarding
        else {
          console.log("[RootNavigator] Initial route: Onboarding (first time)");
          route = "Onboarding";
        }

        setInitialRoute(route);
      } catch (error) {
        console.error("[RootNavigator] Error determining initial route:", error);
        setInitialRoute("Onboarding");
      } finally {
        setIsInitializing(false);
      }
    };

    determineInitialRoute();
    // Only run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Show loading screen while determining initial route
  if (isInitializing) {
    return (
      <View style={styles.loadingContainer}>
        {/* Empty loading screen - initializes quickly */}
      </View>
    );
  }

  const screenOptions = {
    headerShown: false,
    cardStyle: {
      flex: 1,
      backgroundColor: theme.colors.primaryLight
    },
    // Platform-specific animations (most popular approach)
    ...Platform.select({
      ios: {
        gestureEnabled: true,
        gestureDirection: 'horizontal',
        cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
      },
      android: {
        gestureEnabled: true,
        gestureDirection: 'horizontal',
        cardStyleInterpolator: CardStyleInterpolators.forFadeFromBottomAndroid,
      },
    }),
  };


  return (
    <View style={styles.rootContainer}>
      <BiometricNavigationGuard />
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{
          headerShown: false,
          cardStyle: {
            flex: 1,
            backgroundColor: theme.colors.primaryLight
          }
        }}
      >
        <Stack.Screen
          name="Onboarding"
          component={OnboardingNavigator}
          options={{
            cardStyle: { backgroundColor: theme.colors.primaryLight },
          }}
        />
        <Stack.Screen
          name="Registration"
          component={RegistrationScreen}
          options={{
            cardStyle: { backgroundColor: theme.colors.primaryLight },
          }}
        />
        <Stack.Screen
          name="NetworkSwitch"
          component={NetworkSwitchScreen}
          options={{
            cardStyle: { backgroundColor: theme.colors.primaryLight },
          }}
        />
        <Stack.Screen
          name="BiometricSetup"
          component={BiometricSetupScreen}
          options={{
            cardStyle: { backgroundColor: theme.colors.primaryLight },
          }}
        />
        <Stack.Screen
          name="BiometricLogin"
          component={BiometricLoginScreen}
          options={{
            cardStyle: { backgroundColor: theme.colors.primaryLight },
          }}
        />
        <Stack.Screen
          name="MainTabs"
          component={TabNavigator}
          options={{
            cardStyle: { backgroundColor: theme.colors.primaryLight },
          }}
        />
        <Stack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{
            presentation: "card",
            cardStyle: { backgroundColor: theme.colors.primaryLight },
          }}
        />
        <Stack.Screen
          name="LanguageSelector"
          component={LanguageSelectorScreen}
          options={{
            presentation: "modal",
            cardStyle: {backgroundColor: theme.colors.primaryLight },
          }}
        />
        <Stack.Screen
          name="Notifications"
          component={NotificationsScreen}
          options={{
            presentation: "modal",
            cardStyle: { backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="RecentEarning"
          component={RecentEarningScreen}
          options={{
            presentation: "card",
            cardStyle: { backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="DataWalletDetail"
          component={DataWalletDetailScreen}
          options={{
            presentation: "card",
            cardStyle: { backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="Profile"
          component={ProfileScreen}
          options={{
            cardStyle: { backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="ConnectDataSource"
          component={ConnectDataSourceScreen}
          options={{
            presentation: "card",
            cardStyle: {backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="ConnectionDetails"
          component={ConnectionDetailsScreen}
          options={{
            presentation: "card",
            cardStyle: {backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="DataSourceSuccess"
          component={DataSourceSuccessScreen}
          options={{
            presentation: "card",
            cardStyle: {backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="EditConnectedSources"
          component={EditConnectedSourcesScreen}
          options={{
            presentation: "modal",
            cardStyle: { backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="SourceActionSheet"
          component={SourceActionSheetScreen}
          options={{
            presentation: "transparentModal",
            cardStyle: { backgroundColor: "transparent" },
            cardOverlayEnabled: true,
          }}
        />
        <Stack.Screen
          name="DataSourceSelection"
          component={DataSourceSelectionScreen}
          options={{
            presentation: "card",
            cardStyle: { backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="BankSelection"
          component={BankSelectionScreen}
          options={{
            presentation: "card",
            cardStyle: { backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="NBGOAuth"
          component={NBGOAuthScreen}
          options={{
            presentation: "card",
            cardStyle: { backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="AccountSelection"
          component={AccountSelectionScreen}
          options={{
            presentation: "card",
            cardStyle: {backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="SetOfferPrice"
          component={SetOfferPriceScreen}
          options={{
            presentation: "card",
            cardStyle: {backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="TransactionResults"
          component={TransactionResultsScreen}
          options={{
            presentation: "card",
            cardStyle: {backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="DataBrowser"
          component={DataBrowserScreen}
          options={{
            presentation: "card",
            cardStyle: { backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="Health"
          component={HealthDataScreen}
          options={{
            presentation: "card",
            cardStyle: { backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="HealthData"
          component={HealthDataScreen}
          options={{
            presentation: "card",
            cardStyle: { backgroundColor: theme.colors.primaryLight },
          }}
        />
        <Stack.Screen
          name="HealthDataSources"
          component={HealthDataSourcesScreen}
          options={{
            presentation: "card",
            cardStyle: { backgroundColor: theme.colors.primaryLight },
          }}
        />
        <Stack.Screen
          name="ConnectHealth"
          component={ConnectHealthScreen}
          options={{
            presentation: "card",
            cardStyle: {backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="SetHealthPrice"
          component={SetHealthPriceScreen}
          options={{
            presentation: "card",
            cardStyle: { backgroundColor: theme.colors.primaryLight},
          }}
        />
        <Stack.Screen
          name="Channel"
          component={ChannelScreen}
          options={{
            presentation: "card",
            cardStyle: { backgroundColor: theme.colors.primaryLight},
          }}
        />
      </Stack.Navigator>
      <DisconnectedOverlay />
    </View>
  );
};

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#F8F7FE",
  },
});

export default RootNavigator;
