import React, { useMemo } from 'react';
import {
  View,
  Pressable,
  StyleSheet,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { CustomText } from './CustomText';
import { useTheme } from '../../../theme/useTheme';
import { Spacing } from '../../styles/Constants';

export interface Tab {
  key: string;
  label: string;
  count?: number;
}

interface TabSelectorProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (tabKey: string) => void;
  style?: ViewStyle;
  containerStyle?: ViewStyle;
  showCounts?: boolean;
}

export const TabSelector: React.FC<TabSelectorProps> = ({
  tabs,
  activeTab,
  onTabChange,
  style,
  containerStyle,
  showCounts = false,
}) => {
  const { theme } = useTheme();
  const styles = useMemo(() => getStyles(theme), [theme]);

  return (
    <View style={[styles.container, containerStyle]}>
      <View style={[styles.tabBar, style]}>
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={[styles.tab, isActive && styles.activeTab]}
              onPress={() => onTabChange(tab.key)}
            >
              <CustomText
                textStyle="button"
                color={isActive ? theme.colors.white : theme.colors.textTertiary}
                style={[styles.tabText, isActive && styles.activeTabText]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {tab.label}
                {showCounts && tab.count !== undefined && ` (${tab.count})`}
              </CustomText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const getStyles = (theme: any) => StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.SCREEN_PADDING,
    marginBottom: Spacing.SPACING_16,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: 40,
    padding: Spacing.SPACING_8,
    minHeight: 60,
  },
  tab: {
    flex: 1,
    paddingVertical: Spacing.SPACING_12,
    paddingHorizontal: Spacing.SPACING_12,
    marginHorizontal: Spacing.SPACING_4,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.white,
    minHeight: 44,
  },
  activeTab: {
    backgroundColor: theme.colors.primary,
    shadowColor: theme.colors.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  tabText: {
    fontSize: 14,
    lineHeight: 18,
    textAlign: 'center',
  },
  activeTabText: {
    fontWeight: '700',
  },
});

export default TabSelector;
