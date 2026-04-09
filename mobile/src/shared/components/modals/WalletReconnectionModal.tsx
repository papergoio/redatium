import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Dimensions } from 'react-native';
import { colors, typography } from '../../../theme/palette';

interface WalletReconnectionModalProps {
  visible: boolean;
  walletAddress: string;
  onReconnect: () => void;
  onDismiss: () => void;
}

/**
 * Wallet Reconnection Modal
 * Prompts user to reconnect their wallet when connection is lost
 */
const WalletReconnectionModal: React.FC<WalletReconnectionModalProps> = ({
  visible,
  walletAddress,
  onReconnect,
  onDismiss,
}) => {
  // Format wallet address: 0x1234...5678
  const formatAddress = (address: string): string => {
    if (!address || address.length < 10) return address;
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Wallet Icon */}
          <View style={styles.iconContainer}>
            <Text style={styles.iconText}>🔒</Text>
          </View>

          {/* Title */}
          <Text style={styles.title}>Reconnect Your Wallet</Text>

          {/* Message with wallet address */}
          <Text style={styles.message}>
            Your wallet connection was lost. Please reconnect to continue making transactions.
          </Text>

          <View style={styles.addressContainer}>
            <Text style={styles.addressLabel}>Wallet:</Text>
            <Text style={styles.addressText}>{formatAddress(walletAddress)}</Text>
          </View>

          {/* Buttons */}
          <View style={styles.buttonContainer}>
            {/* Dismiss Button */}
            <TouchableOpacity
              style={[styles.button, styles.dismissButton]}
              onPress={onDismiss}
              activeOpacity={0.8}
            >
              <Text style={styles.dismissButtonText}>Maybe Later</Text>
            </TouchableOpacity>

            {/* Reconnect Button */}
            <TouchableOpacity
              style={[styles.button, styles.reconnectButton]}
              onPress={onReconnect}
              activeOpacity={0.8}
            >
              <Text style={styles.reconnectButtonText}>Reconnect Wallet</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 24,
    width: width - 40,
    maxWidth: 400,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E8E4F7', // Light purple
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconText: {
    fontSize: 32,
  },
  title: {
    ...typography.sectionTitle,
    color: colors.textPrimary,
    marginBottom: 12,
    textAlign: 'center',
  },
  message: {
    ...typography.bodyRegular,
    color: colors.textSecondary,
    marginBottom: 16,
    textAlign: 'center',
  },
  addressContainer: {
    backgroundColor: '#F3F4F6',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addressLabel: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  addressText: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    fontWeight: 'bold',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  dismissButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  dismissButtonText: {
    ...typography.buttonText,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  reconnectButton: {
    backgroundColor: colors.indigoBlue,
  },
  reconnectButtonText: {
    ...typography.buttonText,
    color: colors.white,
    fontWeight: 'bold',
  },
});

export default WalletReconnectionModal;
