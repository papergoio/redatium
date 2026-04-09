import React from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
} from 'react-native';
import { colors, typography } from '../../theme/palette';
import { HealthIcon } from '../icons/HealthIcons';

interface PermissionsRationaleModalProps {
  visible: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
}

const PermissionsRationaleModal: React.FC<PermissionsRationaleModalProps> = ({
  visible,
  onClose,
  onOpenSettings,
}) => {
  console.log('🟢 [PermissionsModal] Rendered with visible:', visible);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.modalContainer}>
          {/* Icon */}
          <View style={styles.iconContainer}>
            <HealthIcon size={36} color={colors.indigoBlue} />
          </View>

          {/* Title */}
          <Text style={styles.title}>Health Connect Permissions</Text>

          {/* Scrollable Content */}
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Main Message */}
            <Text style={styles.mainMessage}>
              To access your health data, please grant permissions in the Health Connect settings.
            </Text>

            {/* Data Types Section */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Available Data Types</Text>
              <Text style={styles.sectionText}>
                Health Connect provides access to various health and fitness data types including activity, body measurements, vitals, sleep, nutrition, and more.
              </Text>
            </View>

            {/* Privacy Section */}
            <View style={styles.privacySection}>
              <Text style={styles.privacyTitle}>Your data is safe</Text>

              <View style={styles.privacyItem}>
                <View style={styles.bulletPoint} />
                <Text style={styles.privacyText}>
                  All health data is stored locally on your device
                </Text>
              </View>

              <View style={styles.privacyItem}>
                <View style={styles.bulletPoint} />
                <Text style={styles.privacyText}>
                  You control what data is collected and shared
                </Text>
              </View>

              <View style={styles.privacyItem}>
                <View style={styles.bulletPoint} />
                <Text style={styles.privacyText}>
                  Data is only accessed when you save a dataset
                </Text>
              </View>

              <View style={styles.privacyItem}>
                <View style={styles.bulletPoint} />
                <Text style={styles.privacyText}>
                  We never share your data without your explicit consent
                </Text>
              </View>
            </View>

            {/* Instructions */}
            <View style={styles.instructionsSection}>
              <Text style={styles.instructionsText}>
                After granting permissions, return to the app and we'll automatically detect them.
              </Text>
            </View>
          </ScrollView>

          {/* Buttons */}
          <View style={styles.buttonContainer}>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={onOpenSettings}
              activeOpacity={0.8}
            >
              <Text style={styles.primaryButtonText}>Open Settings</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={styles.secondaryButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const { width } = Dimensions.get('window');

const styles = StyleSheet.create({
  backdrop: {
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
    maxWidth: 450,
    maxHeight: '80%',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.lightLavender,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    ...typography.sectionTitle,
    fontSize: 22,
    fontWeight: '700',
    color: colors.indigoBlue,
    marginBottom: 16,
    textAlign: 'center',
  },
  scrollView: {
    width: '100%',
    maxHeight: 400,
  },
  scrollContent: {
    paddingBottom: 8,
  },
  mainMessage: {
    ...typography.bodyRegular,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  section: {
    width: '100%',
    backgroundColor: colors.lightLavender,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    ...typography.titleBold,
    color: colors.indigoBlue,
    marginBottom: 8,
  },
  sectionText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  privacySection: {
    width: '100%',
    backgroundColor: colors.mintGreen,
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  privacyTitle: {
    ...typography.titleBold,
    color: colors.indigoBlue,
    marginBottom: 12,
  },
  privacyItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  bulletPoint: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.indigoBlue,
    marginTop: 8,
    marginRight: 10,
  },
  privacyText: {
    ...typography.bodySmall,
    color: colors.textPrimary,
    flex: 1,
    lineHeight: 20,
  },
  instructionsSection: {
    width: '100%',
    paddingVertical: 8,
  },
  instructionsText: {
    ...typography.bodySmall,
    color: colors.textLight,
    textAlign: 'center',
    fontStyle: 'italic',
    lineHeight: 20,
  },
  buttonContainer: {
    width: '100%',
    marginTop: 16,
    gap: 12,
  },
  primaryButton: {
    backgroundColor: colors.indigoBlue,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: 'center',
    shadowColor: colors.indigoBlue,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    ...typography.buttonText,
    fontSize: 16,
    fontWeight: '600',
    color: colors.white,
  },
  secondaryButton: {
    backgroundColor: colors.white,
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
  },
  secondaryButtonText: {
    ...typography.buttonText,
    fontSize: 16,
    fontWeight: '600',
    color: colors.indigoBlue,
  },
});

export default PermissionsRationaleModal;
