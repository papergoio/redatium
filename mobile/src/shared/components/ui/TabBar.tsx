import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
  Dimensions,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';

const { width: screenWidth } = Dimensions.get('window');

interface Tab {
  key: string;
  label: string;
  badge?: number;
}

interface TabBarProps {
  tabs: Tab[];
  activeTab: string;
  onTabChange: (tabKey: string) => void;
  style?: ViewStyle;
  scrollable?: boolean;
}

export const TabBar: React.FC<TabBarProps> = ({
  tabs,
  activeTab,
  onTabChange,
  style,
  scrollable = false,
}) => {
  const { theme } = useTheme();
  const scrollViewRef = useRef<ScrollView>(null);
  const tabWidths = useRef<{ [key: string]: number }>({});
  const indicatorPosition = useRef(new Animated.Value(0)).current;
  const indicatorWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Animate indicator to active tab position
    const activeIndex = tabs.findIndex(tab => tab.key === activeTab);
    if (activeIndex !== -1 && tabWidths.current[activeTab]) {
      let xPosition = 0;
      for (let i = 0; i < activeIndex; i++) {
        xPosition += tabWidths.current[tabs[i].key] || 0;
      }

      Animated.parallel([
        Animated.spring(indicatorPosition, {
          toValue: xPosition,
          useNativeDriver: true,
          tension: 50,
          friction: 8,
        }),
        Animated.spring(indicatorWidth, {
          toValue: tabWidths.current[activeTab],
          useNativeDriver: false,
          tension: 50,
          friction: 8,
        }),
      ]).start();
    }
  }, [activeTab, tabs]);

  const handleTabPress = (tabKey: string) => {
    onTabChange(tabKey);
  };

  const handleTabLayout = (tabKey: string, width: number) => {
    tabWidths.current[tabKey] = width;
  };

  const renderTab = (tab: Tab) => {
    const isActive = tab.key === activeTab;

    return (
      <TouchableOpacity
        key={tab.key}
        style={[
          styles.tab,
          isActive && styles.activeTab,
        ]}
        onPress={() => handleTabPress(tab.key)}
        activeOpacity={0.7}
        onLayout={(e) => handleTabLayout(tab.key, e.nativeEvent.layout.width)}
      >
        <Text
          style={[
            styles.tabLabel,
            {
              color: isActive ? theme.colors.primary : theme.colors.textSecondary,
              fontWeight: isActive ? '600' : '400',
            },
          ]}
        >
          {tab.label}
        </Text>
        {tab.badge !== undefined && tab.badge > 0 && (
          <View
            style={[
              styles.badge,
              { backgroundColor: theme.colors.error },
            ]}
          >
            <Text style={styles.badgeText}>{tab.badge}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const content = (
    <View style={[styles.container, { backgroundColor: theme.colors.surface }, style]}>
      <View style={styles.tabsContainer}>
        {tabs.map(renderTab)}
        <Animated.View
          style={[
            styles.indicator,
            {
              backgroundColor: theme.colors.primary,
              transform: [{ translateX: indicatorPosition }],
              width: indicatorWidth,
            },
          ]}
        />
      </View>
    </View>
  );

  if (scrollable) {
    return (
      <ScrollView
        ref={scrollViewRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={style}
      >
        {content}
      </ScrollView>
    );
  }

  return content;
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  tabsContainer: {
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: 'rgba(139, 127, 228, 0.1)',
    borderRadius: 24,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    borderRadius: 20,
    zIndex: 1,
  },
  activeTab: {
    backgroundColor: '#FFFFFF',
  },
  tabLabel: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
  },
  badge: {
    marginLeft: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 20,
    alignItems: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  indicator: {
    position: 'absolute',
    bottom: 4,
    height: 40,
    borderRadius: 20,
    zIndex: 0,
  },
});
