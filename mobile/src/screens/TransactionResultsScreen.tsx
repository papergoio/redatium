import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useRoute, useNavigation, RouteProp } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { useTheme } from '../theme/useTheme';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { removeStoredTransaction } from '../slices/bankingSlice';
import { RootStackParamList } from '../navigation/RootNavigator';

type RoutePropType = RouteProp<RootStackParamList, 'TransactionResults'>;
type NavigationProp = StackNavigationProp<RootStackParamList, 'TransactionResults'>;

const TransactionResultsScreen: React.FC = () => {
  const route = useRoute<RoutePropType>();
  const navigation = useNavigation<NavigationProp>();
  const { theme } = useTheme();
  const { colors } = theme;
  const dispatch = useAppDispatch();

  const { dataId } = route.params;
  const transactionData = useAppSelector((state) =>
    state.banking.storedTransactionData.find((data) => data.id === dataId),
  );

  if (!transactionData) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.errorContainer}>
          <Text style={[styles.errorText, { color: colors.error }]}>
            Transaction data not found
          </Text>
          <TouchableOpacity
            style={[styles.button, { backgroundColor: colors.primary }]}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.buttonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const { data, dateFrom, dateTo, requestedAt, accountType } = transactionData;
  const bookedTransactions = data.transactions.booked || [];
  const pendingTransactions = data.transactions.pending || [];
  const totalTransactions = bookedTransactions.length + pendingTransactions.length;

  const handleDeleteData = () => {
    Alert.alert(
      'Delete Transaction Data',
      'Are you sure you want to delete this transaction data? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            dispatch(removeStoredTransaction(dataId));
            navigation.goBack();
          },
        },
      ],
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView style={styles.scrollView}>
        {/* Summary */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Transaction Summary
          </Text>
          <View style={[styles.summaryCard, { backgroundColor: colors.surface }]}>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                Account Type
              </Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>
                {accountType === 'card' ? 'Card Account' : 'Bank Account'}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                Date Range
              </Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>
                {dateFrom} to {dateTo}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                Total Transactions
              </Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>
                {totalTransactions}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>
                Requested
              </Text>
              <Text style={[styles.summaryValue, { color: colors.text }]}>
                {new Date(requestedAt).toLocaleString()}
              </Text>
            </View>
          </View>
        </View>

        {/* Booked Transactions */}
        {bookedTransactions.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Booked Transactions ({bookedTransactions.length})
            </Text>
            {bookedTransactions.slice(0, 10).map((transaction, index) => (
              <View
                key={transaction.transactionId || index}
                style={[styles.transactionCard, { backgroundColor: colors.surface }]}
              >
                <View style={styles.transactionHeader}>
                  <Text style={[styles.transactionDate, { color: colors.textSecondary }]}>
                    {transaction.bookingDate || transaction.valueDate || 'N/A'}
                  </Text>
                  <Text
                    style={[
                      styles.transactionAmount,
                      {
                        color:
                          parseFloat(transaction.transactionAmount.amount) >= 0
                            ? colors.success
                            : colors.error,
                      },
                    ]}
                  >
                    {parseFloat(transaction.transactionAmount.amount) >= 0 ? '+' : ''}
                    {transaction.transactionAmount.amount} {transaction.transactionAmount.currency}
                  </Text>
                </View>
                {transaction.remittanceInformationUnstructured && (
                  <Text style={[styles.transactionDescription, { color: colors.text }]}>
                    {transaction.remittanceInformationUnstructured}
                  </Text>
                )}
                {transaction.creditorName && (
                  <Text style={[styles.transactionParty, { color: colors.textSecondary }]}>
                    To: {transaction.creditorName}
                  </Text>
                )}
                {transaction.debtorName && (
                  <Text style={[styles.transactionParty, { color: colors.textSecondary }]}>
                    From: {transaction.debtorName}
                  </Text>
                )}
              </View>
            ))}
            {bookedTransactions.length > 10 && (
              <Text style={[styles.moreText, { color: colors.textSecondary }]}>
                + {bookedTransactions.length - 10} more transactions
              </Text>
            )}
          </View>
        )}

        {/* Pending Transactions */}
        {pendingTransactions.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Pending Transactions ({pendingTransactions.length})
            </Text>
            {pendingTransactions.slice(0, 5).map((transaction, index) => (
              <View
                key={transaction.transactionId || index}
                style={[styles.transactionCard, { backgroundColor: colors.surface }]}
              >
                <View style={styles.transactionHeader}>
                  <Text style={[styles.transactionDate, { color: colors.textSecondary }]}>
                    {transaction.bookingDate || transaction.valueDate || 'Pending'}
                  </Text>
                  <Text style={[styles.transactionAmount, { color: colors.text }]}>
                    {transaction.transactionAmount.amount} {transaction.transactionAmount.currency}
                  </Text>
                </View>
                {transaction.remittanceInformationUnstructured && (
                  <Text style={[styles.transactionDescription, { color: colors.text }]}>
                    {transaction.remittanceInformationUnstructured}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}

        {/* Actions */}
        <View style={styles.section}>
          <TouchableOpacity
            style={[styles.deleteButton, { backgroundColor: colors.error }]}
            onPress={handleDeleteData}
          >
            <Text style={styles.deleteButtonText}>🗑️ Delete Transaction Data</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  summaryCard: {
    padding: 16,
    borderRadius: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  summaryLabel: {
    fontSize: 14,
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '600',
  },
  transactionCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  transactionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  transactionDate: {
    fontSize: 12,
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: '600',
  },
  transactionDescription: {
    fontSize: 14,
    marginBottom: 4,
  },
  transactionParty: {
    fontSize: 12,
  },
  moreText: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    fontStyle: 'italic',
  },
  deleteButton: {
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  errorContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  errorText: {
    fontSize: 18,
    marginBottom: 24,
  },
  button: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default TransactionResultsScreen;
