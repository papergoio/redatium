import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../ui/Icon';
import { CustomText } from '../ui/CustomText';
import { BlurView } from '@react-native-community/blur';

const TAB_CONFIG = {
  Home: { icon: 'home', label: 'Home' },
  Wallet: { icon: 'wallet', label: 'Wallet' },
  Channel: { icon: 'finance', label: 'Channel' },
  Requests: { icon: 'db2DataSharingGroup', label: 'Requests' },
};

const LiquidTabBar: React.FC<BottomTabBarProps> = ({
  state,
  descriptors,
  navigation,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      <View style={styles.blurWrapper}>
        <BlurView
          style={StyleSheet.absoluteFillObject}
          blurType="light"
          blurAmount={8}
          reducedTransparencyFallbackColor="transparent"
        />
        <View style={styles.innerContainer}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const isFocused = state.index === index;
            const config = TAB_CONFIG[route.name as keyof typeof TAB_CONFIG];

            const onPress = () => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });

              if (!isFocused && !event.defaultPrevented) {
                navigation.navigate(route.name);
              }
            };

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                style={styles.tabWrapper}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel}
                testID={options.tabBarTestID}
              >
                <View style={[
                  styles.tabButton,
                  isFocused && styles.activeTabButton
                ]}>
                  <Icon
                    name={config.icon as any}
                    size={16}
                    color={isFocused ? '#FFFFFF' : '#3B23A6'}
                  />
                  <CustomText style={[
                    styles.label,
                    isFocused && styles.activeLabel
                  ]}>
                    {config.label}
                  </CustomText>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 10,
    paddingTop: 10,
  },
  blurWrapper: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: 'rgba(59, 35, 166, 0.1)',
  },
  innerContainer: {
    flexDirection: 'row',
    paddingVertical: 7,
    paddingHorizontal: 8,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabWrapper: {
    marginHorizontal: 4,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 42,
    minWidth: 78,
    borderRadius: 16,
    paddingHorizontal: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  activeTabButton: {
    backgroundColor: '#3B23A6',
    shadowColor: '#3B23A6',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  label: {
    marginLeft: 6,
    fontSize: 14,
    fontWeight: '500',
    color: '#3B23A6',
  },
  activeLabel: {
    color: '#FFFFFF',
  },
});

export default LiquidTabBar;
