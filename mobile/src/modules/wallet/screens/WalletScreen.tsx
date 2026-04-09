import React from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../../core/navigation/RootNavigator';
import { AppHeader } from '../../../shared/components/ui/AppHeader';
import { TotalEarningsCard } from '../components/TotalEarningsCard';
import { EarningsCard } from '../components/EarningsCard';
import { WalletAddressChip } from '../components/WalletAddressChip';
import { SectionHeader } from '../../../shared/components/ui/SectionHeader';
import { dummyUser, dummyEarnings } from '../../../data/dummyData';
type WalletScreenNavigationProp = StackNavigationProp<RootStackParamList>;

const WalletScreen = () => {
  const navigation = useNavigation<WalletScreenNavigationProp>();
  const totalEarnings = dummyUser.balance; // Using balance as total earnings for now

  const handleCopyAddress = () => {
    // In a real app, this would copy to clipboard
    console.log('Copy wallet address:', dummyUser.walletAddress);
  };

  const handleViewOnExplorer = () => {
    // In a real app, this would open block explorer
    console.log('View on explorer');
  };

  const handleSeeAllTransactions = () => {
    // Navigate to all transactions screen
    console.log('See all transactions');
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title="Wallet"
        onNotificationPress={() => navigation.navigate('Notifications')}
        onProfilePress={() => navigation.navigate('Profile')}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.walletSection}>
          <TotalEarningsCard
            amount={totalEarnings}
          />

          <View style={styles.addressSection}>
            <Text style={styles.addressLabel}>Wallet Address</Text>
            <WalletAddressChip
              address={dummyUser.walletAddress}
              onCopy={handleCopyAddress}
            />
            <TouchableOpacity
              style={styles.explorerButton}
              onPress={handleViewOnExplorer}
            >
              <Text style={styles.explorerButtonText}>View on Explorer →</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.earningsSection}>
          <SectionHeader
            title="Recent Earnings"
            actionLabel="See All"
            onAction={handleSeeAllTransactions}
          />

          <View style={styles.earningsList}>
            {dummyEarnings.map((earning) => (
              <View key={earning.id} style={styles.earningCard}>
                <EarningsCard
                  title={earning.title}
                  amount={earning.amount}
                  company={earning.company}
                  date={earning.date}
                />
              </View>
            ))}
          </View>
        </View>

        <View style={styles.actionsSection}>
          <TouchableOpacity style={styles.actionButton}>
            <Text style={styles.actionButtonText}>Withdraw Funds</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionButton, styles.secondaryButton]}>
            <Text style={[styles.actionButtonText, styles.secondaryButtonText]}>
              View Statistics
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F7FE',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  walletSection: {
    paddingHorizontal: 20,
    marginTop: 20,
  },
  addressSection: {
    marginTop: 24,
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
  },
  addressLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B5FA4',
    marginBottom: 12,
  },
  explorerButton: {
    marginTop: 16,
    alignSelf: 'flex-start',
  },
  explorerButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#5B3FE4',
  },
  earningsSection: {
    marginTop: 30,
    paddingHorizontal: 20,
  },
  earningsList: {
    marginTop: 16,
  },
  earningCard: {
    marginBottom: 12,
  },
  actionsSection: {
    paddingHorizontal: 20,
    marginTop: 30,
  },
  actionButton: {
    padding: 16,
    backgroundColor: '#5B3FE4',
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#5B3FE4',
  },
  secondaryButtonText: {
    color: '#5B3FE4',
  },
});

export default WalletScreen;
