import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ActivityIndicator, Dimensions } from 'react-native';
import { useWalletContext } from '../../../wallet/WalletProvider';
import { useAppSelector } from '../../../core/store/hooks';
import { colors, typography } from '../../../theme/palette';
import ExitConfirmationModal from '../modals/ExitConfirmationModal';
import { Icon } from '../ui/Icon';

const DisconnectedOverlay: React.FC = () => {
  const { isConnected, connect, switchNetwork } = useWalletContext();
  const persistedAccount = useAppSelector(state => state.wallet.persist.account);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [modalTitle, setModalTitle] = useState('');
  const [modalMessage, setModalMessage] = useState('');
  const [dismissed, setDismissed] = useState(false);

  // Reset dismissed state when wallet reconnects
  useEffect(() => {
    if (isConnected) {
      setDismissed(false);
    }
  }, [isConnected]);

  // Only show when wallet was previously connected but session is lost
  // Don't show during onboarding (no persisted account yet)
  const visible = !isConnected && !!persistedAccount && !dismissed;

  const formatAddress = (address: string): string => {
    if (!address || address.length < 10) return address;
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const handleReconnect = async () => {
    try {
      setIsReconnecting(true);

      // Connect + SIWE (already disconnected — that's why overlay is showing)
      await connect();

      // Prompt network switch to Sepolia
      try {
        await switchNetwork('0xaa36a7');
      } catch (err) {
        // Non-fatal — wallet is connected, user can switch manually
      }

      setModalTitle('Wallet Reconnected');
      setModalMessage('Your wallet has been reconnected successfully.');
      setShowModal(true);
    } catch (error: any) {
      if (error.message === 'USER_REJECTED_REGISTRATION') {
        setModalTitle('Reconnect Cancelled');
        setModalMessage('Sign-in was cancelled. Please try again.');
      } else {
        setModalTitle('Reconnect Failed');
        setModalMessage(error.message || 'Could not reconnect wallet. Please try again.');
      }
      setShowModal(true);
    } finally {
      setIsReconnecting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {}}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={() => setDismissed(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.closeButtonText}>✕</Text>
          </TouchableOpacity>

          {/* Icon */}
          <View style={styles.iconContainer}>
            <Icon name="wallet" size={32} color={colors.indigoBlue} />
          </View>

          {/* Title */}
          <Text style={styles.title}>Wallet Disconnected</Text>

          {/* Message */}
          <Text style={styles.message}>
            Your wallet session has expired. Please reconnect to continue using the app.
          </Text>

          {/* Wallet Address */}
          {persistedAccount && (
            <View style={styles.addressContainer}>
              <Text style={styles.addressLabel}>Wallet:</Text>
              <Text style={styles.addressText}>{formatAddress(persistedAccount)}</Text>
            </View>
          )}

          {/* Reconnect Button */}
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={[styles.button, styles.reconnectButton, isReconnecting && styles.buttonDisabled]}
              onPress={handleReconnect}
              disabled={isReconnecting}
              activeOpacity={0.8}
            >
              {isReconnecting ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={colors.white} />
                  <Text style={styles.reconnectButtonText}>Reconnecting...</Text>
                </View>
              ) : (
                <Text style={styles.reconnectButtonText}>Reconnect Wallet</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <ExitConfirmationModal
        visible={showModal}
        onConfirm={() => setShowModal(false)}
        onCancel={() => setShowModal(false)}
        title={modalTitle}
        message={modalMessage}
        confirmText="OK"
        cancelText=""
      />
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
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#E8E4F7',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    fontSize: 16,
    color: '#6B7280',
    fontWeight: '600' as '600',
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
    marginBottom: 20,
    textAlign: 'center',
    lineHeight: 22,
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
    fontWeight: '600' as '600',
  },
  addressText: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    fontWeight: 'bold' as 'bold',
  },
  buttonContainer: {
    width: '100%',
  },
  button: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  reconnectButton: {
    backgroundColor: colors.indigoBlue,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  reconnectButtonText: {
    ...typography.buttonText,
    color: colors.white,
    fontWeight: 'bold' as 'bold',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});

export default DisconnectedOverlay;
