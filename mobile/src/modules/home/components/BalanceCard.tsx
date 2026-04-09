import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ViewStyle,
} from 'react-native';
import { Group2274 } from '../../../assets/icons';
import { colors, typography } from '../../../theme/palette';
import { CurrencyAmount } from '../../../shared/components/ui/CurrencyAmount';

interface BalanceCardProps {
  balance: number;
  onSeeRequests?: () => void;
  onAddNewData?: () => void;
  style?: ViewStyle;
  showButtons?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

export const BalanceCard: React.FC<BalanceCardProps> = ({
  balance,
  onSeeRequests,
  onAddNewData,
  style,
  showButtons = false,
  error,
  onRetry,
}) => {
  return (
    <View style={[styles.container, !showButtons && styles.containerNoButtons, style]}>
      {/* Balance Amount or Error */}
      {error ? (
        <Pressable
          style={styles.errorContainer}
          onPress={onRetry}
          disabled={!onRetry}
        >
          <Text style={styles.errorIcon}>⚠️</Text>
          <Text style={styles.errorText}>Couldn't fetch balance</Text>
          {onRetry && <Text style={styles.retryHint}>Tap to retry</Text>}
        </Pressable>
      ) : (
        <CurrencyAmount
          amount={balance}
          size="large"
          color={colors.mintGreen}
          style={[styles.balance, !showButtons && styles.balanceNoButtons]}
        />
      )}

      {/* Button Container with Background */}
      {showButtons && !error && (
        <View style={styles.buttonWrapper}>
          <Pressable
            style={styles.button}
            onPress={onSeeRequests}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonText}>See Requests</Text>
          </Pressable>

          <Pressable
            style={styles.button}
            onPress={onAddNewData}
            activeOpacity={0.8}
          >
            <Text style={styles.buttonText}>Add New Data</Text>
          </Pressable>
        </View>
      )}
      <View style={styles.pixelPattern}>
        <Group2274 width={320} height={70} preserveAspectRatio="none" />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 228,
    backgroundColor: colors.indigoBlue,
    borderRadius: 16,
    paddingTop: 24,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'flex-start',
    position: 'relative',
    overflow: 'hidden',
  },
  containerNoButtons: {
    height: 150,
    justifyContent: 'center',
    paddingTop: 0,
  },
  balance: {
    textAlign: 'center',
    marginBottom: 20,
  },
  balanceNoButtons: {
    marginBottom: 0,
  },
  buttonWrapper: {
    width: 294,
    height: 58,
    backgroundColor: colors.transparentWhite10,
    borderRadius: 80,
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  button: {
    height: 38,
    backgroundColor: colors.white,
    borderRadius: 30,
    paddingVertical: 8,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 129,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '500',
    fontFamily: 'Satoshi',
    lineHeight: 22,
    color: colors.indigoBlue,
    textAlign: 'center',
  },
  pixelPattern: {
    position: 'absolute',
    bottom: -26,
    left: -25,
    right: -22,
    height: 51,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  errorIcon: {
    fontSize: 32,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.white,
    textAlign: 'center',
    lineHeight: 20,
  },
  retryHint: {
    fontSize: 12,
    fontWeight: '400',
    color: colors.white,
    textAlign: 'center',
    marginTop: 4,
    opacity: 0.8,
  },
});
