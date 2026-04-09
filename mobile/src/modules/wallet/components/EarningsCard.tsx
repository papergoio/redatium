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
import { PixelPattern } from '../../../shared/components/ui/PixelPattern';

interface EarningsCardProps {
  title: string;
  amount: number;
  dataType?: string;
  company?: string;
  date?: string;
  onPress?: () => void;
  style?: ViewStyle;
}

export const EarningsCard: React.FC<EarningsCardProps> = ({
  title,
  amount,
  dataType,
  company,
  date,
  onPress,
  style,
}) => {
  const { theme } = useTheme();
  const { t, formatCurrency } = useTranslation();

  return (
    <TouchableOpacity
      style={[styles.container, style]}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress}
    >
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.colors.text }]}>
            {title}
          </Text>
          <Text style={[styles.amount, { color: theme.colors.success }]}>
            +{formatCurrency(amount)}
          </Text>
        </View>

        {dataType && (
          <Text style={[styles.dataType, { color: theme.colors.textSecondary }]}>
            {dataType}
          </Text>
        )}

        {company && (
          <Text style={[styles.company, { color: theme.colors.textTertiary }]}>
            {t('wallet.sellTo', { company })}
          </Text>
        )}

        {date && (
          <Text style={[styles.date, { color: theme.colors.textTertiary }]}>
            {date}
          </Text>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
  },
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    flex: 1,
  },
  amount: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Inter-Bold',
  },
  dataType: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    marginBottom: 4,
  },
  company: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    marginBottom: 2,
  },
  date: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
  },
});
