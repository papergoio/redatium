import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ViewStyle,
} from 'react-native';
import { colors } from '../../../theme/palette';
import { Button } from '../buttons/Button';
import { useTheme } from '../../../theme/useTheme';

export interface BankAccountBalance {
  balanceType: string;
  balanceAmount: {
    currency: string;
    amount: string;
  };
}

interface BankAccountCardProps {
  accountName: string;
  accountType?: string;
  accountNumber?: string;
  ownerName?: string;
  currency?: string;
  status?: string;
  balance?: BankAccountBalance;
  creditLimit?: {
    currency: string;
    amount: string;
  };
  isSelected?: boolean;
  selectedPeriod?: string;
  onSelectDateRange?: () => void;
  onEdit?: () => void;
  onRemove?: () => void;
  style?: ViewStyle;
}

export const BankAccountCard: React.FC<BankAccountCardProps> = ({
  accountName,
  accountType,
  accountNumber,
  ownerName,
  currency,
  status,
  balance,
  creditLimit,
  isSelected = false,
  selectedPeriod,
  onSelectDateRange,
  onEdit,
  onRemove,
  style,
}) => {
  const {theme} = useTheme();
  return (
    <View style={[styles.container, isSelected && styles.containerSelected, style]}>
      {/* Header with Name - Styled Background */}
      <View style={styles.headerSection}>
        <Text style={styles.accountName} numberOfLines={1}>
          {accountName}
        </Text>
        {status === 'enabled' && <View style={styles.activeIndicator} />}
      </View>

      {/* Card Content */}
      <View style={styles.cardContent}>
        {/* Owner Name */}
        {ownerName && (
          <Text style={styles.ownerName}>{ownerName}</Text>
        )}

        {/* Currency Badge */}
        {currency && (
          <View style={styles.currencyRow}>
            <Text style={styles.currency}>{currency}</Text>
          </View>
        )}

        {/* Account Type */}
        {accountType && accountType !== accountName && (
          <Text style={styles.accountType}>{accountType}</Text>
        )}

      {/* Account Number */}
      {accountNumber && (
        <Text style={styles.accountNumber}>{accountNumber}</Text>
      )}

      {/* Credit Limit (for cards) */}
      {creditLimit && (
        <View style={styles.balanceContainer}>
          <Text style={styles.balanceLabel}>Credit Limit</Text>
          <Text style={styles.balanceAmount}>
            {creditLimit.amount} {creditLimit.currency}
          </Text>
        </View>
      )}

      {/* Balance */}
      {balance && (
        <View style={styles.balanceContainer}>
          <Text style={styles.balanceLabel}>Balance</Text>
          <Text style={styles.balanceAmount}>
            {balance.balanceAmount.amount} {balance.balanceAmount.currency}
          </Text>
        </View>
      )}

      {/* Selected Period Badge */}
      {isSelected && selectedPeriod && (
        <View style={styles.dateRangeBadge}>
          <Text style={styles.dateRangeText}>
            📅 {selectedPeriod.replace('last', '').replace('days', ' days').replace('months', ' months')}
          </Text>
        </View>
      )}

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          {isSelected ? (
            <View style={styles.selectedActions}>
              <Pressable
                onPress={onEdit}
                style={styles.editButton}
              >
                <Text style={styles.editButtonText}>📅 Edit</Text>
              </Pressable>
              <Pressable
                onPress={onRemove}
                style={styles.removeButton}
              >
                <Text style={styles.removeButtonText}>✕</Text>
              </Pressable>
            </View>
          ) : (
            <Button
              label="Select Date Range"
              onPress={onSelectDateRange}
              variant="primary"
              size="small"
              fullWidth
              textStyle={{ color: theme.colors.text }}
            />
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.white,
    borderRadius: 20,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: colors.lavenderBorder,
    padding: 20,
  },
  containerSelected: {
    borderColor: colors.indigoBlue,
  },
  headerSection: {
    backgroundColor: '#E8E4F7',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  cardContent: {
    // Content after the chip header
  },
  accountName: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    flex: 1,
    marginRight: 8,
  },
  activeIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.mintGreen,
  },
  ownerName: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Satoshi',
    color: colors.textPrimary,
    marginBottom: 8,
  },
  currencyRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  currency: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
    backgroundColor: '#E8E4F7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  accountType: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  accountNumber: {
    fontSize: 14,
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
    marginBottom: 12,
  },
  balanceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#F8F7FC',
    borderRadius: 12,
  },
  balanceLabel: {
    fontSize: 14,
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
  },
  balanceAmount: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
  },
  dateRangeBadge: {
    backgroundColor: '#E8E4F7',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginBottom: 16,
  },
  dateRangeText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
  },
  actionsContainer: {
    marginTop: 8,
  },
  selectedActions: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  editButton: {
    flex: 1,
    backgroundColor: '#E8E4F7',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
  },
  removeButton: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.redDestructive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeButtonText: {
    fontSize: 20,
    fontWeight: '600',
    fontFamily: 'Satoshi',
    color: colors.white,
  },
});
