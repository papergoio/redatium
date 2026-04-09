import React from 'react';
import { Text, StyleSheet, TextStyle } from 'react-native';
import { colors, typography } from '../../../theme/palette';

interface CurrencyAmountProps {
  amount: number;
  size?: 'small' | 'medium' | 'large' | 'xlarge';
  color?: string;
  showPlus?: boolean;
  style?: TextStyle;
}

export const CurrencyAmount: React.FC<CurrencyAmountProps> = ({
  amount,
  size = 'medium',
  color,
  showPlus = false,
  style,
}) => {
  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return {
          fontSize: 14,
          fontWeight: '600' as const,
          lineHeight: 20,
        };
      case 'medium':
        return {
          fontSize: 18,
          fontWeight: '700' as const,
          lineHeight: 24,
        };
      case 'large':
        return {
          fontSize: 40,
          fontWeight: '700' as const,
          lineHeight: 54,
        };
      case 'xlarge':
        return {
          fontSize: 56,
          fontWeight: '700' as const,
          lineHeight: 64,
        };
      default:
        return {
          fontSize: 18,
          fontWeight: '700' as const,
          lineHeight: 24,
        };
    }
  };

  const sizeStyles = getSizeStyles();
  const prefix = showPlus && amount > 0 ? '+' : '';

  return (
    <Text
      style={[
        styles.amount,
        sizeStyles,
        {
          color: color || colors.indigoBlue,
        },
        style,
      ]}
    >
      {prefix}{amount}
      <Text style={styles.currencySymbol}>¢</Text>
    </Text>
  );
};

const styles = StyleSheet.create({
  amount: {
    fontFamily: 'Satoshi',
    letterSpacing: -0.5,
  },
  currencySymbol: {
    fontFamily: 'System',
  },
});
