import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal,
  ScrollView,
} from 'react-native';
import { colors, typography } from '../theme/palette';
import { StoredHealthData } from '../slices/healthDataSlice';

interface HealthDatasetCardProps {
  dataset: StoredHealthData;
  onMenuPress?: () => void;
  style?: object;
}

export const HealthDatasetCard: React.FC<HealthDatasetCardProps> = ({
  dataset,
  onMenuPress,
  style,
}) => {
  const [isModalVisible, setIsModalVisible] = useState(false);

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

  const formatDataTypes = (dataTypes: string[]) => {
    if (dataTypes.length === 0) return 'No data types';
    if (dataTypes.length <= 3) {
      return dataTypes
        .map(dt => dt.replace(/([A-Z])/g, ' $1').trim())
        .join(', ');
    }
    const formatted = dataTypes
      .slice(0, 3)
      .map(dt => dt.replace(/([A-Z])/g, ' $1').trim())
      .join(', ');
    return `${formatted} +${dataTypes.length - 3} more`;
  };

  return (
    <View style={[styles.card, style]}>
      {/* Header with title and menu */}
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          {dataset.requestName || 'Health Data Snapshot'}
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
        <Text style={styles.priceValue}>{dataset.price}¢</Text>
      </View>

      {/* Data Types */}
      <View style={styles.infoSection}>
        <Text style={styles.infoLabel}>Data types:</Text>
        <View style={styles.dataTypesWrapper}>
          {dataset.dataTypes.slice(0, 2).map((dataType, index) => (
            <View key={index} style={styles.dataTypePill}>
              <Text style={styles.dataTypePillText} numberOfLines={1}>
                {dataType.replace(/([A-Z])/g, ' $1').trim()}
              </Text>
            </View>
          ))}
          {dataset.dataTypes.length > 2 && (
            <Pressable onPress={() => setIsModalVisible(true)}>
              <View style={styles.morePill}>
                <Text style={styles.morePillText}>
                  +{dataset.dataTypes.length - 2}
                </Text>
              </View>
            </Pressable>
          )}
        </View>
      </View>

      {/* Metadata */}
      <View style={styles.metadataSection}>
        <Text style={styles.metadataText}>
          File Size: {formatFileSize(dataset.fileSize || 0)} • {formatDate(dataset.requestedAt)}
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
      </View>

      {/* Modal for all data types */}
      <Modal
        visible={isModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdropPressable}
            onPress={() => setIsModalVisible(false)}
          />
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>All Data Types</Text>
              <Pressable onPress={() => setIsModalVisible(false)}>
                <Text style={styles.modalCloseButton}>✕</Text>
              </Pressable>
            </View>
            <View style={styles.modalScrollWrapper}>
              <ScrollView
                showsVerticalScrollIndicator={true}
                nestedScrollEnabled={true}
              >
                <View style={styles.modalDataTypesGrid}>
                  {dataset.dataTypes.map((dataType, index) => (
                    <View key={index} style={styles.modalDataTypePill}>
                      <Text style={styles.modalDataTypePillText}>
                        {dataType.replace(/([A-Z])/g, ' $1').trim()}
                      </Text>
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          </View>
        </View>
      </Modal>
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
  dataTypesWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  dataTypePill: {
    backgroundColor: colors.indigoBlue,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    maxWidth: '45%',
  },
  dataTypePillText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontFamily: 'Satoshi',
    fontWeight: '500',
  },
  morePill: {
    backgroundColor: '#E8E4F7',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  morePillText: {
    fontSize: 11,
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    fontWeight: '600',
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
  submitButton: {
    backgroundColor: colors.indigoBlue,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginLeft: 'auto',
  },
  submitButtonDisabled: {
    backgroundColor: colors.textLight,
    opacity: 0.5,
  },
  submitButtonText: {
    fontSize: 12,
    color: colors.white,
    fontFamily: 'Satoshi',
    fontWeight: '600',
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
  verifyButton: {
    backgroundColor: '#FFA500',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginLeft: 'auto',
  },
  verifyButtonDisabled: {
    backgroundColor: colors.textLight,
    opacity: 0.5,
  },
  verifyButtonText: {
    fontSize: 12,
    color: colors.white,
    fontFamily: 'Satoshi',
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBackdropPressable: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    width: '85%',
    maxHeight: '70%',
    flexShrink: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  modalCloseButton: {
    fontSize: 28,
    color: colors.textLight,
    fontWeight: '300',
  },
  modalScrollWrapper: {
    maxHeight: 400,
  },
  modalDataTypesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingBottom: 8,
  },
  modalDataTypePill: {
    backgroundColor: colors.indigoBlue,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  modalDataTypePillText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontFamily: 'Satoshi',
    fontWeight: '500',
  },
});
