import React from 'react';
import {Platform} from 'react-native';
import { createStackNavigator, CardStyleInterpolators } from '@react-navigation/stack';
import OnboardingScreen1 from '../screens/OnboardingScreen1';
import OnboardingScreen2 from '../screens/OnboardingScreen2';
import OnboardingScreen3 from '../screens/OnboardingScreen3';
import OnboardingScreen4 from '../screens/OnboardingScreen4';
import BiometricSetupScreen from '../../auth/screens/BiometricSetupScreen';
import BiometricLoginScreen from '../../auth/screens/BiometricLoginScreen';
import { LanguageSelectorScreen } from '../../profile';
import { useTheme } from "../../../theme/useTheme.ts";

export type OnboardingStackParamList = {
  OnboardingScreen1: undefined;
  OnboardingScreen2: undefined;
  OnboardingScreen3: undefined;
  OnboardingScreen4: undefined;
  BiometricSetup: undefined;
  BiometricLogin: undefined;
  LanguageSelector: undefined;
};

const Stack = createStackNavigator<OnboardingStackParamList>();

const OnboardingNavigator = () => {

  const { theme } = useTheme();



  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        cardStyle: {
          flex: 1,
          backgroundColor: theme.colors.primaryLight
        },
      }}
    >
      <Stack.Screen name="OnboardingScreen1" component={OnboardingScreen1} />
      <Stack.Screen name="OnboardingScreen2" component={OnboardingScreen2} />
      <Stack.Screen name="OnboardingScreen3" component={OnboardingScreen3} />
      <Stack.Screen name="OnboardingScreen4" component={OnboardingScreen4} />
      <Stack.Screen name="BiometricSetup" component={BiometricSetupScreen} />
      <Stack.Screen name="BiometricLogin" component={BiometricLoginScreen} />
      <Stack.Screen
        name="LanguageSelector"
        component={LanguageSelectorScreen}
        options={{
          presentation: 'modal',
          cardStyle: {
            flex: 1,
            backgroundColor: '#F8F7FE'
          },
        }}
      />
    </Stack.Navigator>
  );
};

export default OnboardingNavigator;
