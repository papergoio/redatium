import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';
import { useTranslation } from '../../../localization/useTranslation';
import { Icon } from './Icon';

interface DataTypeSectionProps {
  title: string;
  offerPrice?: number;
  currency?: string;
  onOptionsPress?: () => void;
  style?: ViewStyle;
}

export const DataTypeSection: React.FC<DataTypeSectionProps> = ({
  title,
  offerPrice,
  currency = '¢',
  onOptionsPress,
  style,
}) => {
  const { theme } = useTheme();
  const { t, formatNumber } = useTranslation();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surfaceVariant,
        },
        style,
      ]}
    >
      <View style={styles.content}>
        <Text
          style={[
            styles.title,
            { color: theme.colors.primary },
          ]}
        >
          {title}
        </Text>

        {offerPrice !== undefined && (
          <View style={styles.priceContainer}>
            <Text
              style={[
                styles.priceLabel,
                { color: theme.colors.textSecondary },
              ]}
            >
              {t('dataTypes.offerPrice')}:
            </Text>
            <Text
              style={[
                styles.priceAmount,
                { color: theme.colors.primary },
              ]}
            >
              {formatNumber(offerPrice)}{currency}
            </Text>
          </View>
        )}
      </View>

      {onOptionsPress && (
        <TouchableOpacity
          onPress={onOptionsPress}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.optionsButton}
        >
          <Icon name="more-vertical" size={20} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 16,
    marginBottom: 16,
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginBottom: 8,
  },
  priceContainer: {
    flexDirection: 'column',
  },
  priceLabel: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    marginBottom: 4,
  },
  priceAmount: {
    fontSize: 24,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  optionsButton: {
    padding: 8,
  },
});
