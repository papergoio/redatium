/**
 * AppDataContext Usage Examples
 *
 * This file contains practical examples of how to use the AppDataContext
 * in different scenarios throughout the Redatium app.
 */

import React, { useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  Button,
  StyleSheet,
  Alert,
} from 'react-native';
import { useAppData } from './index';

// ============================================================================
// EXAMPLE 1: Display Wallet Information
// ============================================================================

export const WalletInfoExample = () => {
  const { walletAddress, walletBalance, isWalletConnected } = useAppData();

  if (!isWalletConnected) {
    return (
      <View style={styles.container}>
        <Text>Please connect your wallet</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Wallet Information</Text>
      <Text>Address: {walletAddress}</Text>
      <Text>Balance: {walletBalance} ETH</Text>
    </View>
  );
};

// ============================================================================
// EXAMPLE 2: Display Datasets with Pull-to-Refresh
// ============================================================================

export const DatasetListExample = () => {
  const {
    datasets,
    isLoadingDatasets,
    datasetsError,
    refreshDatasets,
  } = useAppData();

  if (datasetsError) {
    return (
      <View style={styles.container}>
        <Text style={styles.error}>Error: {datasetsError.message}</Text>
        <Button title="Retry" onPress={refreshDatasets} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>My Datasets ({datasets.length})</Text>
      <FlatList
        data={datasets}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.listItem}>
            <Text style={styles.itemTitle}>{item.name}</Text>
            <Text style={styles.itemSubtitle}>{item.description}</Text>
          </View>
        )}
        refreshing={isLoadingDatasets}
        onRefresh={refreshDatasets}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No datasets yet</Text>
        }
      />
    </View>
  );
};

// ============================================================================
// EXAMPLE 3: Create a New Dataset
// ============================================================================

export const CreateDatasetExample = () => {
  const { createDataset, refreshDatasets } = useAppData();
  const [isCreating, setIsCreating] = React.useState(false);

  const handleCreateDataset = async () => {
    setIsCreating(true);
    try {
      await createDataset({
        name: 'My Banking Data',
        description: 'Transaction history from 2024',
        datasetTypeId: 'banking-type-id',
        isPublic: false,
      });

      Alert.alert('Success', 'Dataset created successfully!');
      // Data is automatically refreshed by the context
    } catch (error) {
      Alert.alert('Error', 'Failed to create dataset');
      console.error(error);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <View style={styles.container}>
      <Button
        title={isCreating ? 'Creating...' : 'Create Dataset'}
        onPress={handleCreateDataset}
        disabled={isCreating}
      />
    </View>
  );
};

// ============================================================================
// EXAMPLE 4: Handle Data Sharing Requests
// ============================================================================

export const RequestsListExample = () => {
  const {
    requests,
    isLoadingRequests,
    requestsError,
    respondToRequest,
  } = useAppData();

  const handleApprove = async (requestId: string) => {
    try {
      await respondToRequest(requestId, 'approved');
      Alert.alert('Success', 'Request approved!');
    } catch (error) {
      Alert.alert('Error', 'Failed to approve request');
    }
  };

  const handleReject = async (requestId: string) => {
    try {
      await respondToRequest(requestId, 'rejected');
      Alert.alert('Success', 'Request rejected');
    } catch (error) {
      Alert.alert('Error', 'Failed to reject request');
    }
  };

  if (isLoadingRequests) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (requestsError) {
    return (
      <View style={styles.container}>
        <Text style={styles.error}>Error: {requestsError.message}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Data Sharing Requests ({requests.length})</Text>
      <FlatList
        data={requests}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.requestItem}>
            <Text style={styles.itemTitle}>Request from {item.requestorName}</Text>
            <Text style={styles.itemSubtitle}>{item.purpose}</Text>
            <Text>Dataset: {item.datasetName}</Text>
            <Text>Status: {item.status}</Text>
            <View style={styles.buttonRow}>
              <Button
                title="Approve"
                onPress={() => handleApprove(item.id)}
                color="green"
              />
              <Button
                title="Reject"
                onPress={() => handleReject(item.id)}
                color="red"
              />
            </View>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No pending requests</Text>
        }
      />
    </View>
  );
};

// ============================================================================
// EXAMPLE 5: Approve Multiple Requests
// ============================================================================

