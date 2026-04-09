import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  TextInput,
  ScrollView,
  Alert,
} from 'react-native';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../theme/palette';
import { Button, CompanyLogo } from '../shared';
import { RootStackParamList } from '../navigation/RootNavigator';
import { Undo as BackIcon } from '../assets/icons';

type SetOfferPriceRouteProp = RouteProp<RootStackParamList, 'SetOfferPrice'>;
type SetOfferPriceNavigationProp = StackNavigationProp<RootStackParamList, 'SetOfferPrice'>;

const SetOfferPriceScreen: React.FC = () => {
  const navigation = useNavigation<SetOfferPriceNavigationProp>();
  const route = useRoute<SetOfferPriceRouteProp>();
  const insets = useSafeAreaInsets();

  const { bankName, bankId, accountCount, onConfirm } = route.params;

  const [offerPrice, setOfferPrice] = useState('0');

  const handleSuggestedAmount = (amount: string) => {
    setOfferPrice(amount);
  };

  const handleActivate = () => {
    const priceNum = parseFloat(offerPrice);
    if (isNaN(priceNum) || priceNum <= 0) {
      Alert.alert('Invalid Price', 'Please enter a valid price greater than 0');
      return;
    }

    // Navigate back first
    navigation.goBack();

    // Call the callback with the price (this will trigger the download)
    onConfirm(priceNum);
  };

  return (
    <View style={styles.container}>
      {/* Purple Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          <Pressable
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <BackIcon width={24} height={24} fill="#FFFFFF" />
          </Pressable>
          <View style={styles.placeholder} />
        </View>
      </View>

      {/* White Content Area */}
      <View style={styles.contentArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Bank Logo */}
          <View style={styles.logoContainer}>
            <CompanyLogo
              companyId={bankId}
              size={80}
              fallbackColor={colors.indigoBlue}
            />
          </View>

          {/* Success Message */}
          <Text style={styles.successTitle}>
            {bankName} Connected Successfully!
          </Text>
          <Text style={styles.successSubtitle}>
            Your {bankName} account is now securely linked to your Data Wallet.
          </Text>

          {/* Set Your Offer Price Section */}
          <View style={styles.offerPriceSection}>
            <Text style={styles.sectionTitle}>Set Your Offer Price</Text>
            <Text style={styles.sectionDescription}>
              Decide which data types you want to activate and how much you want to earn from each.
            </Text>
          </View>

          {/* Transaction Data Info */}
          <View style={styles.dataInfoCard}>
            <Text style={styles.dataInfoText}>Transaction Data</Text>
            <Text style={styles.dataInfoSubtext}>
              {accountCount} account{accountCount > 1 ? 's' : ''} selected
            </Text>
          </View>

          {/* Offer Price Display */}
          <View style={styles.priceDisplaySection}>
            <Text style={styles.priceLabel}>Offer price:</Text>
            <TextInput
              style={styles.priceDisplay}
              value={offerPrice}
              onChangeText={setOfferPrice}
              keyboardType="decimal-pad"
              selectTextOnFocus
            />
            <Text style={styles.priceCurrency}>¢</Text>
          </View>

          {/* Suggested Offer Price */}
          <View style={styles.suggestedSection}>
            <Text style={styles.suggestedLabel}>Suggested Offer Price:</Text>
            <View style={styles.suggestedButtonsRow}>
              {['2', '5', '10'].map((amount) => (
                <Pressable
                  key={amount}
                  style={[
                    styles.suggestedButton,
                    offerPrice === amount && styles.suggestedButtonActive,
                  ]}
                  onPress={() => handleSuggestedAmount(amount)}
                >
                  <Text
                    style={[
                      styles.suggestedButtonText,
                      offerPrice === amount && styles.suggestedButtonTextActive,
                    ]}
                  >
                    {amount}¢
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Activate Button */}
          <Button
            label="Save Data Set"
            onPress={handleActivate}
            variant="primary"
            size="large"
            fullWidth
            style={styles.activateButton}
            textStyle={{ color: colors.mintGreen }}
          />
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholder: {
    width: 40,
  },
  contentArea: {
    flex: 1,
    backgroundColor: colors.white,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  scrollContent: {
    paddingTop: 32,
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
    textAlign: 'center',
    marginBottom: 12,
  },
  successSubtitle: {
    fontSize: 14,
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 20,
  },
  bankCard: {
    backgroundColor: '#E8E4F7',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    marginBottom: 32,
  },
  bankIconContainer: {
    marginBottom: 12,
  },
  bankCardText: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
  },
  offerPriceSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
    marginBottom: 12,
  },
  sectionDescription: {
    fontSize: 14,
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
    lineHeight: 20,
  },
  dataInfoCard: {
    backgroundColor: '#F5F3FF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
  },
  dataInfoText: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
    marginBottom: 4,
  },
  dataInfoSubtext: {
    fontSize: 13,
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
  },
  priceDisplaySection: {
    alignItems: 'center',
    marginBottom: 32,
  },
  priceLabel: {
    fontSize: 14,
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
    marginBottom: 8,
  },
  priceDisplay: {
    fontSize: 64,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
    textAlign: 'center',
    padding: 0,
    minWidth: 100,
  },
  priceCurrency: {
    fontSize: 48,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
    marginTop: -16,
  },
  suggestedSection: {
    marginBottom: 32,
  },
  suggestedLabel: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Satoshi',
    color: colors.textPrimary,
    marginBottom: 12,
  },
  suggestedButtonsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  suggestedButton: {
    flex: 1,
    backgroundColor: '#E8E4F7',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  suggestedButtonActive: {
    backgroundColor: colors.indigoBlue,
    borderColor: colors.indigoBlue,
  },
  suggestedButtonText: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
  },
  suggestedButtonTextActive: {
    color: colors.white,
  },
  activateButton: {
    height: 56,
    borderRadius: 28,
  },
});

export default SetOfferPriceScreen;
