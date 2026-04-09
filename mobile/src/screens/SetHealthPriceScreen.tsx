import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, CommonActions } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { colors } from '../theme/palette';
import {
  Notification as NotificationIcon,
  UserAvatar as UserIcon,
} from '../assets/icons';
import { PrimaryButton } from '../shared/components/buttons/PrimaryButton';
import { Button } from '../shared/components/buttons/Button';
import Toast from 'react-native-toast-message';

type NavigationProp = StackNavigationProp<any>;

interface SetHealthPriceScreenProps {
  route: {
    params: {
      onConfirm: (price: number, description: string) => Promise<{ label: string; value: string }[]>;
    };
  };
}

const SetHealthPriceScreen: React.FC<SetHealthPriceScreenProps> = ({ route }) => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NavigationProp>();
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const suggestedPrices = [2, 4, 8];

  const handlePriceSelect = (value: number) => {
    setPrice(value.toString());
  };

  const handleSave = async () => {
    const priceValue = parseFloat(price);
    if (isNaN(priceValue) || priceValue <= 0) {
      return;
    }

    setIsSaving(true);
    try {
      await route.params.onConfirm(priceValue, description || 'Health data snapshot');

      // Navigate back immediately for smooth transition
      navigation.dispatch(
        CommonActions.reset({
          index: 1,
          routes: [
            { name: 'MainTabs' },
            { name: 'HealthData' }
          ],
        })
      );

      // Show success toast after navigation completes
      setTimeout(() => {
        Toast.show({
          type: 'success',
          text1: 'Download Complete!',
          text2: 'Your health dataset has been saved.',
          visibilityTime: 3000,
          position: 'bottom',
          bottomOffset: 50,
        });
      }, 100);
    } catch (error) {
      console.error('Failed to save dataset:', error);
      Alert.alert(
        'Error',
        `Failed to save dataset: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    navigation.goBack();
  };

  return (
    <View style={styles.container}>
      {/* Purple Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          {/* Back Button */}
          <TouchableOpacity onPress={handleCancel} style={styles.backButton}>
            <Text style={styles.backButtonText}>←</Text>
          </TouchableOpacity>

          {/* Logo */}
          <View style={styles.logo}>
            <Text style={styles.logoText}>R</Text>
          </View>
          <Text style={styles.logoName}>Redatium</Text>

          {/* Right: Icons */}
          <View style={styles.headerIcons}>
            <Pressable
              style={styles.iconButton}
              onPress={() => navigation.navigate('Notifications')}
            >
              <NotificationIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
            <Pressable
              style={styles.iconButton}
              onPress={() => navigation.navigate('Profile')}
            >
              <UserIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      </View>

      {/* White Content Area */}
      <View style={styles.contentArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Header */}
          <Text style={styles.title}>Set Your Offer Price</Text>
          <Text style={styles.subtitle}>
            Decide how much you want to earn from this dataset
          </Text>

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

          {/* Action Buttons */}
          <View style={styles.buttonContainer}>
            <Button
              label="Cancel"
              onPress={handleCancel}
              variant="ghost"
              size="large"
              style={{ flex: 1 }}
            />
            <PrimaryButton
              label="Save Dataset"
              onPress={handleSave}
              disabled={!price || parseFloat(price) <= 0 || isSaving}
              loading={isSaving}
              size="large"
              style={[
                styles.saveButton,
                { flex: 2 },
                (!price || parseFloat(price) <= 0 || isSaving) && styles.saveButtonDisabled
              ]}
              textStyle={styles.saveButtonText}
            />
          </View>
        </ScrollView>
      </View>

    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.indigoBlue,
  },
  header: {
    backgroundColor: colors.indigoBlue,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButtonText: {
    fontSize: 28,
    color: '#FFFFFF',
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  logoName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Satoshi',
    flex: 1,
    marginLeft: 12,
  },
  headerIcons: {
    flexDirection: 'row',
    gap: 12,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentArea: {
    flex: 1,
    backgroundColor: colors.white,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  scrollContent: {
    paddingTop: 40,
    paddingHorizontal: 20,
    paddingBottom: 40,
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
    marginBottom: 24,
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
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  saveButton: {
    backgroundColor: colors.indigoBlue,
    borderRadius: 999,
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
    color: colors.mintGreen,
  },
});

export default SetHealthPriceScreen;
