import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  ScrollView,
  Alert,
} from 'react-native';
import { useTheme } from '../theme/useTheme';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { StoredTransactionData } from '../slices/bankingSlice';
import { removeStoredTransaction, updateMonetization, updateBlockchainSubmission } from '../slices/bankingSlice';
import RNFS from 'react-native-fs'; // Still needed for file operations
import Toast from 'react-native-toast-message';
import { useWalletContext } from '../wallet/WalletProvider';
import PSD2BlockchainService from '../services/PSD2BlockchainService';

type SortField = 'date' | 'name' | 'size' | 'transactions';
type SortOrder = 'asc' | 'desc';
type FilterType = 'all' | 'account' | 'card' | 'combined';

const DataBrowserScreen: React.FC = () => {
  const { theme } = useTheme();
  const { colors } = theme;
  const dispatch = useAppDispatch();
  const { service: metaMaskService, isConnected } = useWalletContext();

  const storedData = useAppSelector((state) => state.banking.storedTransactionData);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortField, setSortField] = useState<SortField>('date');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [showMetadataModal, setShowMetadataModal] = useState(false);
  const [showDataModal, setShowDataModal] = useState(false);
  const [showMonetizationModal, setShowMonetizationModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<StoredTransactionData | null>(null);
  const [dataContent, setDataContent] = useState<any>(null);
  const [retryingBlockchain, setRetryingBlockchain] = useState<string | null>(null); // Track which item is being retried

  // Monetization state
  const [monetizationType, setMonetizationType] = useState<'monthly' | 'yearly' | 'one-time'>('one-time');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<'ETH' | 'USD'>('ETH');

  // Filter and sort data
  const filteredAndSortedData = useMemo(() => {
    let filtered = [...storedData];

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((item) => {
        const searchableText = [
          item.requestName,
          item.bankName,
          ...item.accountsMetadata.map(acc => acc.displayName || acc.name || ''),
          ...item.accountsMetadata.map(acc => acc.iban || ''),
          ...item.accountsMetadata.map(acc => acc.maskedPan || ''),
        ].join(' ').toLowerCase();

        return searchableText.includes(query);
      });
    }

    // Apply type filter
    if (filterType !== 'all') {
      filtered = filtered.filter((item) => item.accountType === filterType);
    }

    // Apply sorting
    filtered.sort((a, b) => {
      let compareResult = 0;

      switch (sortField) {
        case 'date':
          compareResult = new Date(a.requestedAt).getTime() - new Date(b.requestedAt).getTime();
          break;
        case 'name':
          compareResult = a.requestName.localeCompare(b.requestName);
          break;
        case 'size':
          compareResult = (a.fileSize || 0) - (b.fileSize || 0);
          break;
        case 'transactions':
          compareResult = a.totalTransactions - b.totalTransactions;
          break;
      }

      return sortOrder === 'asc' ? compareResult : -compareResult;
    });

    return filtered;
  }, [storedData, searchQuery, filterType, sortField, sortOrder]);

  const formatDate = (isoString: string) => {
    const date = new Date(isoString);
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return 'Unknown';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const formatDateRange = (from?: string, to?: string) => {
    if (!from || !to) return 'N/A';
    const fromDate = new Date(from).toLocaleDateString();
    const toDate = new Date(to).toLocaleDateString();
    return `${fromDate} - ${toDate}`;
  };

  const formatTransactionDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  const formatAmount = (amount: string, currency: string) => {
    const num = parseFloat(amount);
    const sign = num >= 0 ? '+' : '';
    return `${sign}${num.toFixed(2)} ${currency}`;
  };

  const handleViewMetadata = (item: StoredTransactionData) => {
    setSelectedItem(item);
    setShowMetadataModal(true);
  };

  const handleViewData = (item: StoredTransactionData) => {
    // Use data from Redux state instead of reading file
    setDataContent(item.data);
    setSelectedItem(item);
    setShowDataModal(true);
  };

  const handleDelete = (item: StoredTransactionData) => {
    Alert.alert(
      'Delete Data',
      `Are you sure you want to delete "${item.requestName}"? This will remove the data file and cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              // Delete file
              const fileExists = await RNFS.exists(item.filePath);
              if (fileExists) {
                await RNFS.unlink(item.filePath);
              }
              // Remove from Redux
              dispatch(removeStoredTransaction(item.id));
            } catch (error: any) {
              Alert.alert('Error', `Failed to delete: ${error.message}`);
            }
          },
        },
      ],
    );
  };

  const handleOpenMonetization = (item: StoredTransactionData) => {
    setSelectedItem(item);
    // Pre-fill existing monetization data if available
    if (item.monetizationEnabled) {
      setMonetizationType(item.monetizationType || 'one-time');
      setPrice(item.price?.toString() || '');
      setCurrency(item.currency || 'ETH');
    } else {
      // Reset to defaults
      setMonetizationType('one-time');
      setPrice('');
      setCurrency('ETH');
    }
    setShowMonetizationModal(true);
  };

  const handleSaveMonetization = async () => {
    if (!selectedItem) return;

    // Validate price
    const priceNum = parseFloat(price);
    if (isNaN(priceNum) || priceNum <= 0) {
      Alert.alert('Invalid Price', 'Please enter a valid price greater than 0');
      return;
    }

    try {
      // Update Redux state
      dispatch(
        updateMonetization({
          id: selectedItem.id,
          monetizationEnabled: true,
          monetizationType: monetizationType,
          price: priceNum,
          currency: currency,
        }),
      );

      // Update the JSON file to include monetization data
      const fileExists = await RNFS.exists(selectedItem.filePath);
      if (fileExists) {
        const fileContent = await RNFS.readFile(selectedItem.filePath, 'utf8');
        const jsonData = JSON.parse(fileContent);

        // Add monetization metadata
        jsonData.monetization = {
          enabled: true,
          type: monetizationType,
          price: priceNum,
          currency: currency,
          monetizedAt: new Date().toISOString(),
        };

        // Write updated content back to file
        await RNFS.writeFile(selectedItem.filePath, JSON.stringify(jsonData, null, 2), 'utf8');
      }

      setShowMonetizationModal(false);
      Toast.show({
        type: 'success',
        text1: 'Monetization Enabled!',
        text2: `Your data is now available for ${monetizationType === 'one-time' ? 'one-time purchase' : monetizationType === 'monthly' ? 'monthly subscription' : 'yearly subscription'} at ${priceNum} ${currency}`,
        visibilityTime: 4000,
        position: 'top',
        topOffset: 60,
      });
    } catch (error: any) {
      Alert.alert('Error', `Failed to save monetization settings: ${error.message}`);
    }
  };

  const handleRemoveMonetization = async () => {
    if (!selectedItem) return;

    try {
      // Update Redux state
      dispatch(
        updateMonetization({
          id: selectedItem.id,
          monetizationEnabled: false,
          monetizationType: null,
          price: 0,
          currency: 'ETH',
        }),
      );

      // Update the JSON file to remove monetization data
      const fileExists = await RNFS.exists(selectedItem.filePath);
      if (fileExists) {
        const fileContent = await RNFS.readFile(selectedItem.filePath, 'utf8');
        const jsonData = JSON.parse(fileContent);

        // Remove monetization metadata
        if (jsonData.monetization) {
          delete jsonData.monetization;
        }

        // Write updated content back to file
        await RNFS.writeFile(selectedItem.filePath, JSON.stringify(jsonData, null, 2), 'utf8');
      }

      setShowMonetizationModal(false);
      Toast.show({
        type: 'info',
        text1: 'Monetization Disabled',
        text2: 'This data is no longer available for sale',
        visibilityTime: 3000,
        position: 'top',
        topOffset: 60,
      });
    } catch (error: any) {
      Alert.alert('Error', `Failed to remove monetization: ${error.message}`);
    }
  };

  const handleRetryBlockchain = async (item: StoredTransactionData) => {
    if (!metaMaskService) {
      Toast.show({
        type: 'error',
        text1: 'MetaMask Not Connected',
        text2: 'Please reconnect your MetaMask wallet to submit data to blockchain.',
        visibilityTime: 4000,
        position: 'top',
        topOffset: 60,
      });
      return;
    }

    // Check if can submit
    const { canSubmit, reason } = PSD2BlockchainService.canSubmitToBlockchain(item);
    if (!canSubmit) {
      Toast.show({
        type: 'info',
        text1: 'Cannot Submit',
        text2: reason || 'This data cannot be submitted to blockchain.',
        visibilityTime: 4000,
        position: 'top',
        topOffset: 60,
      });
      return;
    }

    setRetryingBlockchain(item.id);

    try {
      // Ensure WalletConnect session is active
      if (!metaMaskService.isConnected()) {
        console.log('[DataBrowser] No active session - reconnecting...');
        try {
          await metaMaskService.connect();
          console.log('[DataBrowser] Reconnected successfully');
        } catch (connectError: any) {
          throw new Error(`Failed to reconnect: ${connectError.message || 'Unknown error'}`);
        }
      }

      // Verify session is now active
      if (!metaMaskService.isConnected()) {
        throw new Error('Failed to establish active wallet session');
      }

      const result = await PSD2BlockchainService.retryBlockchainSubmission(item, metaMaskService);

      if (result.success) {
        // Update Redux with success
        dispatch(
          updateBlockchainSubmission({
            id: item.id,
            blockchainSubmitted: true,
            blockchainError: '',
            blockchainTransactionHash: result.transactionHash,
            blockchainSubmittedAt: new Date().toISOString(),
          }),
        );

        Toast.show({
          type: 'success',
          text1: 'Blockchain Submission Successful!',
          text2: `Transaction hash: ${result.transactionHash?.slice(0, 10)}...`,
          visibilityTime: 4000,
          position: 'top',
          topOffset: 60,
        });
      } else {
        // Update Redux with failure
        dispatch(
          updateBlockchainSubmission({
            id: item.id,
            blockchainSubmitted: false,
            blockchainError: result.error || 'Unknown error',
          }),
        );

        Toast.show({
          type: 'error',
          text1: 'Blockchain Submission Failed',
          text2: result.error || 'Unknown error occurred',
          visibilityTime: 4000,
          position: 'top',
          topOffset: 60,
        });
      }
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Error',
        text2: error.message || 'Failed to retry blockchain submission',
        visibilityTime: 4000,
        position: 'top',
        topOffset: 60,
      });
    } finally {
      setRetryingBlockchain(null);
    }
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const renderItem = ({ item }: { item: StoredTransactionData }) => {
    const accountNames = item.accountsMetadata
      .map(acc => acc.displayName || acc.name || 'Account')
      .join(', ');

    return (
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderLeft}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              {item.requestName}
            </Text>
            <Text style={[styles.cardSubtitle, { color: colors.textSecondary }]}>
              {item.bankName}
            </Text>
          </View>
          <View style={[styles.typeBadge, {
            backgroundColor: item.accountType === 'combined' ? colors.primary + '20' : colors.success + '20'
          }]}>
            <Text style={[styles.typeBadgeText, {
              color: item.accountType === 'combined' ? colors.primary : colors.success
            }]}>
              {item.accountType === 'combined' ? `${item.accountsMetadata.length} accounts` : item.accountType}
            </Text>
          </View>
        </View>

        <View style={styles.cardDetails}>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Accounts:</Text>
            <Text style={[styles.detailValue, { color: colors.text }]} numberOfLines={1}>
              {accountNames}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Date Range:</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>
              {formatDateRange(item.dateFrom, item.dateTo)}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Requested:</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>
              {formatDate(item.requestedAt)}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Transactions:</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>
              {item.totalTransactions}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>File Size:</Text>
            <Text style={[styles.detailValue, { color: colors.text }]}>
              {formatFileSize(item.fileSize)}
            </Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>Blockchain:</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View
                style={[
                  styles.blockchainStatusBadge,
                  {
                    backgroundColor: item.blockchainSubmitted
                      ? colors.success + '20'
                      : item.blockchainError
                      ? colors.error + '20'
                      : colors.textSecondary + '20',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.blockchainStatusText,
                    {
                      color: item.blockchainSubmitted
                        ? colors.success
                        : item.blockchainError
                        ? colors.error
                        : colors.textSecondary,
                    },
                  ]}
                >
                  {item.blockchainSubmitted
                    ? '✓ Submitted'
                    : item.blockchainError
                    ? '✗ Failed'
                    : '○ Not Submitted'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: colors.primary }]}
            onPress={() => handleViewMetadata(item)}
          >
            <Text style={styles.actionButtonText}>Metadata</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: colors.primary }]}
            onPress={() => handleViewData(item)}
          >
            <Text style={styles.actionButtonText}>View Data</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.actionButton, {
              backgroundColor: item.monetizationEnabled ? colors.success : '#9333EA'
            }]}
            onPress={() => handleOpenMonetization(item)}
          >
            <Text style={styles.actionButtonText}>
              {item.monetizationEnabled ? '$ Active' : 'Monetize'}
            </Text>
          </TouchableOpacity>
          {!item.blockchainSubmitted && (
            <TouchableOpacity
              style={[styles.actionButton, {
                backgroundColor: retryingBlockchain === item.id ? colors.textSecondary : '#F59E0B'
              }]}
              onPress={() => handleRetryBlockchain(item)}
              disabled={retryingBlockchain === item.id}
            >
              <Text style={styles.actionButtonText}>
                {retryingBlockchain === item.id ? 'Submitting...' : 'Blockchain'}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.actionButton, { backgroundColor: colors.error }]}
            onPress={() => handleDelete(item)}
          >
            <Text style={styles.actionButtonText}>Delete</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <TextInput
          style={[styles.searchInput, { backgroundColor: colors.surface, color: colors.text }]}
          placeholder="Search by account, IBAN, bank..."
          placeholderTextColor={colors.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Filters and Sort */}
      <View style={styles.controlsContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <TouchableOpacity
            style={[styles.filterChip, {
              backgroundColor: filterType === 'all' ? colors.primary : colors.surface
            }]}
            onPress={() => setFilterType('all')}
          >
            <Text style={[styles.filterChipText, {
              color: filterType === 'all' ? '#fff' : colors.text
            }]}>
              All ({storedData.length})
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, {
              backgroundColor: filterType === 'account' ? colors.primary : colors.surface
            }]}
            onPress={() => setFilterType('account')}
          >
            <Text style={[styles.filterChipText, {
              color: filterType === 'account' ? '#fff' : colors.text
            }]}>
              Bank Accounts
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, {
              backgroundColor: filterType === 'card' ? colors.primary : colors.surface
            }]}
            onPress={() => setFilterType('card')}
          >
            <Text style={[styles.filterChipText, {
              color: filterType === 'card' ? '#fff' : colors.text
            }]}>
              Cards
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterChip, {
              backgroundColor: filterType === 'combined' ? colors.primary : colors.surface
            }]}
            onPress={() => setFilterType('combined')}
          >
            <Text style={[styles.filterChipText, {
              color: filterType === 'combined' ? '#fff' : colors.text
            }]}>
              Combined
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      <View style={styles.sortContainer}>
        <Text style={[styles.sortLabel, { color: colors.textSecondary }]}>Sort by:</Text>
        <TouchableOpacity style={styles.sortButton} onPress={() => toggleSort('date')}>
          <Text style={[styles.sortButtonText, { color: sortField === 'date' ? colors.primary : colors.text }]}>
            Date {sortField === 'date' && (sortOrder === 'asc' ? '↑' : '↓')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.sortButton} onPress={() => toggleSort('name')}>
          <Text style={[styles.sortButtonText, { color: sortField === 'name' ? colors.primary : colors.text }]}>
            Name {sortField === 'name' && (sortOrder === 'asc' ? '↑' : '↓')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.sortButton} onPress={() => toggleSort('transactions')}>
          <Text style={[styles.sortButtonText, { color: sortField === 'transactions' ? colors.primary : colors.text }]}>
            Count {sortField === 'transactions' && (sortOrder === 'asc' ? '↑' : '↓')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.sortButton} onPress={() => toggleSort('size')}>
          <Text style={[styles.sortButtonText, { color: sortField === 'size' ? colors.primary : colors.text }]}>
            Size {sortField === 'size' && (sortOrder === 'asc' ? '↑' : '↓')}
          </Text>
        </TouchableOpacity>
      </View>

      {/* List */}
      {filteredAndSortedData.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyIcon]}>📭</Text>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            No Data Found
          </Text>
          <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
            {searchQuery || filterType !== 'all'
              ? 'Try adjusting your filters'
              : 'Download transaction data to see it here'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredAndSortedData}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
        />
      )}

      {/* Metadata Modal */}
      <Modal
        visible={showMetadataModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMetadataModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Metadata Details</Text>
              <TouchableOpacity onPress={() => setShowMetadataModal(false)}>
                <Text style={[styles.closeButton, { color: colors.primary }]}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              {selectedItem && (
                <>
                  <MetadataField label="Request Name" value={selectedItem.requestName} colors={colors} />
                  <MetadataField label="Request ID" value={selectedItem.id} colors={colors} />
                  <MetadataField label="Bank" value={selectedItem.bankName} colors={colors} />
                  <MetadataField label="Type" value={selectedItem.accountType} colors={colors} />
                  <MetadataField label="Requested At" value={formatDate(selectedItem.requestedAt)} colors={colors} />
                  <MetadataField label="Date Range" value={formatDateRange(selectedItem.dateFrom, selectedItem.dateTo)} colors={colors} />
                  <MetadataField label="Total Transactions" value={selectedItem.totalTransactions.toString()} colors={colors} />
                  <MetadataField label="File Name" value={selectedItem.fileName} colors={colors} />
                  <MetadataField label="File Size" value={formatFileSize(selectedItem.fileSize)} colors={colors} />
                  <MetadataField label="File Path" value={selectedItem.filePath} colors={colors} />
                  <MetadataField label="Status" value={selectedItem.status} colors={colors} />

                  <Text style={[styles.sectionTitle, { color: colors.text }]}>Accounts</Text>
                  {selectedItem.accountsMetadata.map((acc, idx) => (
                    <View key={idx} style={[styles.accountMetadata, { backgroundColor: colors.background }]}>
                      <MetadataField label="Display Name" value={acc.displayName || acc.name || 'N/A'} colors={colors} compact />
                      {acc.iban && <MetadataField label="IBAN" value={acc.iban} colors={colors} compact />}
                      {acc.maskedPan && <MetadataField label="Card" value={acc.maskedPan} colors={colors} compact />}
                      <MetadataField label="Type" value={acc.type} colors={colors} compact />
                      {acc.currency && <MetadataField label="Currency" value={acc.currency} colors={colors} compact />}
                    </View>
                  ))}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Data Modal */}
      <Modal
        visible={showDataModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDataModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Transaction Data</Text>
              <TouchableOpacity onPress={() => setShowDataModal(false)}>
                <Text style={[styles.closeButton, { color: colors.primary }]}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              {dataContent && renderTransactionData(dataContent, colors)}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Monetization Modal */}
      <Modal
        visible={showMonetizationModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMonetizationModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface, height: '70%' }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {selectedItem?.monetizationEnabled ? 'Update Monetization' : 'Monetize Data'}
              </Text>
              <TouchableOpacity onPress={() => setShowMonetizationModal(false)}>
                <Text style={[styles.closeButton, { color: colors.primary }]}>Close</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalBody}>
              {selectedItem && (
                <>
                  <Text style={[styles.monetizationInfoText, { color: colors.text }]}>
                    Data: {selectedItem.requestName}
                  </Text>
                  <Text style={[styles.monetizationSubText, { color: colors.textSecondary }]}>
                    {selectedItem.totalTransactions} transactions from {selectedItem.bankName}
                  </Text>

                  {/* Monetization Type Selection */}
                  <Text style={[styles.monetizationLabel, { color: colors.text }]}>
                    Monetization Type
                  </Text>
                  <View style={styles.monetizationTypeContainer}>
                    <TouchableOpacity
                      style={[
                        styles.monetizationTypeButton,
                        {
                          backgroundColor: monetizationType === 'one-time' ? colors.primary : colors.background,
                        },
                      ]}
                      onPress={() => setMonetizationType('one-time')}
                    >
                      <Text
                        style={[
                          styles.monetizationTypeText,
                          { color: monetizationType === 'one-time' ? '#fff' : colors.text },
                        ]}
                      >
                        One-Time Purchase
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.monetizationTypeButton,
                        {
                          backgroundColor: monetizationType === 'monthly' ? colors.primary : colors.background,
                        },
                      ]}
                      onPress={() => setMonetizationType('monthly')}
                    >
                      <Text
                        style={[
                          styles.monetizationTypeText,
                          { color: monetizationType === 'monthly' ? '#fff' : colors.text },
                        ]}
                      >
                        Monthly Subscription
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.monetizationTypeButton,
                        {
                          backgroundColor: monetizationType === 'yearly' ? colors.primary : colors.background,
                        },
                      ]}
                      onPress={() => setMonetizationType('yearly')}
                    >
                      <Text
                        style={[
                          styles.monetizationTypeText,
                          { color: monetizationType === 'yearly' ? '#fff' : colors.text },
                        ]}
                      >
                        Yearly Subscription
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Currency Selection */}
                  <Text style={[styles.monetizationLabel, { color: colors.text }]}>
                    Currency
                  </Text>
                  <View style={styles.currencyContainer}>
                    <TouchableOpacity
                      style={[
                        styles.currencyButton,
                        {
                          backgroundColor: currency === 'ETH' ? colors.primary : colors.background,
                        },
                      ]}
                      onPress={() => setCurrency('ETH')}
                    >
                      <Text
                        style={[
                          styles.currencyText,
                          { color: currency === 'ETH' ? '#fff' : colors.text },
                        ]}
                      >
                        ETH
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.currencyButton,
                        {
                          backgroundColor: currency === 'USD' ? colors.primary : colors.background,
                        },
                      ]}
                      onPress={() => setCurrency('USD')}
                    >
                      <Text
                        style={[
                          styles.currencyText,
                          { color: currency === 'USD' ? '#fff' : colors.text },
                        ]}
                      >
                        USD
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {/* Price Input */}
                  <Text style={[styles.monetizationLabel, { color: colors.text }]}>
                    Price
                  </Text>
                  <TextInput
                    style={[styles.priceInput, { backgroundColor: colors.background, color: colors.text }]}
                    placeholder={`Enter price in ${currency}`}
                    placeholderTextColor={colors.textSecondary}
                    value={price}
                    onChangeText={setPrice}
                    keyboardType="decimal-pad"
                  />

                  {/* Save Button */}
                  <TouchableOpacity
                    style={[styles.saveMonetizationButton, { backgroundColor: colors.primary }]}
                    onPress={handleSaveMonetization}
                  >
                    <Text style={styles.saveMonetizationButtonText}>
                      {selectedItem.monetizationEnabled ? 'Update Monetization' : 'Enable Monetization'}
                    </Text>
                  </TouchableOpacity>

                  {/* Remove Monetization Button (if already monetized) */}
                  {selectedItem.monetizationEnabled && (
                    <TouchableOpacity
                      style={[styles.removeMonetizationButton, { backgroundColor: colors.error }]}
                      onPress={handleRemoveMonetization}
                    >
                      <Text style={styles.removeMonetizationButtonText}>
                        Disable Monetization
                      </Text>
                    </TouchableOpacity>
                  )}
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const renderTransactionData = (data: any, colors: any) => {
  // Handle combined data with metadata wrapper
  if (data.metadata && data.accounts && Array.isArray(data.accounts)) {
    return data.accounts.map((accountData: any, index: number) => {
      const accountName = accountData.account?.name ||
                         accountData.account?.displayName ||
                         (accountData.account?.iban ? `Account ${accountData.account.iban}` : `Account ${index + 1}`);

      return (
        <View key={index} style={{ marginBottom: 24 }}>
          <Text style={[styles.accountSectionTitle, { color: colors.text }]}>
            {accountName}
          </Text>
          {accountData.dateRange && (
            <Text style={[styles.accountDateRange, { color: colors.textSecondary }]}>
              {accountData.dateRange.from} - {accountData.dateRange.to}
            </Text>
          )}
          {renderAccountTransactions(accountData, colors)}
        </View>
      );
    });
  }

  // Handle direct array (legacy format)
  if (Array.isArray(data)) {
    return data.map((accountData, index) => (
      <View key={index} style={{ marginBottom: 24 }}>
        <Text style={[styles.accountSectionTitle, { color: colors.text }]}>
          {accountData.accountName || `Account ${index + 1}`}
        </Text>
        {accountData.dateRange && (
          <Text style={[styles.accountDateRange, { color: colors.textSecondary }]}>
            {accountData.dateRange.from} - {accountData.dateRange.to}
          </Text>
        )}
        {renderAccountTransactions(accountData, colors)}
      </View>
    ));
  }

  // Handle single account data
  return renderAccountTransactions(data, colors);
};

const renderAccountTransactions = (accountData: any, colors: any) => {
  const transactions = accountData.transactions || accountData.cardTransactions;
  const balances = accountData.balances;
  const account = accountData.account || accountData.cardAccount;

  return (
    <>
      {/* Account Info */}
      {account && (
        <View style={[styles.infoSection, { backgroundColor: colors.background }]}>
          <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>Account</Text>
          <Text style={[styles.infoValue, { color: colors.text }]}>
            {account.iban || account.maskedPan || 'N/A'}
          </Text>
        </View>
      )}

      {/* Balances */}
      {balances && balances.length > 0 && (
        <View style={[styles.balanceSection, { backgroundColor: colors.background }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Balances</Text>
          {balances.map((balance: any, idx: number) => (
            <View key={idx} style={styles.balanceItem}>
              <Text style={[styles.balanceType, { color: colors.textSecondary }]}>
                {balance.balanceType}
              </Text>
              <Text style={[styles.balanceAmount, { color: colors.text }]}>
                {balance.balanceAmount.amount} {balance.balanceAmount.currency}
              </Text>
            </View>
          ))}
        </View>
      )}

      {/* Booked Transactions */}
      {transactions?.booked && transactions.booked.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 16 }]}>
            Booked Transactions ({transactions.booked.length})
          </Text>
          {transactions.booked.map((txn: any, idx: number) => (
            <TransactionCard key={idx} transaction={txn} colors={colors} />
          ))}
        </>
      )}

      {/* Pending Transactions */}
      {transactions?.pending && transactions.pending.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { color: colors.text, marginTop: 16 }]}>
            Pending Transactions ({transactions.pending.length})
          </Text>
          {transactions.pending.map((txn: any, idx: number) => (
            <TransactionCard key={idx} transaction={txn} colors={colors} isPending />
          ))}
        </>
      )}

      {/* No Transactions */}
      {(!transactions?.booked || transactions.booked.length === 0) &&
       (!transactions?.pending || transactions.pending.length === 0) && (
        <Text style={[styles.noTransactionsText, { color: colors.textSecondary }]}>
          No transactions found
        </Text>
      )}
    </>
  );
};

const TransactionCard: React.FC<{
  transaction: any;
  colors: any;
  isPending?: boolean;
}> = ({ transaction, colors, isPending }) => {
  const amount = parseFloat(transaction.transactionAmount.amount);
  const isPositive = amount >= 0;
  const amountColor = isPositive ? '#10B981' : '#EF4444';

  return (
    <View style={[styles.transactionCard, { backgroundColor: colors.background }]}>
      {isPending && (
        <View style={[styles.pendingBadge, { backgroundColor: colors.primary + '20' }]}>
          <Text style={[styles.pendingText, { color: colors.primary }]}>Pending</Text>
        </View>
      )}

      <View style={styles.transactionHeader}>
        <View style={styles.transactionLeft}>
          <Text style={[styles.transactionParty, { color: colors.text }]}>
            {transaction.creditorName || transaction.debtorName || 'Unknown'}
          </Text>
          {(transaction.creditorAccount?.iban || transaction.debtorAccount?.iban) && (
            <Text style={[styles.transactionAccount, { color: colors.textSecondary }]}>
              {transaction.creditorAccount?.iban || transaction.debtorAccount?.iban}
            </Text>
          )}
        </View>
        <Text style={[styles.transactionAmount, { color: amountColor }]}>
          {amount >= 0 ? '+' : ''}{amount.toFixed(2)} {transaction.transactionAmount.currency}
        </Text>
      </View>

      <View style={styles.transactionDetails}>
        {transaction.bookingDate && (
          <View style={styles.transactionDetailRow}>
            <Text style={[styles.transactionDetailLabel, { color: colors.textSecondary }]}>
              Date:
            </Text>
            <Text style={[styles.transactionDetailValue, { color: colors.text }]}>
              {new Date(transaction.bookingDate).toLocaleDateString()}
            </Text>
          </View>
        )}

        {transaction.valueDate && (
          <View style={styles.transactionDetailRow}>
            <Text style={[styles.transactionDetailLabel, { color: colors.textSecondary }]}>
              Value Date:
            </Text>
            <Text style={[styles.transactionDetailValue, { color: colors.text }]}>
              {new Date(transaction.valueDate).toLocaleDateString()}
            </Text>
          </View>
        )}

        {transaction.remittanceInformationUnstructured && (
          <View style={styles.transactionDetailRow}>
            <Text style={[styles.transactionDetailLabel, { color: colors.textSecondary }]}>
              Description:
            </Text>
            <Text style={[styles.transactionDetailValue, { color: colors.text }]}>
              {transaction.remittanceInformationUnstructured}
            </Text>
          </View>
        )}

        {transaction.additionalInformation && (
          <View style={styles.transactionDetailRow}>
            <Text style={[styles.transactionDetailLabel, { color: colors.textSecondary }]}>
              Additional Info:
            </Text>
            <Text style={[styles.transactionDetailValue, { color: colors.text }]}>
              {transaction.additionalInformation}
            </Text>
          </View>
        )}

        {transaction.transactionId && (
          <View style={styles.transactionDetailRow}>
            <Text style={[styles.transactionDetailLabel, { color: colors.textSecondary }]}>
              Transaction ID:
            </Text>
            <Text style={[styles.transactionDetailValue, { color: colors.text }]} numberOfLines={1}>
              {transaction.transactionId}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};

const MetadataField: React.FC<{
  label: string;
  value: string;
  colors: any;
  compact?: boolean;
}> = ({ label, value, colors, compact }) => (
  <View style={compact ? styles.metadataFieldCompact : styles.metadataField}>
    <Text style={[styles.metadataLabel, { color: colors.textSecondary }]}>{label}:</Text>
    <Text style={[styles.metadataValue, { color: colors.text }]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchContainer: {
    padding: 16,
    paddingBottom: 8,
  },
  searchInput: {
    height: 48,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  controlsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  filterChipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  sortContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  sortLabel: {
    fontSize: 14,
    marginRight: 12,
  },
  sortButton: {
    marginRight: 12,
  },
  sortButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  listContent: {
    padding: 16,
  },
  card: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  cardHeaderLeft: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 14,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  typeBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  cardDetails: {
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  detailLabel: {
    fontSize: 13,
    flex: 1,
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '500',
    flex: 2,
    textAlign: 'right',
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    height: '80%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.1)',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  closeButton: {
    fontSize: 16,
    fontWeight: '600',
  },
  modalBody: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  metadataField: {
    marginBottom: 16,
  },
  metadataFieldCompact: {
    marginBottom: 8,
  },
  metadataLabel: {
    fontSize: 12,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  metadataValue: {
    fontSize: 15,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 12,
  },
  accountMetadata: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  accountSectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  accountDateRange: {
    fontSize: 13,
    marginBottom: 12,
  },
  infoSection: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  infoLabel: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '500',
  },
  balanceSection: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 12,
  },
  balanceItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  balanceType: {
    fontSize: 13,
    textTransform: 'capitalize',
  },
  balanceAmount: {
    fontSize: 15,
    fontWeight: '600',
  },
  transactionCard: {
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    position: 'relative',
  },
  pendingBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pendingText: {
    fontSize: 10,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  transactionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  transactionLeft: {
    flex: 1,
    marginRight: 12,
  },
  transactionParty: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 3,
  },
  transactionAccount: {
    fontSize: 12,
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: '700',
  },
  transactionDetails: {
    gap: 6,
  },
  transactionDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  transactionDetailLabel: {
    fontSize: 12,
    width: 100,
  },
  transactionDetailValue: {
    fontSize: 12,
    flex: 1,
    fontWeight: '500',
  },
  noTransactionsText: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 24,
    fontStyle: 'italic',
  },
  monetizationInfoText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 6,
  },
  monetizationSubText: {
    fontSize: 14,
    marginBottom: 24,
  },
  monetizationLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 12,
  },
  monetizationTypeContainer: {
    gap: 10,
  },
  monetizationTypeButton: {
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  monetizationTypeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  currencyContainer: {
    flexDirection: 'row',
    gap: 10,
  },
  currencyButton: {
    flex: 1,
    padding: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  currencyText: {
    fontSize: 16,
    fontWeight: '700',
  },
  priceInput: {
    padding: 14,
    borderRadius: 10,
    fontSize: 16,
    fontWeight: '600',
  },
  saveMonetizationButton: {
    marginTop: 24,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveMonetizationButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  removeMonetizationButton: {
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  removeMonetizationButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  blockchainStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  blockchainStatusText: {
    fontSize: 12,
    fontWeight: '600',
  },
});

export default DataBrowserScreen;
