import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ViewStyle,
} from 'react-native';
import { colors, typography } from '../../../theme/palette';
import { CurrencyAmount } from '../../../shared/components/ui/CurrencyAmount';

interface EarningListItemProps {
  title: string;
  subtitle: string;
  amount: number;
  onPress?: () => void;
  style?: ViewStyle;
  showDivider?: boolean;
}

export const EarningListItem: React.FC<EarningListItemProps> = ({
  title,
  subtitle,
  amount,
  onPress,
  style,
  showDivider = true,
}) => {
  return (
    <>
      <Pressable
        style={[styles.container, style]}
        onPress={onPress}
        disabled={!onPress}
      >
        <View style={styles.leftContent}>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>

        <CurrencyAmount
          amount={amount}
          size="medium"
          color={colors.indigoBlue}
          showPlus={true}
          style={styles.amount}
        />
      </Pressable>

      {showDivider && <View style={styles.divider} />}
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
  },
  leftContent: {
    flex: 1,
  },
  title: {
    ...typography.titleBold,
    color: colors.indigoBlue,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textLight,
    fontFamily: 'Satoshi',
    fontWeight: '400',
    lineHeight: 20,
  },
  amount: {
    marginLeft: 16,
  },
  divider: {
    height: 1,
    backgroundColor: colors.gray,
  },
});
