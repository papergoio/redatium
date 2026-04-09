import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import TabNavigator from './TabNavigator';
import SettingsScreen from '../../modules/profile/screens/SettingsScreen';
import LanguageSelectorScreen from '../../modules/profile/screens/LanguageSelectorScreen';
import ProfileScreen from '../../modules/profile/screens/ProfileScreen';
import NotificationsScreen from '../../modules/notifications/screens/NotificationsScreen';
import RecentEarningScreen from '../../modules/wallet/screens/RecentEarningScreen';
import DataWalletDetailScreen from '../../modules/dataWallet/screens/DataWalletDetailScreen';
import ConnectDataSourceScreen from '../../modules/dataWallet/screens/ConnectDataSourceScreen';
import ConnectionDetailsScreen from '../../modules/dataWallet/screens/ConnectionDetailsScreen';
import DataSourceSuccessScreen from '../../modules/dataWallet/screens/DataSourceSuccessScreen';
import EditConnectedSourcesScreen from '../../modules/dataWallet/screens/EditConnectedSourcesScreen';
import SourceActionSheetScreen from '../../modules/dataWallet/screens/SourceActionSheetScreen';

export type AuthenticatedStackParamList = {
  MainTabs: undefined;
  Settings: undefined;
  LanguageSelector: undefined;
  Notifications: undefined;
  RecentEarning: { dataType?: string };
  DataWalletDetail: { type: 'banking' | 'location' | 'browsing' | 'health' };
  ConnectDataSource: { dataType: 'banking' | 'location' | 'browsing' | 'health' };
  ConnectionDetails: { sourceId: string; dataType: 'banking' | 'location' | 'browsing' | 'health' };
  DataSourceSuccess: { sourceId: string };
  EditConnectedSources: { categoryId: string; dataType: 'banking' | 'location' | 'browsing' | 'health' };
  SourceActionSheet: {
    sourceId: string;
    sourceName: string;
    lastSync?: string;
    type: 'dataFrom' | 'sharedWith';
    categoryId: string;
    dataType: 'banking' | 'location' | 'browsing' | 'health';
  };
  Profile: undefined;
};

const Stack = createStackNavigator<AuthenticatedStackParamList>();

const AuthenticatedNavigator = () => {
  console.log('=== AUTHENTICATED NAVIGATOR ===');
  console.log('Rendering MainTabs directly');
  console.log('================================');

  return (
    <Stack.Navigator
      initialRouteName="MainTabs"
      screenOptions={{
        headerShown: false,
        cardStyle: { backgroundColor: '#F8F7FE' },
      }}
    >
      <Stack.Screen
          name="MainTabs"
          component={TabNavigator}
          options={{
            cardStyle: { backgroundColor: '#F8F7FE' },
          }}
        />
        <Stack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{
            presentation: 'card',
            cardStyle: { backgroundColor: '#F8F7FE' },
          }}
        />
        <Stack.Screen
          name="LanguageSelector"
          component={LanguageSelectorScreen}
          options={{
            presentation: 'modal',
            cardStyle: { backgroundColor: '#F8F7FE' },
          }}
        />
        <Stack.Screen
          name="Notifications"
          component={NotificationsScreen}
          options={{
            presentation: 'modal',
            cardStyle: { backgroundColor: '#F8F7FE' },
          }}
        />
        <Stack.Screen
          name="RecentEarning"
          component={RecentEarningScreen}
          options={{
            presentation: 'card',
            cardStyle: { backgroundColor: '#F8F7FE' },
          }}
        />
        <Stack.Screen
          name="DataWalletDetail"
          component={DataWalletDetailScreen}
          options={{
            presentation: 'card',
            cardStyle: { backgroundColor: '#F8F7FE' },
          }}
        />
        <Stack.Screen
          name="Profile"
          component={ProfileScreen}
          options={{
            cardStyle: { backgroundColor: '#F8F7FE' },
          }}
        />
        <Stack.Screen
          name="ConnectDataSource"
          component={ConnectDataSourceScreen}
          options={{
            presentation: 'card',
            cardStyle: { backgroundColor: '#F8F7FE' },
          }}
        />
        <Stack.Screen
          name="ConnectionDetails"
          component={ConnectionDetailsScreen}
          options={{
            presentation: 'card',
            cardStyle: { backgroundColor: '#F8F7FE' },
          }}
        />
        <Stack.Screen
          name="DataSourceSuccess"
          component={DataSourceSuccessScreen}
          options={{
            presentation: 'card',
            cardStyle: { backgroundColor: '#F8F7FE' },
          }}
        />
        <Stack.Screen
          name="EditConnectedSources"
          component={EditConnectedSourcesScreen}
          options={{
            presentation: 'modal',
            cardStyle: { backgroundColor: '#F8F7FE' },
          }}
        />
        <Stack.Screen
          name="SourceActionSheet"
          component={SourceActionSheetScreen}
          options={{
            presentation: 'transparentModal',
            cardStyle: { backgroundColor: 'transparent' },
            cardOverlayEnabled: true,
          }}
        />
    </Stack.Navigator>
  );
};

export default AuthenticatedNavigator;
