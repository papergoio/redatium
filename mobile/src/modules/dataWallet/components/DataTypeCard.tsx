import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';
import { useTranslation } from '../../../localization/useTranslation';
import { Icon } from '../../../shared/components/ui/Icon';

export type DataType = 'banking' | 'location' | 'browsing' | 'health';

interface DataTypeCardProps {
  type: DataType;
  requestCount: number;
  earnings?: number;
  onPress?: () => void;
  style?: ViewStyle;
}

const dataTypeConfig = {
  banking: {
    icon: 'banking',
    color: '#5B3FE4',
    lightColor: '#F0EDFF',
  },
  location: {
    icon: 'location',
    color: '#4BE4C8',
    lightColor: '#E4FFF9',
  },
  browsing: {
    icon: 'browsing',
    color: '#FFB84D',
    lightColor: '#FFF4E4',
  },
  health: {
    icon: 'health',
    color: '#FF5757',
    lightColor: '#FFE4E4',
  },
};

export const DataTypeCard: React.FC<DataTypeCardProps> = ({
  type,
  requestCount,
  earnings,
  onPress,
  style,
}) => {
  const { theme } = useTheme();
  const { t, formatCurrency } = useTranslation();

  const config = dataTypeConfig[type];
  const title = t(`home.${type}Data`);

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        },
        style,
      ]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {/* Icon Container */}
      <View
        style={[
          styles.iconContainer,
          { backgroundColor: config.lightColor },
        ]}
      >
        <Icon
          name={config.icon as any}
          size={24}
          color={config.color}
        />
      </View>

      {/* Content */}
      <View style={styles.content}>
        <Text
          style={[
            styles.title,
            { color: theme.colors.text },
          ]}
          numberOfLines={1}
        >
          {title}
        </Text>
        <Text
          style={[
            styles.requests,
            { color: theme.colors.textSecondary },
          ]}
        >
          {requestCount} {t(requestCount === 1 ? 'home.requests_one' : 'home.requests_other', { count: requestCount })}
        </Text>
      </View>

      {/* Earnings Badge */}
      {earnings !== undefined && earnings > 0 && (
        <View
          style={[
            styles.earningsBadge,
            { backgroundColor: theme.colors.secondaryLight },
          ]}
        >
          <Text
            style={[
              styles.earningsText,
              { color: theme.colors.success },
            ]}
          >
            +{formatCurrency(earnings)}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginBottom: 4,
  },
  requests: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
  },
  earningsBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginLeft: 8,
  },
  earningsText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
});
