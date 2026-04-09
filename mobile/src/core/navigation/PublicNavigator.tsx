import React, { useState, useEffect } from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import OnboardingNavigator from '../../modules/onboarding/navigation/OnboardingNavigator';
import BiometricLoginScreen from '../../modules/auth/screens/BiometricLoginScreen';
import { useAppSelector } from '../store/hooks';

export type PublicStackParamList = {
  Onboarding: undefined;
  BiometricLogin: undefined;
};

const Stack = createStackNavigator<PublicStackParamList>();

const PublicNavigator = () => {
  const [isLoading, setIsLoading] = useState(true);
  const [initialRoute, setInitialRoute] = useState<'Onboarding' | 'BiometricLogin'>('Onboarding');

  // Check if wallet is connected from Redux persist
  const hasWalletConnected = useAppSelector(state => !!state.wallet.persist.account);

  useEffect(() => {
    checkInitialRoute();
  }, []);

  const checkInitialRoute = async () => {
    try {
      const biometricEnabled = await AsyncStorage.getItem('biometricEnabled');

      console.log('=== PUBLIC NAVIGATOR CHECK ===');
      console.log('hasWalletConnected:', hasWalletConnected);
      console.log('biometricEnabled:', biometricEnabled);

      // If biometric is enabled and wallet is connected, show BiometricLogin
      if (hasWalletConnected && biometricEnabled === 'true') {
        console.log('✅ PublicNavigator initial route: BiometricLogin');
        setInitialRoute('BiometricLogin');
      } else {
        console.log('✅ PublicNavigator initial route: Onboarding');
        setInitialRoute('Onboarding');
      }
      console.log('==============================');
    } catch (error) {
      console.error('Error checking initial route:', error);
      setInitialRoute('Onboarding');
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#5B3FE4" />
      </View>
    );
  }

  return (
    <Stack.Navigator
      initialRouteName={initialRoute}
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: '#F8F7FE' },
      }}
    >
      <Stack.Screen
        name="Onboarding"
        component={OnboardingNavigator}
        options={{
          cardStyle: { backgroundColor: '#F8F7FE' },
        }}
      />
      <Stack.Screen
        name="BiometricLogin"
        component={BiometricLoginScreen}
        options={{
          cardStyle: { backgroundColor: '#F8F7FE' },
        }}
      />
    </Stack.Navigator>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8F7FE',
  },
});

export default PublicNavigator;
