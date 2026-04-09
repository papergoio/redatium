import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet } from 'react-native';
import HomeScreen from '../../modules/home/screens/HomeScreen';
import DataWalletScreen from '../../modules/dataWallet/screens/DataWalletScreen';
import ChannelScreen from '../../modules/wallet/screens/ChannelScreen';
import RequestsScreen from '../../modules/requests/screens/RequestsScreen';
import LiquidTabBar from '../../shared/components/navigation/LiquidTabBar';

export type TabParamList = {
  Home: undefined;
  Wallet: undefined;
  Channel: undefined;
  Requests: undefined;
};

const Tab = createBottomTabNavigator<TabParamList>();

const TabNavigator = () => {
  return (
    <View style={styles.container}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          cardStyle: { backgroundColor: '#F8F7FE' },
        }}
        tabBar={(props) => <LiquidTabBar {...props} />}
      >
        <Tab.Screen
          name="Home"
          component={HomeScreen}
          options={{
            tabBarLabel: 'Home',
          }}
        />
        <Tab.Screen
          name="Wallet"
          component={DataWalletScreen}
          options={{
            tabBarLabel: 'Wallet',
          }}
        />
        <Tab.Screen
          name="Channel"
          component={ChannelScreen}
          options={{
            tabBarLabel: 'Channel',
          }}
        />
        <Tab.Screen
          name="Requests"
          component={RequestsScreen}
          options={{
            tabBarLabel: 'Requests',
          }}
        />
      </Tab.Navigator>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F7FE',
  },
});

export default TabNavigator;
