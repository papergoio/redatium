import React, {useState} from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Switch,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useNavigation, useRoute, RouteProp} from '@react-navigation/native';
import {StackNavigationProp} from '@react-navigation/stack';
import {RootStackParamList} from '../../../core/navigation/RootNavigator';
import {colors} from '../../../theme/palette';
import {
  Notification as NotificationIcon,
  UserAvatar as UserIcon,
} from '../../../assets/icons';
import {connectionDetails, availableDataSources} from '../../../data/dummyData';
import {Button} from '../../../shared';

type DataSourceSuccessRouteProp = RouteProp<
  RootStackParamList,
  'DataSourceSuccess'
>;
type DataSourceSuccessNavigationProp = StackNavigationProp<
  RootStackParamList,
  'DataSourceSuccess'
>;

interface DataTypeState {
  id: string;
  name: string;
  enabled: boolean;
  offerPrice: number;
  suggestedPrices: number[];
}

const DataSourceSuccessScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DataSourceSuccessNavigationProp>();
  const route = useRoute<DataSourceSuccessRouteProp>();
  const {sourceId} = route.params;

  const source = availableDataSources.find(s => s.id === sourceId);
  const details = connectionDetails[sourceId];

  const [dataTypes, setDataTypes] = useState<DataTypeState[]>(
    details?.dataTypes.map(dt => ({
      ...dt,
      offerPrice: 0,
    })) || []
  );

  if (!source || !details) {
    return null;
  }

  const toggleDataType = (id: string) => {
    setDataTypes(prev =>
      prev.map(dt => (dt.id === id ? {...dt, enabled: !dt.enabled} : dt))
    );
  };

  const setOfferPrice = (id: string, price: number) => {
    setDataTypes(prev =>
      prev.map(dt => (dt.id === id ? {...dt, offerPrice: price} : dt))
    );
  };

  const handleActivate = () => {
    // Navigate back to data wallet detail
    navigation.navigate('DataWalletDetail', {type: 'banking'});
  };

  const totalOfferPrice = dataTypes
    .filter(dt => dt.enabled)
    .reduce((sum, dt) => sum + dt.offerPrice, 0);

  return (
    <View style={styles.container}>
      {/* Purple Header */}
      <View style={[styles.header, {paddingTop: insets.top}]}>
        <View style={styles.headerContent}>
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
          {/* Source Icon */}
          <View style={styles.sourceIconContainer}>
            <View style={styles.sourceIcon}>
              <Text style={styles.sourceIconText}>{source.name[0]}</Text>
            </View>
          </View>

          {/* Success Message */}
          <Text style={styles.successTitle}>
            {source.name} Connected Successfully!
          </Text>
          <Text style={styles.successSubtitle}>
            Your {source.name} account is now securely linked to your Data
            Wallet.
          </Text>

          {/* Connected Source Card */}
          <View style={styles.sourceCard}>
            <View style={styles.sourceCardIcon}>
              <Text style={styles.sourceCardIconText}>🏦</Text>
            </View>
            <Text style={styles.sourceCardName}>{source.name}</Text>
          </View>

          {/* Set Offer Price Section */}
          <Text style={styles.sectionTitle}>Set Your Offer Price</Text>
          <Text style={styles.sectionSubtitle}>
            Decide which data types you want to activate and how much you want
            to earn from each.
          </Text>

          {/* Data Types */}
          {dataTypes.map(dataType => (
            <View key={dataType.id} style={styles.dataTypeContainer}>
              <View style={styles.dataTypeHeader}>
                <Text style={styles.dataTypeName}>{dataType.name}</Text>
                <Switch
                  value={dataType.enabled}
                  onValueChange={() => toggleDataType(dataType.id)}
                  trackColor={{
                    false: colors.gray,
                    true: colors.indigoBlue,
                  }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {dataType.enabled && (
                <View style={styles.pricingSection}>
                  <View style={styles.offerPriceContainer}>
                    <Text style={styles.offerPriceLabel}>Offer price:</Text>
                    <Text style={styles.offerPriceValue}>
                      {dataType.offerPrice}¢
                    </Text>
                  </View>

                  <Text style={styles.suggestedLabel}>
                    Suggested Offer Price:
                  </Text>
                  <View style={styles.suggestedPricesContainer}>
                    {dataType.suggestedPrices.map(price => (
                      <Pressable
                        key={price}
                        style={[
                          styles.priceChip,
                          dataType.offerPrice === price &&
                            styles.priceChipActive,
                        ]}
                        onPress={() => setOfferPrice(dataType.id, price)}
                      >
                        <Text
                          style={[
                            styles.priceChipText,
                            dataType.offerPrice === price &&
                              styles.priceChipTextActive,
                          ]}
                        >
                          {price}¢
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </View>
          ))}

          {/* Activate Button */}
          <Button
            label="Activate"
            variant="primary"
            onPress={handleActivate}
            fullWidth
            style={styles.activateButton}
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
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
  sourceIconContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  sourceIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.lightLavender,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sourceIconText: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  successTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    textAlign: 'center',
    marginBottom: 12,
  },
  successSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    fontFamily: 'Satoshi',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 32,
  },
  sourceCard: {
    backgroundColor: colors.lightLavender,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    marginBottom: 32,
  },
  sourceCardIcon: {
    width: 48,
    height: 48,
    marginBottom: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sourceCardIconText: {
    fontSize: 32,
  },
  sourceCardName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    fontFamily: 'Satoshi',
    lineHeight: 20,
    marginBottom: 24,
  },
  dataTypeContainer: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
    padding: 16,
    marginBottom: 16,
  },
  dataTypeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dataTypeName: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  pricingSection: {
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.lavenderBorder,
  },
  offerPriceContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  offerPriceLabel: {
    fontSize: 14,
    color: colors.textSecondary,
    fontFamily: 'Satoshi',
    marginBottom: 8,
  },
  offerPriceValue: {
    fontSize: 48,
    fontWeight: '700',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  suggestedLabel: {
    fontSize: 14,
    color: colors.textSecondary,
    fontFamily: 'Satoshi',
    marginBottom: 12,
  },
  suggestedPricesContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  priceChip: {
    flex: 1,
    backgroundColor: colors.lightLavender,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  priceChipActive: {
    backgroundColor: colors.indigoBlue,
  },
  priceChipText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
  priceChipTextActive: {
    color: '#FFFFFF',
  },
  activateButton: {
    marginTop: 24,
    height: 56,
    borderRadius: 28,
  },
});

export default DataSourceSuccessScreen;
