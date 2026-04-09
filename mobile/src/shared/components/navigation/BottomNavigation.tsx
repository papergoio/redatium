import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../theme/useTheme';
import { useTranslation } from '../../../localization/useTranslation';
import { Icon } from '../ui/Icon';

export type TabRoute = 'home' | 'wallet' | 'requests';

interface BottomNavigationProps {
  activeRoute: TabRoute;
  onNavigate: (route: TabRoute) => void;
  style?: ViewStyle;
  notificationCount?: {
    home?: number;
    wallet?: number;
    requests?: number;
  };
}

export const BottomNavigation: React.FC<BottomNavigationProps> = ({
  activeRoute,
  onNavigate,
  style,
  notificationCount,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const tabs: { key: TabRoute; icon: string; label: string }[] = [
    { key: 'home', icon: 'home', label: t('navigation.home') },
    { key: 'wallet', icon: 'wallet', label: t('navigation.wallet') },
    { key: 'requests', icon: 'requests', label: t('navigation.requests') },
  ];

  const renderTab = (tab: typeof tabs[0]) => {
    const isActive = activeRoute === tab.key;
    const count = notificationCount?.[tab.key];

    return (
      <TouchableOpacity
        key={tab.key}
        style={[
          styles.tab,
          isActive && styles.activeTab,
          isActive && { backgroundColor: theme.colors.primary },
        ]}
        onPress={() => onNavigate(tab.key)}
        activeOpacity={0.7}
      >
        <View style={styles.iconContainer}>
          <Icon
            name={tab.icon as any}
            size={24}
            color={isActive ? theme.colors.textInverse : theme.colors.textSecondary}
          />
          {count !== undefined && count > 0 && (
            <View
              style={[
                styles.badge,
                { backgroundColor: theme.colors.error },
              ]}
            >
              <Text style={styles.badgeText}>
                {count > 99 ? '99+' : count.toString()}
              </Text>
            </View>
          )}
        </View>
        <Text
          style={[
            styles.label,
            {
              color: isActive ? theme.colors.textInverse : theme.colors.textSecondary,
              fontWeight: isActive ? '600' : '400',
            },
          ]}
        >
          {tab.label}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
          paddingBottom: insets.bottom || 16,
        },
        style,
      ]}
    >
      <View style={styles.tabsContainer}>
        {tabs.map(renderTab)}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: -2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  tabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 20,
    marginHorizontal: 4,
  },
  activeTab: {
    paddingHorizontal: 16,
  },
  iconContainer: {
    position: 'relative',
    marginBottom: 4,
  },
  label: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
});
