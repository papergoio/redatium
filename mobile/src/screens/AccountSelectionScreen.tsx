import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Modal,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  selectBank,
  fetchAccountsStart,
  fetchAccountsSuccess,
  fetchAccountsFailure,
  fetchCardAccountsStart,
  fetchCardAccountsSuccess,
  fetchCardAccountsFailure,
  fetchTransactionsStart,
  fetchTransactionsSuccess,
  fetchTransactionsFailure,
  updateBlockchainSubmission,
} from '../slices/bankingSlice';
import nbgService, { NBGService, NBGAccount, NBGCardAccount } from '../services/nbgService';
import { useWalletContext } from '../wallet/WalletProvider';
import BlockchainService from '../services/BlockchainService';
import PSD2BlockchainService from '../services/PSD2BlockchainService';
import { RootStackParamList } from '../navigation/RootNavigator';
import RNFS from 'react-native-fs';
import { Button, SectionHeader, CompanyLogo, BankAccountCard } from '../shared';
import { colors, typography } from '../theme/palette';
import { Undo as BackIcon } from '../assets/icons';

type NavigationProp = StackNavigationProp<RootStackParamList, 'AccountSelection'>;
type DatePeriod = 'last30days' | 'last3months' | 'last6months' | 'last12months';

const AccountSelectionScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp>();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const { service: metaMaskService, isConnected } = useWalletContext();

  const {
    connectedBanks,
    selectedBankId,
    accounts,
    cardAccounts,
    isLoadingAccounts,
    isLoadingCardAccounts,
    isLoadingTransactions,
    error,
  } = useAppSelector((state) => state.banking);

  // Get persisted wallet account to check if MetaMask is actually connected
  const persistedAccount = useAppSelector((state) => state.wallet.persist.account);

  const [refreshing, setRefreshing] = useState(false);
  const [showDateModal, setShowDateModal] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<DatePeriod>('last3months');
  const [configuringAccount, setConfiguringAccount] = useState<{
    account: NBGAccount | NBGCardAccount;
    isCard: boolean;
  } | null>(null);
  const [selectedAccounts, setSelectedAccounts] = useState<Array<{
    account: NBGAccount | NBGCardAccount;
    isCard: boolean;
    dateFrom: string;
    dateTo: string;
    period: DatePeriod;
  }>>([]);

  // Auto-select first connected bank if available
  useEffect(() => {
    if (connectedBanks.length > 0 && !selectedBankId) {
      dispatch(selectBank(connectedBanks[0].bankId));
    }
  }, [connectedBanks, selectedBankId, dispatch]);

  // Fetch accounts when bank is selected
  useEffect(() => {
    if (selectedBankId) {
      fetchAccountsForSelectedBank();
    }
  }, [selectedBankId]);

  const fetchAccountsForSelectedBank = async () => {
    if (!selectedBankId) return;

    const bank = connectedBanks.find((b) => b.bankId === selectedBankId);
    if (!bank) return;

    try {
      // Fetch accounts and card accounts in parallel using Promise.all
      dispatch(fetchAccountsStart());
      dispatch(fetchCardAccountsStart());

      const [accountsResponse, cardAccountsResponse] = await Promise.all([
        nbgService.getAccounts(bank.accessToken),
        nbgService.getCardAccounts(bank.accessToken).catch((error) => {
          // Card accounts might not be available, just log and continue
          console.log('Card accounts not available:', error.message);
          return { cardAccounts: [] };
        }),
      ]);

      dispatch(fetchAccountsSuccess(accountsResponse.accounts));
      dispatch(fetchCardAccountsSuccess(cardAccountsResponse.cardAccounts));
    } catch (error: any) {
      dispatch(fetchAccountsFailure(error.message));
      Alert.alert(
        'Error',
        `Failed to fetch accounts: ${error.message}`,
        [{ text: 'OK' }],
      );
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAccountsForSelectedBank();
    setRefreshing(false);
  };

  const handleConfigureAccount = (account: NBGAccount | NBGCardAccount, isCard: boolean) => {
    // Check if already configured
    const existing = selectedAccounts.find((item) => item.account.resourceId === account.resourceId);
    if (existing) {
      setSelectedPeriod(existing.period);
    } else {
      setSelectedPeriod('last3months');
    }
    setConfiguringAccount({ account, isCard });
    setShowDateModal(true);
  };

  const handleRemoveAccount = (accountId: string) => {
    setSelectedAccounts((prev) => prev.filter((item) => item.account.resourceId !== accountId));
  };

  const getAccountConfig = (accountId: string) => {
    return selectedAccounts.find((item) => item.account.resourceId === accountId);
  };

  const handleDownloadSelected = () => {
    if (selectedAccounts.length === 0) {
      Alert.alert('No Selection', 'Please configure at least one account to download transactions.');
      return;
    }

    const bank = connectedBanks.find((b) => b.bankId === selectedBankId);
    if (!bank) return;

    // Navigate to SetOfferPrice screen
    navigation.navigate('SetOfferPrice', {
      bankName: bank.bankName,
      bankId: bank.bankId,
      accountCount: selectedAccounts.length,
      onConfirm: handleConfirmDownload,
    });
  };

  const handleConfirmDateSelection = () => {
    if (!configuringAccount) return;

    const dateRange = NBGService.getDateRange(selectedPeriod);
    const { account, isCard } = configuringAccount;

    setSelectedAccounts((prev) => {
      // Remove existing config if present
      const filtered = prev.filter((item) => item.account.resourceId !== account.resourceId);
      // Add new config
      return [...filtered, {
        account,
        isCard,
        dateFrom: dateRange.dateFrom,
        dateTo: dateRange.dateTo,
        period: selectedPeriod,
      }];
    });

    setShowDateModal(false);
    setConfiguringAccount(null);
  };

  const handleConfirmDownload = async (price: number) => {
    if (selectedAccounts.length === 0 || !selectedBankId) return;

    const bank = connectedBanks.find((b) => b.bankId === selectedBankId);
    if (!bank) return;

    try {
      dispatch(fetchTransactionsStart());

      // Fetch transactions for all selected accounts in parallel using Promise.all
      const transactionPromises = selectedAccounts.map(async ({ account, isCard, dateFrom, dateTo }) => {
        try {
          let transactions: { booked?: any[]; pending?: any[] };
          let balances: any[] | undefined;

          if (isCard) {
            const cardResponse = await nbgService.getCardAccountTransactions(
              bank.accessToken,
              account.resourceId,
              {
                dateFrom: dateFrom,
                dateTo: dateTo,
                bookingStatus: 'booked',
              },
            );
            transactions = cardResponse.cardTransactions;
            balances = cardResponse.balances;
          } else {
            const accountResponse = await nbgService.getAccountTransactions(
              bank.accessToken,
              account.resourceId,
              {
                dateFrom: dateFrom,
                dateTo: dateTo,
                bookingStatus: 'booked',
              },
            );
            transactions = accountResponse.transactions;
            balances = accountResponse.balances;
          }

          // Add account info to each transaction for identification
          const accountInfo = {
            resourceId: account.resourceId,
            name: account.name,
            iban: 'iban' in account ? account.iban : undefined,
            maskedPan: 'maskedPan' in account ? account.maskedPan : undefined,
            type: isCard ? ('card' as const) : ('bank' as const),
          };

          return {
            account: accountInfo,
            dateRange: {
              from: dateFrom,
              to: dateTo,
            },
            transactions: transactions,
            balances: balances,
          };
        } catch (accountError: any) {
          console.error(`Error fetching transactions for account ${account.resourceId}:`, accountError);
          // Return null for failed accounts
          return null;
        }
      });

      const transactionResults = await Promise.all(transactionPromises);

      // Filter out null results and calculate total transaction count
      const allTransactionsData = transactionResults.filter((result) => result !== null) as Array<{
        account: {
          resourceId: string;
          name?: string;
          iban?: string;
          maskedPan?: string;
          type: 'bank' | 'card';
        };
        dateRange: {
          from: string;
          to: string;
        };
        transactions: {
          booked?: any[];
          pending?: any[];
        };
        balances?: any[];
      }>;

      let totalTransactionCount = 0;
      allTransactionsData.forEach((result) => {
        const transactionCount =
          (result.transactions.booked?.length || 0) +
          (result.transactions.pending?.length || 0);
        totalTransactionCount += transactionCount;
      });

      // Generate unique ID for this combined data
      const dataId = `${bank.bankId}-combined-${Date.now()}`;

      // Create combined data structure
      const combinedData = {
        metadata: {
          bankId: bank.bankId,
          bankName: bank.bankName,
          requestedAt: new Date().toISOString(),
          accountCount: selectedAccounts.length,
          totalTransactions: totalTransactionCount,
          note: 'Each account has its own date range - see dateRange field in each account object',
        },
        accounts: allTransactionsData,
        monetization: {
          enabled: true,
          type: 'one-time',
          price: price,
          currency: '¢',
          monetizedAt: new Date().toISOString(),
        },
      };

      // Store as JSON file in data/banking_data subdirectory
      const dataRootDir = `${RNFS.DocumentDirectoryPath}/data`;
      const bankingDataDir = `${dataRootDir}/banking_data`;

      // Create data directory if it doesn't exist
      const dataRootExists = await RNFS.exists(dataRootDir);
      if (!dataRootExists) {
        await RNFS.mkdir(dataRootDir);
      }

      // Create banking_data subdirectory if it doesn't exist
      const bankingDataExists = await RNFS.exists(bankingDataDir);
      if (!bankingDataExists) {
        await RNFS.mkdir(bankingDataDir);
      }

      const fileName = `transactions_combined_${dataId}.json`;
      const filePath = `${bankingDataDir}/${fileName}`;

      const fileContent = JSON.stringify(combinedData, null, 2);
      console.log('Writing transactions to file:', filePath);
      await RNFS.writeFile(filePath, fileContent, 'utf8');

      // Get file size
      const fileStats = await RNFS.stat(filePath);
      const fileSize = fileStats.size;

      // Build accountsMetadata array
      const accountsMetadata = selectedAccounts.map(({ account, isCard }) => ({
        resourceId: account.resourceId,
        displayName: account.displayName,
        name: account.name,
        iban: 'iban' in account ? account.iban : undefined,
        maskedPan: 'maskedPan' in account ? account.maskedPan : undefined,
        type: isCard ? ('card' as const) : ('bank' as const),
        currency: account.currency,
      }));

      // Build human-readable request name
      let requestName: string;
      if (selectedAccounts.length === 1) {
        const acc = selectedAccounts[0].account;
        requestName = `${acc.displayName || acc.name || 'Account'} Transactions`;
      } else {
        requestName = `Combined Transactions (${selectedAccounts.length} accounts)`;
      }

      const requestedAt = new Date().toISOString();

      // Save to Redux with enhanced metadata
      dispatch(
        fetchTransactionsSuccess({
          id: dataId,
          requestName,
          bankId: bank.bankId,
          bankName: bank.bankName,
          accountId: 'combined',
          accountType: 'combined',
          accountsMetadata,
          dataType: 'transactions',
          requestedAt,
          filePath,
          fileName,
          fileSize,
          totalTransactions: totalTransactionCount,
          status: 'completed',
          data: combinedData,
          monetizationEnabled: true,
          monetizationType: 'one-time',
          price: price,
          currency: '¢',
        }),
      );

      console.log('✅ [AccountSelection] Banking data saved successfully');

      // Navigate to DataWalletDetail screen BEFORE blockchain submission
      console.log('📱 [AccountSelection] Navigating to DataWalletDetail (banking)...');
      navigation.navigate('DataWalletDetail', { type: 'banking' });

      // Show toast that blockchain submission is happening
      Toast.show({
        type: 'info',
        text1: 'Submitting to Blockchain...',
        text2: 'Opening MetaMask to confirm transaction',
        position: 'top',
        visibilityTime: 4000,
        topOffset: 60,
      });

      // Submit metadata to blockchain
      // Use persisted account check instead of isConnected to avoid timing issues
      if (persistedAccount && metaMaskService) {
        // Set pending state BEFORE blockchain submission
        dispatch(
          updateBlockchainSubmission({
            id: dataId,
            blockchainPending: true,
          }),
        );

        try{
          // Ensure provider exists - reconnect if needed
          if (!metaMaskService.getEthersProvider()) {
            console.log('[AccountSelection] Provider not ready, reconnecting...');
            await metaMaskService.connect();
          }

          // Verify provider is now available
          if (!metaMaskService.getEthersProvider()) {
            throw new Error('Failed to establish provider connection');
          }

          // Create blockchain metadata payload
          const blockchainMetadata = {
            type: 'data-sharing-submit',
            dataId: dataId,
            bankId: bank.bankId,
            bankName: bank.bankName,
            accountCount: selectedAccounts.length,
            totalTransactions: totalTransactionCount,
            monetization: {
              enabled: true,
              type: 'one-time',
              price: price,
              currency: '¢',
            },
            timestamp: Math.floor(Date.now() / 1000),
          };

          // Submit to blockchain
          const result = await BlockchainService.storeRedatiumData(blockchainMetadata, {
            metaMaskService,
          });

          if (result.success) {
            // Update Redux with blockchain submission success
            dispatch(
              updateBlockchainSubmission({
                id: dataId,
                blockchainPending: false,
                blockchainSubmitted: true,
                blockchainError: '',
                blockchainTransactionHash: result.transactionHash,
                blockchainSubmittedAt: new Date().toISOString(),
              }),
            );
            console.log('PSD2 data metadata submitted to blockchain:', result.transactionHash);
          } else {
            // Update Redux with blockchain submission failure
            dispatch(
              updateBlockchainSubmission({
                id: dataId,
                blockchainPending: false,
                blockchainSubmitted: false,
                blockchainError: result.error || 'Unknown error',
              }),
            );
            console.error('Blockchain submission failed:', result.error);
            Toast.show({
              type: 'error',
              text1: 'Blockchain Submission Failed',
              text2: 'Data saved locally. You can retry blockchain submission later.',
              visibilityTime: 4000,
              position: 'top',
              topOffset: 60,
            });
          }
        } catch (blockchainError: any) {
          // Update Redux with blockchain submission error
          dispatch(
            updateBlockchainSubmission({
              id: dataId,
              blockchainPending: false,
              blockchainSubmitted: false,
              blockchainError: blockchainError.message || 'Unknown error',
            }),
          );
          console.error('Blockchain submission error:', blockchainError);
          Toast.show({
            type: 'error',
            text1: 'Blockchain Submission Error',
            text2: 'Data saved locally. You can retry blockchain submission later.',
            visibilityTime: 4000,
            position: 'top',
            topOffset: 60,
          });
        }
      } else {
        // MetaMask not connected - mark as not submitted
        dispatch(
          updateBlockchainSubmission({
            id: dataId,
            blockchainPending: false,
            blockchainSubmitted: false,
            blockchainError: 'MetaMask not connected',
          }),
        );
        Toast.show({
          type: 'error',
          text1: 'MetaMask Not Connected',
          text2: 'Please reconnect MetaMask to submit data to blockchain. You can retry later.',
          visibilityTime: 5000,
          position: 'top',
          topOffset: 60,
        });
      }

      // Show success toast (user is already on DataWalletDetail screen)
      Toast.show({
        type: 'success',
        text1: 'Download Complete!',
        text2: `Successfully downloaded ${totalTransactionCount} transaction${totalTransactionCount !== 1 ? 's' : ''} from ${selectedAccounts.length} account${selectedAccounts.length !== 1 ? 's' : ''}`,
        visibilityTime: 3000,
        position: 'top',
        topOffset: 60,
      });

      setSelectedAccounts([]);
    } catch (error: any) {
      dispatch(fetchTransactionsFailure(error.message));
      Alert.alert(
        'Error',
        `Failed to download transactions: ${error.message}`,
        [{ text: 'OK' }],
      );
    }
  };

  if (connectedBanks.length === 0) {
    return (
      <View style={styles.container}>
        {/* Purple Header */}
        <View style={[styles.header, { paddingTop: insets.top }]}>
          <View style={styles.headerContent}>
            <Pressable
              style={styles.backButton}
              onPress={() => navigation.navigate('DataWalletDetail', { type: 'banking' })}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <BackIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
            <Text style={styles.headerTitle}>Select Accounts</Text>
            <View style={styles.placeholder} />
          </View>
        </View>

        {/* White Content Area */}
        <View style={styles.contentArea}>
          <View style={styles.emptyState}>
            <CompanyLogo
              companyId="bank"
              size={80}
              fallbackColor={colors.indigoBlue}
            />
            <Text style={styles.emptyTitle}>
              No Connected Banks
            </Text>
            <Text style={styles.emptySubtitle}>
              Connect to a bank to access your accounts
            </Text>
            <Button
              label="Connect Bank"
              onPress={() => navigation.navigate('BankSelection')}
              variant="primary"
              size="large"
              style={styles.connectButton}
              textStyle={{ color: colors.mintGreen }}
            />
          </View>
        </View>
      </View>
    );
  }

  const isLoading = isLoadingAccounts || isLoadingCardAccounts;

  return (
    <View style={styles.container}>
      {/* Purple Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          <Pressable
            style={styles.backButton}
            onPress={() => navigation.navigate('DataWalletDetail', { type: 'banking' })}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <BackIcon width={24} height={24} fill="#FFFFFF" />
          </Pressable>
          <Text style={styles.headerTitle}>Select Accounts</Text>
          <View style={styles.placeholder} />
        </View>
      </View>

      {/* White Content Area */}
      <View style={styles.contentArea}>
        <ScrollView
          style={styles.scrollView}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.indigoBlue}
            />
          }
        >
        {/* Bank Info Card */}
        <View style={styles.bankInfoCard}>
          <CompanyLogo
            companyId="national-bank-of-greece"
            size={56}
            fallbackColor="#002D72"
          />
          <View style={styles.bankInfo}>
            <Text style={styles.bankName}>
              {connectedBanks.find((b) => b.bankId === selectedBankId)?.bankName || 'NBG'}
            </Text>
            <View style={styles.statusBadge}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>Connected</Text>
            </View>
          </View>
        </View>

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.indigoBlue} />
            <Text style={styles.loadingText}>
              Loading accounts...
            </Text>
          </View>
        ) : (
          <>
            {/* Bank Accounts */}
            {accounts.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Bank Accounts ({accounts.length})</Text>
                {accounts.map((account) => {
                  const config = getAccountConfig(account.resourceId);

                  return (
                    <BankAccountCard
                      key={account.resourceId}
                      accountName={account.displayName || account.name || account.product || 'Account'}
                      accountType={account.product}
                      accountNumber={account.iban}
                      ownerName={account.ownerName}
                      currency={account.currency}
                      status={account.status}
                      isSelected={!!config}
                      selectedPeriod={config?.period}
                      onSelectDateRange={() => handleConfigureAccount(account, false)}
                      onEdit={() => handleConfigureAccount(account, false)}
                      onRemove={() => handleRemoveAccount(account.resourceId)}
                      style={styles.accountCard}
                    />
                  );
                })}
              </View>
            )}

            {/* Card Accounts */}
            {cardAccounts.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Card Accounts ({cardAccounts.length})</Text>
                {cardAccounts.map((card) => {
                  const config = getAccountConfig(card.resourceId);

                  return (
                    <BankAccountCard
                      key={card.resourceId}
                      accountName={card.displayName || card.name || card.product || 'Card Account'}
                      accountType={card.product}
                      accountNumber={card.maskedPan ? `•••• •••• •••• ${card.maskedPan.slice(-4)}` : undefined}
                      ownerName={card.ownerName}
                      currency={card.currency}
                      status={card.status}
                      isSelected={!!config}
                      selectedPeriod={config?.period}
                      onSelectDateRange={() => handleConfigureAccount(card, true)}
                      onEdit={() => handleConfigureAccount(card, true)}
                      onRemove={() => handleRemoveAccount(card.resourceId)}
                      style={styles.accountCard}
                    />
                  );
                })}
              </View>
            )}

            {accounts.length === 0 && cardAccounts.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyIcon}>📭</Text>
                <Text style={styles.emptyTitle}>
                  No Accounts Found
                </Text>
                <Text style={styles.emptySubtitle}>
                  Pull down to refresh
                </Text>
              </View>
            )}
          </>
        )}
        </ScrollView>
      </View>

      {/* Download Selected Button */}
      {selectedAccounts.length > 0 && (
        <View style={styles.downloadBar}>
          <Text style={styles.selectionCount}>
            {selectedAccounts.length} account{selectedAccounts.length > 1 ? 's' : ''} selected
          </Text>
          <Button
            label={isLoadingTransactions ? 'Downloading...' : 'Download Transactions'}
            onPress={handleDownloadSelected}
            disabled={isLoadingTransactions}
            loading={isLoadingTransactions}
            variant="primary"
            size="medium"
            style={styles.downloadButton}
            textStyle={{ color: colors.mintGreen }}
          />
        </View>
      )}

      {/* Date Range Selection Modal */}
      <Modal
        visible={showDateModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDateModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>
              Select Date Range
            </Text>

            <Text style={styles.modalSubtitle}>
              {configuringAccount?.account.name || 'Account'}
            </Text>

            <View style={styles.periodOptions}>
              {[
                { value: 'last30days' as DatePeriod, label: 'Last 30 Days' },
                { value: 'last3months' as DatePeriod, label: 'Last 3 Months' },
                { value: 'last6months' as DatePeriod, label: 'Last 6 Months' },
                { value: 'last12months' as DatePeriod, label: 'Last 12 Months' },
              ].map((option) => (
                <Pressable
                  key={option.value}
                  style={[
                    styles.periodOption,
                    selectedPeriod === option.value && styles.periodOptionSelected,
                  ]}
                  onPress={() => setSelectedPeriod(option.value)}
                >
                  <Text
                    style={[
                      styles.periodOptionText,
                      selectedPeriod === option.value && styles.periodOptionTextSelected,
                    ]}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.modalActions}>
              <Button
                label="Cancel"
                onPress={() => {
                  setShowDateModal(false);
                  setConfiguringAccount(null);
                }}
                variant="ghost"
                size="medium"
                style={styles.modalButton}
              />
              <Button
                label={getAccountConfig(configuringAccount?.account.resourceId || '') ? 'Update' : 'Add'}
                onPress={handleConfirmDateSelection}
                variant="primary"
                size="medium"
                style={styles.modalButton}
                textStyle={{ color: colors.mintGreen }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.indigoBlue,
  },
  // Header styles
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
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'Satoshi',
    flex: 1,
    textAlign: 'center',
  },
  placeholder: {
    width: 40,
  },
  // Content area
  contentArea: {
    flex: 1,
    backgroundColor: colors.white,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  scrollView: {
    flex: 1,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.indigoBlue,
    paddingHorizontal: 20,
    paddingVertical: 12,
    marginTop: 8,
  },
  bankInfoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 16,
    padding: 20,
    borderRadius: 20,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.lavenderBorder,
  },
  bankInfo: {
    flex: 1,
  },
  bankName: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.textPrimary,
    marginBottom: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.mintGreen,
    marginRight: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
  },
  accountCard: {
    marginHorizontal: 20,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  loadingText: {
    fontSize: 14,
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
    marginTop: 12,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: 24,
  },
  connectButton: {
    minWidth: 200,
    height: 56,
    borderRadius: 28,
  },
  downloadBar: {
    backgroundColor: colors.white,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: colors.lavenderBorder,
  },
  selectionCount: {
    fontSize: 14,
    fontFamily: 'Satoshi',
    color: colors.textPrimary,
    marginBottom: 12,
    textAlign: 'center',
  },
  downloadButton: {
    width: '100%',
    height: 56,
    borderRadius: 28,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.white,
    borderRadius: 24,
    padding: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: 14,
    fontFamily: 'Satoshi',
    color: colors.textSecondary,
    marginBottom: 24,
    textAlign: 'center',
  },
  periodOptions: {
    marginBottom: 24,
  },
  periodOption: {
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 28,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: colors.lavenderBorder,
    backgroundColor: colors.white,
    alignItems: 'center',
  },
  periodOptionSelected: {
    backgroundColor: '#5139C4',
    borderColor: colors.indigoBlue,
  },
  periodOptionText: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Satoshi',
    color: colors.textPrimary,
  },
  periodOptionTextSelected: {
    color: colors.white,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    marginTop: 16,
    height: 56,
    borderRadius: 28,
  },
});

export default AccountSelectionScreen;