export const BulkApproveExample = () => {
  const { requests, approveMultipleRequests } = useAppData();
  const [isApproving, setIsApproving] = React.useState(false);

  const handleApproveAll = async () => {
    const pendingIds = requests
      .filter(r => r.status === 'pending')
      .map(r => r.id);

    if (pendingIds.length === 0) {
      Alert.alert('Info', 'No pending requests to approve');
      return;
    }

    setIsApproving(true);
    try {
      await approveMultipleRequests(pendingIds);
      Alert.alert('Success', `Approved ${pendingIds.length} requests!`);
    } catch (error) {
      Alert.alert('Error', 'Failed to approve all requests');
    } finally {
      setIsApproving(false);
    }
  };

  return (
    <View style={styles.container}>
      <Button
        title={isApproving ? 'Approving...' : 'Approve All Pending'}
        onPress={handleApproveAll}
        disabled={isApproving}
      />
    </View>
  );
};

// ============================================================================
// EXAMPLE 6: Display Recent Transactions
// ============================================================================

export const TransactionsExample = () => {
  const {
    transactions,
    isLoadingTransactions,
    transactionsError,
    refreshTransactions,
  } = useAppData();

  if (isLoadingTransactions) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (transactionsError) {
    return (
      <View style={styles.container}>
        <Text style={styles.error}>Error: {transactionsError.message}</Text>
        <Button title="Retry" onPress={refreshTransactions} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Recent Transactions ({transactions.length})</Text>
      <FlatList
        data={transactions}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.listItem}>
            <Text style={styles.itemTitle}>
              {item.amount} ¢ - {item.status}
            </Text>
            <Text style={styles.itemSubtitle}>
              From: {item.sellerName} → To: {item.buyerName}
            </Text>
            <Text style={styles.itemDate}>
              {new Date(item.createdAt).toLocaleDateString()}
            </Text>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No transactions yet</Text>
        }
      />
      <Button title="Refresh" onPress={refreshTransactions} />
    </View>
  );
};

// ============================================================================
// EXAMPLE 7: Complete Dashboard with All Data
// ============================================================================

export const DashboardExample = () => {
  const {
    walletAddress,
    walletBalance,
    isWalletConnected,
    datasets,
    requests,
    transactions,
    refreshAll,
  } = useAppData();

  useEffect(() => {
    // Load all data on mount
    refreshAll();
  }, []);

  if (!isWalletConnected) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Welcome to Redatium</Text>
        <Text>Please connect your wallet to continue</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Dashboard</Text>

      {/* Wallet Info */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Wallet</Text>
        <Text>Address: {walletAddress}</Text>
        <Text>Balance: {walletBalance} ETH</Text>
      </View>

      {/* Quick Stats */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Quick Stats</Text>
        <Text>Datasets: {datasets.length}</Text>
        <Text>Pending Requests: {requests.filter(r => r.status === 'pending').length}</Text>
        <Text>Recent Transactions: {transactions.length}</Text>
      </View>

      <Button title="Refresh All Data" onPress={refreshAll} />
    </View>
  );
};

// ============================================================================
// EXAMPLE 8: Conditional Rendering Based on Wallet Connection
// ============================================================================

export const ConditionalRenderExample = () => {
  const { isWalletConnected, walletAddress, datasets } = useAppData();

  return (
    <View style={styles.container}>
      {isWalletConnected ? (
        <>
          <Text style={styles.title}>Welcome Back!</Text>
          <Text>Wallet: {walletAddress}</Text>
          <Text>You have {datasets.length} datasets</Text>
        </>
      ) : (
        <>
          <Text style={styles.title}>Get Started</Text>
          <Text>Connect your wallet to access your data</Text>
        </>
      )}
    </View>
  );
};

// ============================================================================
// Styles
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#F8F7FE',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#3B23A6',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 8,
    color: '#3B23A6',
  },
  section: {
    marginBottom: 24,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  listItem: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    marginBottom: 8,
  },
  requestItem: {
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    marginBottom: 8,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  itemSubtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  itemDate: {
    fontSize: 12,
    color: '#999',
  },
  error: {
    color: 'red',
    fontSize: 16,
    marginBottom: 16,
  },
  emptyText: {
    textAlign: 'center',
    color: '#999',
    fontSize: 16,
    marginTop: 32,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 12,
  },
});

/**
 * NOTE: These are examples to demonstrate usage patterns.
 * In your actual app, you would integrate these patterns into your existing screens.
 */
