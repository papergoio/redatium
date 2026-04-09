import React from 'react';
import { View, Text, StyleSheet, Modal, Dimensions } from 'react-native';
import { colors, typography } from '../../../theme/palette';

interface BiometricErrorModalProps {
  visible: boolean;
  title: string;
  message: string;
  icon?: string;
}

/**
 * Blocking Biometric Error Modal
 * Shows critical biometric errors that prevent app usage
 * This modal cannot be dismissed - it blocks all interaction
 */
const BiometricErrorModal: React.FC<BiometricErrorModalProps> = ({
  visible,
  title,
  message,
  icon = '🔒',
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        // Prevent dismissal - this is a blocking modal
      }}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Error Icon */}
          <View style={styles.iconContainer}>
            <Text style={styles.iconText}>{icon}</Text>
          </View>

          {/* Title */}
          <Text style={styles.title}>{title}</Text>

          {/* Message */}
          <Text style={styles.message}>{message}</Text>
        </View>
      </View>
    </Modal>
  );
};

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 32,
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
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#FFE5E5', // Error background color
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  iconText: {
    fontSize: 48,
  },
  title: {
    ...typography.sectionTitle,
    fontSize: 24,
    color: colors.textPrimary,
    marginBottom: 16,
    textAlign: 'center',
    fontWeight: '700',
  },
  message: {
    ...typography.bodyRegular,
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
});

export default BiometricErrorModal;
