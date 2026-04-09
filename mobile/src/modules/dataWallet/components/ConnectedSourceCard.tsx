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
import { CompanyLogo } from '../../../shared/components/ui/CompanyLogo';
import { Icon } from '../../../shared/components/ui/Icon';

interface ConnectedSourceCardProps {
  sourceId: string;
  sourceName: string;
  sourceType?: 'bank' | 'service' | 'app';
  isConnected?: boolean;
  subtitle?: string;
  onPress?: () => void;
  showCheckmark?: boolean;
  style?: ViewStyle;
}

export const ConnectedSourceCard: React.FC<ConnectedSourceCardProps> = ({
  sourceId,
  sourceName,
  sourceType = 'service',
  isConnected = false,
  subtitle,
  onPress,
  showCheckmark = false,
  style,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();

  const getSourceIcon = () => {
    switch (sourceType) {
      case 'bank':
        return 'bank';
      case 'app':
        return 'app';
      default:
        return 'service';
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: isConnected
            ? theme.colors.secondaryLight
            : theme.colors.surfaceVariant,
          borderColor: isConnected
            ? theme.colors.secondary
            : theme.colors.border,
        },
        style,
      ]}
      onPress={onPress}
      activeOpacity={0.7}
      disabled={!onPress}
    >
      <View style={styles.content}>
        {/* Logo */}
        <View style={styles.logoContainer}>
          <CompanyLogo
            companyId={sourceId}
            size={48}
            fallbackColor={theme.colors.primary}
          />
          {showCheckmark && isConnected && (
            <View
              style={[
                styles.checkmark,
                { backgroundColor: theme.colors.success },
              ]}
            >
              <Icon name="check" size={12} color="#FFFFFF" />
            </View>
          )}
        </View>

        {/* Info */}
        <View style={styles.info}>
          <Text
            style={[
              styles.title,
              {
                color: isConnected
                  ? theme.colors.text
                  : theme.colors.textSecondary,
              },
            ]}
            numberOfLines={1}
          >
            {sourceName}
          </Text>
          {subtitle && (
            <Text
              style={[
                styles.subtitle,
                { color: theme.colors.textTertiary },
              ]}
              numberOfLines={1}
            >
              {subtitle}
            </Text>
          )}
        </View>

        {/* Status */}
        <View style={styles.statusContainer}>
          {isConnected ? (
            <Text
              style={[
                styles.statusText,
                { color: theme.colors.success },
              ]}
            >
              {t('dataSource.connected')}
            </Text>
          ) : (
            <Icon
              name="chevron-right"
              size={20}
              color={theme.colors.textTertiary}
            />
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
    overflow: 'hidden',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  logoContainer: {
    position: 'relative',
    marginRight: 12,
  },
  checkmark: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  info: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
  },
  statusContainer: {
    marginLeft: 8,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'Inter-Medium',
  },
});
