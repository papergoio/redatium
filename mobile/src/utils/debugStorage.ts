import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Debug utility to view and manage AsyncStorage values
 * Use this in React Native Debugger console or add a debug screen
 */
export const debugStorage = {
  /**
   * View all relevant storage values
   */
  async viewAll() {
    const keys = [
      'hasSeenOnboarding',
      'biometricSetupCompleted',
      'biometricEnabled',
    ];

    console.log('=== ASYNCSTORAGE DEBUG ===');
    for (const key of keys) {
      const value = await AsyncStorage.getItem(key);
      console.log(`${key}: ${value}`);
    }
    console.log('=========================');
  },

  /**
   * Clear all onboarding and biometric data
   */
  async clearAll() {
    await AsyncStorage.multiRemove([
      'hasSeenOnboarding',
      'biometricSetupCompleted',
      'biometricEnabled',
    ]);
    console.log('✅ All onboarding and biometric data cleared');
  },

  /**
   * Simulate completing onboarding with biometric enabled
   */
  async simulateBiometricEnabled() {
    await AsyncStorage.setItem('hasSeenOnboarding', 'true');
    await AsyncStorage.setItem('biometricSetupCompleted', 'true');
    await AsyncStorage.setItem('biometricEnabled', 'true');
    console.log('✅ Simulated: Onboarding complete + Biometric enabled');
  },

  /**
   * Simulate completing onboarding with biometric disabled
   */
  async simulateBiometricDisabled() {
    await AsyncStorage.setItem('hasSeenOnboarding', 'true');
    await AsyncStorage.setItem('biometricSetupCompleted', 'true');
    await AsyncStorage.setItem('biometricEnabled', 'false');
    console.log('✅ Simulated: Onboarding complete + Biometric disabled');
  },

  /**
   * Check if biometric should trigger on cold start
   */
  async checkBiometricFlow() {
    const hasSeenOnboarding = await AsyncStorage.getItem('hasSeenOnboarding');
    const biometricSetupCompleted = await AsyncStorage.getItem('biometricSetupCompleted');
    const biometricEnabled = await AsyncStorage.getItem('biometricEnabled');

    console.log('=== BIOMETRIC FLOW CHECK ===');
    console.log('Has seen onboarding:', hasSeenOnboarding);
    console.log('Biometric setup completed:', biometricSetupCompleted);
    console.log('Biometric enabled:', biometricEnabled);

    if (biometricEnabled === 'true') {
      console.log('✅ Should show BiometricLoginScreen on cold start');
    } else {
      console.log('❌ Will NOT show BiometricLoginScreen on cold start');
    }
    console.log('===========================');
  },

  /**
   * Check Redux persist storage for wallet data
   */
  async checkWalletPersist() {
    try {
      const persistKey = 'persist:redatium';
      const persistedState = await AsyncStorage.getItem(persistKey);

      console.log('=== REDUX PERSIST WALLET CHECK ===');
      if (persistedState) {
        const parsed = JSON.parse(persistedState);
        console.log('Full persist state:', parsed);

        if (parsed.wallet) {
          const walletState = JSON.parse(parsed.wallet);
          console.log('Wallet state:', walletState);
          console.log('Persisted account:', walletState?.persist?.account);
          console.log('Persisted balance:', walletState?.persist?.balance);
        } else {
          console.log('❌ No wallet state in persist');
        }
      } else {
        console.log('❌ No persisted state found');
      }
      console.log('===================================');
    } catch (error) {
      console.error('Error checking wallet persist:', error);
    }
  },

  /**
   * Manually set a test account in Redux persist (for debugging)
   */
  async setTestAccount(account: string = '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb1') {
    try {
      const persistKey = 'persist:redatium';
      const persistedState = await AsyncStorage.getItem(persistKey);

      if (persistedState) {
        const parsed = JSON.parse(persistedState);

        if (parsed.wallet) {
          const walletState = JSON.parse(parsed.wallet);
          walletState.persist = walletState.persist || {};
          walletState.persist.account = account;
          walletState.chainId = '0x1'; // Ethereum mainnet
          walletState.isConnected = true;

          parsed.wallet = JSON.stringify(walletState);
          await AsyncStorage.setItem(persistKey, JSON.stringify(parsed));

          console.log('✅ Test account set to:', account);
          console.log('🔄 Restart app to see changes');
        }
      }
    } catch (error) {
      console.error('Error setting test account:', error);
    }
  },
};

// Make it globally available for debugging in console
if (__DEV__) {
  (global as any).debugStorage = debugStorage;
}
