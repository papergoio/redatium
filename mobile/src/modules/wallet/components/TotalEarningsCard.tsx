import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';
import { useTranslation } from '../../../localization/useTranslation';
import { PixelPattern } from '../../../shared/components/ui/PixelPattern';
import { CurrencyAmount } from '../../../shared/components/ui/CurrencyAmount';

const { width: screenWidth } = Dimensions.get('window');

interface TotalEarningsCardProps {
  amount: number;
  label?: string;
  style?: ViewStyle;
}

export const TotalEarningsCard: React.FC<TotalEarningsCardProps> = ({
  amount,
  label,
  style,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();

  return (
    <View style={[styles.container, style]}>
      {label && (
        <Text style={[styles.label, { color: theme.colors.textSecondary }]}>
          {label}
        </Text>
      )}
      <View style={[styles.card, { backgroundColor: theme.colors.primary }]}>
        <CurrencyAmount
          amount={amount}
          size="xlarge"
          color={theme.colors.textInverse}
          style={styles.amount}
        />
        <View style={styles.patternContainer}>
          <PixelPattern
            width={screenWidth - 80}
            height={80}
            pixelSize={10}
            color="#FFFFFF"
            opacity={0.15}
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    marginBottom: 8,
  },
  card: {
    borderRadius: 20,
    padding: 24,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  amount: {
    zIndex: 1,
  },
  patternContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
  },
});
