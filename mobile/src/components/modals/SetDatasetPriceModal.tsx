import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { colors } from '../../theme/palette';
import { PrimaryButton } from '../../shared/components/buttons/PrimaryButton';

interface SetDatasetPriceModalProps {
  visible: boolean;
  onConfirm: (price: number, description: string) => void;
  onCancel: () => void;
}

const SetDatasetPriceModal: React.FC<SetDatasetPriceModalProps> = ({
  visible,
  onConfirm,
  onCancel,
}) => {
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');

  const suggestedPrices = [2, 4, 8];

  const handlePriceSelect = (value: number) => {
    setPrice(value.toString());
  };

  const handleConfirm = () => {
    const priceValue = parseFloat(price);
    if (isNaN(priceValue) || priceValue <= 0) {
      return;
    }
    onConfirm(priceValue, description || 'Health data snapshot');
    setPrice('');
    setDescription('');
  };

  const handleCancel = () => {
    setPrice('');
    setDescription('');
    onCancel();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleCancel}
    >
      <TouchableOpacity
        style={styles.backdrop}
        activeOpacity={1}
        onPress={handleCancel}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <View style={styles.modalContainer}>
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.title}>Set Your Offer Price</Text>
              <Text style={styles.subtitle}>
                Decide how much you want to earn from this dataset
              </Text>
            </View>

            {/* Price Display Card */}
            <View style={styles.priceCard}>
              <Text style={styles.priceLabel}>Price:</Text>
              <View style={styles.priceInputContainer}>
                <TextInput
                  style={styles.priceInput}
                  value={price}
                  onChangeText={setPrice}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor="#B8B0D1"
                  maxLength={4}
                />
                <Text style={styles.currencyText}>¢</Text>
              </View>

              {/* Suggested Prices */}
              <View style={styles.suggestedSection}>
                <Text style={styles.suggestedLabel}>Suggested Price:</Text>
                <View style={styles.suggestedPrices}>
                  {suggestedPrices.map((value) => (
                    <TouchableOpacity
                      key={value}
                      style={[
                        styles.suggestedChip,
                        parseFloat(price) === value && styles.suggestedChipActive,
                      ]}
                      onPress={() => handlePriceSelect(value)}
                    >
                      <Text
                        style={[
                          styles.suggestedChipText,
                          parseFloat(price) === value && styles.suggestedChipTextActive,
                        ]}
                      >
                        {value}¢
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            {/* Description Input */}
            <View style={styles.descriptionSection}>
              <Text style={styles.descriptionLabel}>Description (optional)</Text>
              <TextInput
                style={styles.descriptionInput}
                value={description}
                onChangeText={setDescription}
                placeholder="e.g., Weekly fitness data, Monthly health snapshot"
                placeholderTextColor="#B8B0D1"
                multiline
                numberOfLines={3}
                maxLength={100}
              />
            </View>

            {/* Action Button */}
            <PrimaryButton
              label="Save Dataset"
              onPress={handleConfirm}
              disabled={!price || parseFloat(price) <= 0}
              fullWidth
              size="large"
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    maxHeight: '85%',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.indigoBlue,
    marginBottom: 8,
    fontFamily: 'Satoshi',
  },
  subtitle: {
    fontSize: 14,
    color: colors.textLight,
    fontFamily: 'Satoshi',
    lineHeight: 20,
  },
  priceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  priceLabel: {
    fontSize: 14,
    color: colors.textLight,
    fontFamily: 'Satoshi',
    marginBottom: 16,
    textAlign: 'center',
  },
  priceInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  priceInput: {
    fontSize: 56,
    fontWeight: 'bold',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    textAlign: 'center',
    minWidth: 80,
    padding: 0,
  },
  currencyText: {
    fontSize: 56,
    fontWeight: 'bold',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    marginLeft: 4,
  },
  suggestedSection: {
    borderTopWidth: 1,
    borderTopColor: colors.lavenderBorder,
    paddingTop: 20,
  },
  suggestedLabel: {
    fontSize: 14,
    color: colors.textLight,
    fontFamily: 'Satoshi',
    marginBottom: 12,
  },
  suggestedPrices: {
    flexDirection: 'row',
    gap: 8,
  },
  suggestedChip: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#F8F7FE',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    alignItems: 'center',
  },
  suggestedChipActive: {
    backgroundColor: colors.indigoBlue,
    borderColor: colors.indigoBlue,
  },
  suggestedChipText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  suggestedChipTextActive: {
    color: '#FFFFFF',
  },
  descriptionSection: {
    marginBottom: 24,
  },
  descriptionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.indigoBlue,
    marginBottom: 8,
    fontFamily: 'Satoshi',
  },
  descriptionInput: {
    backgroundColor: '#F8F7FE',
    borderRadius: 12,
    padding: 16,
    fontSize: 14,
    color: colors.indigoBlue,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    minHeight: 80,
    textAlignVertical: 'top',
    fontFamily: 'Satoshi',
  },
  saveButton: {
    backgroundColor: colors.indigoBlue,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.indigoBlue,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveButtonDisabled: {
    backgroundColor: '#B8B0D1',
    shadowOpacity: 0,
    elevation: 0,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'Satoshi',
  },
});

export default SetDatasetPriceModal;
