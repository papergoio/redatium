import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from 'react-native';
import { colors, typography } from '../theme/palette';
import { StoredTransactionData } from '../slices/bankingSlice';

interface BankingDatasetCardProps {
  dataset: StoredTransactionData;
  onMenuPress?: () => void;
  onRetryPress?: () => void;
  isRetrying?: boolean;
  isReconnecting?: boolean;
  style?: object;
}

export const BankingDatasetCard: React.FC<BankingDatasetCardProps> = ({
  dataset,
  onMenuPress,
  onRetryPress,
  isRetrying = false,
  isReconnecting = false,
  style,
}) => {
  const formatDate = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  return (
    <View style={[styles.card, style]}>
      {/* Header with title and menu */}
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          {dataset.requestName || 'Banking Data'}
        </Text>
        {onMenuPress && (
          <Pressable onPress={onMenuPress} hitSlop={12}>
            <View style={styles.menuIcon}>
              <View style={styles.menuDot} />
              <View style={styles.menuDot} />
              <View style={styles.menuDot} />
            </View>
          </Pressable>
        )}
      </View>

      {/* Price Section */}
      <View style={styles.priceSection}>
        <Text style={styles.priceLabel}>Price:</Text>
        <Text style={styles.priceValue}>
          {dataset.price}{dataset.currency === 'ETH' ? 'ETH' : '¢'}
        </Text>
      </View>

      {/* Bank Info */}
      <View style={styles.infoSection}>
        <Text style={styles.infoLabel}>Bank:</Text>
        <View style={styles.bankInfoWrapper}>
          <View style={styles.bankPill}>
            <Text style={styles.bankPillText} numberOfLines={1}>
              {dataset.bankName}
            </Text>
          </View>
        </View>
      </View>

      {/* Metadata */}
      <View style={styles.metadataSection}>
        <Text style={styles.metadataText}>
          {dataset.totalTransactions} transactions • {formatFileSize(dataset.fileSize || 0)} • {formatDate(dataset.requestedAt)}
        </Text>
      </View>

      {/* Blockchain Status */}
      <View style={styles.blockchainSection}>
        <Text style={styles.blockchainLabel}>Blockchain:</Text>
        <View style={[
          styles.blockchainBadge,
          dataset.blockchainPending && styles.blockchainBadgePending,
          dataset.blockchainSubmitted && styles.blockchainBadgeSuccess,
          dataset.blockchainError && styles.blockchainBadgeError,
        ]}>
          <Text style={[
            styles.blockchainBadgeText,
            dataset.blockchainPending && styles.blockchainBadgeTextPending,
            dataset.blockchainSubmitted && styles.blockchainBadgeTextSuccess,
            dataset.blockchainError && styles.blockchainBadgeTextError,
          ]}>
            {dataset.blockchainPending
              ? '⏳ Confirming...'
              : dataset.blockchainSubmitted
              ? '✓ Submitted'
              : dataset.blockchainError
              ? '✗ Failed'
              : '○ Not Submitted'}
          </Text>
        </View>

        {/* Retry Button */}
        {!dataset.blockchainSubmitted && !dataset.blockchainPending && onRetryPress && (
          <Pressable
            style={[
              styles.retryButton,
              (isRetrying || isReconnecting) && styles.retryButtonDisabled,
            ]}
            onPress={onRetryPress}
            disabled={isRetrying || isReconnecting}
          >
            <Text style={styles.retryButtonText}>
              {isRetrying ? 'Submitting...' : 'Submit'}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    padding: 16,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    ...typography.titleBold,
    color: colors.indigoBlue,
    flex: 1,
    marginRight: 8,
  },
  menuIcon: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 3,
  },
  menuDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.indigoBlue,
  },
  priceSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  priceLabel: {
    fontSize: 14,
    color: colors.textLight,
    fontFamily: 'Satoshi',
    marginBottom: 4,
  },
  priceValue: {
    fontSize: 48,
    fontWeight: 'bold',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  infoSection: {
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 14,
    color: colors.textPrimary,
    fontFamily: 'Satoshi',
    marginBottom: 8,
  },
  bankInfoWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  bankPill: {
    backgroundColor: colors.indigoBlue,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    maxWidth: '100%',
  },
  bankPillText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontFamily: 'Satoshi',
    fontWeight: '500',
  },
  metadataSection: {
    marginBottom: 12,
  },
  metadataText: {
    fontSize: 14,
    color: colors.textLight,
    fontFamily: 'Satoshi',
  },
  blockchainSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 0,
    gap: 8,
  },
  blockchainLabel: {
    fontSize: 14,
    color: colors.textPrimary,
    fontFamily: 'Satoshi',
  },
  blockchainBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: colors.softGray,
  },
  blockchainBadgePending: {
    backgroundColor: '#FEF3C7',
  },
  blockchainBadgeSuccess: {
    backgroundColor: colors.mintGreen,
  },
  blockchainBadgeError: {
    backgroundColor: colors.lightRed,
  },
  blockchainBadgeText: {
    fontSize: 12,
    color: colors.textLight,
    fontFamily: 'Satoshi',
    fontWeight: '500',
  },
  blockchainBadgeTextPending: {
    color: '#F59E0B',
  },
  blockchainBadgeTextSuccess: {
    color: colors.green,
  },
  blockchainBadgeTextError: {
    color: colors.red,
  },
  retryButton: {
    backgroundColor: colors.indigoBlue,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginLeft: 'auto',
  },
  retryButtonDisabled: {
    backgroundColor: colors.textLight,
    opacity: 0.5,
  },
  retryButtonText: {
    fontSize: 12,
    color: colors.white,
    fontFamily: 'Satoshi',
    fontWeight: '600',
  },
});
