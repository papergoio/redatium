import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { StackNavigationProp } from '@react-navigation/stack';
import { RootStackParamList } from '../../../core/navigation/RootNavigator';
import { RedatiumHeader } from '../../../shared/components/navigation/RedatiumHeader';
import { ethers } from 'ethers';
import ChannelService, { ChannelInfo } from '../../../services/ChannelService';
import SignalRService from '../../../services/SignalRService';
import StateStorageService from '../../../services/StateStorageService';
import walletConnectService from '../../../wallet/WalletConnectService';
import stateChannelEngine, { ChannelState } from '../../../services/StateChannelEngine';
import chainWatcher from '../../../services/ChainWatcher';

type ChannelScreenNavigationProp = StackNavigationProp<RootStackParamList>;

/**
 * Per-channel progress tracked via engine events.
 */
interface ChannelProgress {
  chunksCompleted: number;
  totalChunks: number;
  buyerBalance: string;
  sellerBalance: string;
}

const ChannelScreen = () => {
  const navigation = useNavigation<ChannelScreenNavigationProp>();
  const [channels, setChannels] = useState<ChannelInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [channelProgress, setChannelProgress] = useState<Record<string, ChannelProgress>>({});

  const fetchData = useCallback(async () => {
    try {
      const [channelList, sellerPurchases] = await Promise.all([
        ChannelService.getMyChannels().catch(() => []),
        ChannelService.getMyPurchases().catch(() => []),
      ]);
      // Merge local state into channels for accurate balances
      for (const ch of channelList) {
        const localState = await StateStorageService.getLatestState(ch.channelId);
        if (localState && localState.turnNum > (ch.latestTurnNum || 0)) {
          ch.allocation0 = localState.allocation0 || ch.allocation0;
          ch.allocation1 = localState.allocation1 || ch.allocation1;
          ch.latestTurnNum = localState.turnNum;
        }
      }
      setChannels(channelList);
      setPurchases(sellerPurchases);
    } catch (err) {
      console.warn('[ChannelScreen] Failed to fetch data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Subscribe to engine events for chunk progress tracking
  useEffect(() => {
    const engine = stateChannelEngine;

    const updateProgress = (state: ChannelState) => {
      const channel = engine.getChannel();
      if (!state.channelId || !channel) return;
      setChannelProgress(prev => ({
        ...prev,
        [state.channelId]: {
          chunksCompleted: state.chunkIndex,
          totalChunks: channel.totalChunks,
          buyerBalance: state.buyerBalance,
          sellerBalance: state.sellerBalance,
        },
      }));
    };

    const onChunkSent = (data: { chunk: any; signedState: any }) => {
      updateProgress(data.signedState.state);
    };

    const onChunkReceived = (data: { chunk: any; ackState: any }) => {
      updateProgress(data.ackState.state);
    };

    const onPaymentAcked = (data: { ackState: any; isComplete: boolean }) => {
      updateProgress(data.ackState.state);
      if (data.isComplete) {
        fetchData();
      }
    };

    const onConcluded = () => {
      fetchData();
    };

    engine.on('chunkSent', onChunkSent);
    engine.on('chunkReceived', onChunkReceived);
    engine.on('paymentAcked', onPaymentAcked);
    engine.on('channelConcluded', onConcluded);

    return () => {
      engine.off('chunkSent', onChunkSent);
      engine.off('chunkReceived', onChunkReceived);
      engine.off('paymentAcked', onPaymentAcked);
      engine.off('channelConcluded', onConcluded);
    };
  }, [fetchData]);

  // Subscribe to ChainWatcher events for auto-dispute notifications
  useEffect(() => {
    const onChallengeDetected = (data: { channelId: string; turnNum: number; endTime: number }) => {
      console.log('[ChannelScreen] ChainWatcher: challenge detected:', data);
      Alert.alert(
        'Channel Dispute',
        `A challenge has been raised on channel ${data.channelId.slice(0, 10)}... ` +
        `ChainWatcher is handling it automatically.`,
      );
      fetchData();
    };

    const onAutoResponseSuccess = (data: { channelId: string; strategy: string; txHash: string }) => {
      console.log('[ChannelScreen] ChainWatcher: auto-response succeeded:', data);
      Alert.alert(
        'Auto-Response',
        `Dispute on channel ${data.channelId.slice(0, 10)}... resolved via ${data.strategy}.`,
      );
      fetchData();
    };

    const onChannelConcluded = (data: { channelId: string; buyerPayout: string; sellerPayout: string }) => {
      console.log('[ChannelScreen] ChainWatcher: channel concluded:', data);
      // Update progress with final settlement amounts
      setChannelProgress(prev => ({
        ...prev,
        [data.channelId]: {
          ...prev[data.channelId],
          buyerBalance: data.buyerPayout,
          sellerBalance: data.sellerPayout,
          chunksCompleted: prev[data.channelId]?.totalChunks || prev[data.channelId]?.chunksCompleted || 0,
          totalChunks: prev[data.channelId]?.totalChunks || 0,
        },
      }));
      Alert.alert(
        'Channel Finalized',
        `Channel ${data.channelId.slice(0, 10)}... has been finalized. Withdraw your funds?`,
        [
          { text: 'Later', style: 'cancel' },
          {
            text: 'Withdraw',
            onPress: async () => {
              try {
                const txHash = await ChannelService.withdrawDirect(data.channelId);
                Alert.alert('Withdrawal Submitted', `Tx: ${txHash.slice(0, 10)}...`);
              } catch (err: any) {
                Alert.alert('Withdrawal Failed', err.message);
              }
            },
          },
        ],
      );
      fetchData();
    };

    const onWithdrawn = (data: { channelId: string; amount: string }) => {
      console.log('[ChannelScreen] ChainWatcher: funds withdrawn:', data);
      Alert.alert('Funds Withdrawn', `${formatBalance(data.amount)} ETH withdrawn from channel.`);
      fetchData();
    };

    chainWatcher.on('challengeDetected', onChallengeDetected);
    chainWatcher.on('autoResponseSuccess', onAutoResponseSuccess);
    chainWatcher.on('channelConcluded', onChannelConcluded);
    chainWatcher.on('fundsWithdrawn', onWithdrawn);

    // Also keep SignalR listeners for backward compatibility
    const unsubPurchase = SignalRService.onPurchaseRouted(() => fetchData());
    const unsubFinalized = SignalRService.onChannelFinalized(async (data: any) => {
      console.log('[ChannelScreen] SignalR: Channel finalized:', data);
      fetchData();
    });

    return () => {
      chainWatcher.off('challengeDetected', onChallengeDetected);
      chainWatcher.off('autoResponseSuccess', onAutoResponseSuccess);
      chainWatcher.off('channelConcluded', onChannelConcluded);
      chainWatcher.off('fundsWithdrawn', onWithdrawn);
      unsubPurchase();
      unsubFinalized();
    };
  }, [fetchData]);

  const onRefresh = () => { setRefreshing(true); fetchData(); };

  const handleWithdraw = async (channel: ChannelInfo) => {
    Alert.alert('Withdraw Funds', 'Withdraw your funds from the finalized channel on-chain?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Withdraw',
        onPress: async () => {
          try {
            setLoading(true);
            const txHash = await ChannelService.withdrawDirect(channel.channelId);
            Alert.alert('Withdrawal Submitted', `Transaction: ${txHash.slice(0, 10)}...`);
            await fetchData();
          } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to withdraw');
          } finally { setLoading(false); }
        },
      },
    ]);
  };

  // Categorize purchases
  const categorized = useMemo(() => {
    const now = Date.now();
    const sorted = [...purchases].sort((a, b) =>
      new Date(b.created || 0).getTime() - new Date(a.created || 0).getTime()
    );

    const active: any[] = [];
    const completed: any[] = [];
    const expired: any[] = [];

    for (const p of sorted) {
      const isTimedOut = p.timeoutAt && new Date(p.timeoutAt).getTime() <= now;
      if (p.status === 'Completed') {
        completed.push(p);
      } else if (p.status === 'Expired' || (p.status === 'Accepted' && isTimedOut)) {
        expired.push(p);
      } else if (p.status === 'Accepted' || p.status === 'Proposed') {
        active.push(p);
      }
    }
    return { active, completed, expired };
  }, [purchases]);

  const truncateAddress = (addr: string) => {
    if (!addr) return '';
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  const formatBalance = (wei: string) => {
    try { return parseFloat(ethers.utils.formatEther(wei)).toFixed(4); }
    catch { return '0.0000'; }
  };

  const getStatusColor = (status: string | number) => {
    switch (status) {
      case 'Open': case 0: return '#22C55E';
      case 'Challenged': case 1: return '#F59E0B';
      case 'Finalized': case 2: return '#EF4444';
      default: return '#6B7280';
    }
  };

  const getStatusLabel = (status: string | number) => {
    switch (status) {
      case 0: return 'Open';
      case 1: return 'Challenged';
      case 2: return 'Finalized';
      default: return String(status);
    }
  };

  /**
   * Render a progress bar for a channel's chunk transfer.
   */
  const renderProgressBar = (ch: ChannelInfo) => {
    const progress = channelProgress[ch.channelId];
    if (!progress || progress.totalChunks === 0) return null;

    const percent = Math.min(100, Math.round((progress.chunksCompleted / progress.totalChunks) * 100));

    return (
      <View style={styles.progressContainer}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>Transfer Progress</Text>
          <Text style={styles.progressText}>
            {progress.chunksCompleted}/{progress.totalChunks} chunks ({percent}%)
          </Text>
        </View>
        <View style={styles.progressBarBg}>
          <View style={[styles.progressBarFill, { width: `${percent}%` }]} />
        </View>
      </View>
    );
  };

  /**
   * Render settlement amounts for terminated/finalized channels.
   */
  const renderSettlement = (ch: ChannelInfo) => {
    const progress = channelProgress[ch.channelId];
    const isFinalized = ch.status === 'Finalized' || ch.status === 2;
    const isChallenged = ch.status === 'Challenged' || ch.status === 1;

    if (!isFinalized && !isChallenged) return null;

    // Use ChainWatcher-reported balances if available, else fall back to channel allocations
    const buyerBal = progress?.buyerBalance || ch.allocation0 || '0';
    const sellerBal = progress?.sellerBalance || ch.allocation1 || '0';

    return (
      <View style={styles.settlementContainer}>
        <Text style={styles.settlementTitle}>
          {isFinalized ? 'Settlement' : 'Disputed State'}
        </Text>
        <View style={styles.settlementRow}>
          <View style={styles.settlementItem}>
            <Text style={styles.settlementLabel}>Buyer</Text>
            <Text style={styles.settlementAmount}>{formatBalance(buyerBal)} ETH</Text>
          </View>
          <View style={styles.settlementItem}>
            <Text style={styles.settlementLabel}>Seller</Text>
            <Text style={styles.settlementAmount}>{formatBalance(sellerBal)} ETH</Text>
          </View>
        </View>
      </View>
    );
  };

  const renderPurchaseCard = (p: any, statusColor: string, statusLabel: string) => (
    <View key={p.purchaseId || p.id} style={styles.purchaseCard}>
      <View style={styles.purchaseInner}>
        <View style={styles.purchaseHeader}>
          <Text style={styles.purchaseName}>{p.datasetName || 'Dataset'}</Text>
          <View style={[styles.badge, { backgroundColor: statusColor + '20' }]}>
            <Text style={[styles.badgeText, { color: statusColor }]}>{statusLabel}</Text>
          </View>
        </View>
        <Text style={styles.purchasePrice}>{formatBalance(String(p.price))} ETH</Text>
      </View>
      <View style={styles.purchaseStats}>
        <Text style={styles.purchaseDetail}>{truncateAddress(p.buyerAddress)}</Text>
        <Text style={styles.purchaseDetail}>{new Date(p.created).toLocaleDateString()}</Text>
      </View>
    </View>
  );

  if (loading && !refreshing) {
    return (
      <View style={styles.container}>
        <RedatiumHeader />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B23A6" />
          <Text style={styles.loadingText}>Loading channel data...</Text>
        </View>
      </View>
    );
  }

  const completedTotal = purchases
    .filter(p => p.status === 'Completed')
    .reduce((sum, p) => sum + Number(p.price || 0), 0);

  return (
    <View style={styles.container}>
      <RedatiumHeader />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Earnings Summary */}
        <View style={styles.section}>
          <View style={[styles.card, styles.earningsCard]}>
            <Text style={styles.earningsLabel}>Total Earned</Text>
            <Text style={styles.earningsAmount}>{formatBalance(String(completedTotal))} ETH</Text>
            <View style={styles.earningsRow}>
              <View style={styles.earningsStat}>
                <Text style={styles.earningsStatNum}>{categorized.completed.length}</Text>
                <Text style={styles.earningsStatLabel}>Completed</Text>
              </View>
              <View style={styles.earningsStat}>
                <Text style={styles.earningsStatNum}>{categorized.active.length}</Text>
                <Text style={styles.earningsStatLabel}>Active</Text>
              </View>
              <View style={styles.earningsStat}>
                <Text style={styles.earningsStatNum}>{categorized.expired.length}</Text>
                <Text style={styles.earningsStatLabel}>Expired</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Channels */}
        {channels.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Channels ({channels.length})</Text>
            {channels.map((ch) => (
              <View key={ch.channelId || ch.id} style={styles.channelCard}>
                <View style={styles.channelInner}>
                  <View style={styles.channelTopRow}>
                    <Text style={styles.channelBalanceLabel}>Balance</Text>
                    <View style={[styles.badge, { backgroundColor: getStatusColor(ch.status) + '20' }]}>
                      <Text style={[styles.badgeText, { color: getStatusColor(ch.status) }]}>
                        {getStatusLabel(ch.status)}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.channelBalance}>{formatBalance(
                    (walletConnectService.getAccount() || '').toLowerCase() === (ch.participant1 || '').toLowerCase()
                      ? ch.allocation1 : ch.allocation0
                  )} ETH</Text>
                  <Text style={styles.channelId}>{truncateAddress(ch.channelId)}</Text>

                  {/* Chunk progress bar */}
                  {renderProgressBar(ch)}

                  {/* Settlement amounts for finalized/challenged channels */}
                  {renderSettlement(ch)}

                  {/* Dispute handling is automatic via ChainWatcher -- only show withdraw for finalized */}
                  <View style={styles.channelActions}>
                    {(ch.status === 'Finalized' || ch.status === 2) ? (
                      <TouchableOpacity style={styles.primaryButton} onPress={() => handleWithdraw(ch)}>
                        <Text style={styles.primaryButtonText}>Withdraw</Text>
                      </TouchableOpacity>
                    ) : (ch.status === 'Challenged' || ch.status === 1) ? (
                      <View style={styles.autoDisputeBanner}>
                        <Text style={styles.autoDisputeText}>
                          Dispute in progress -- ChainWatcher is handling automatically
                        </Text>
                      </View>
                    ) : (
                      <View style={styles.openChannelInfo}>
                        <Text style={styles.openChannelText}>
                          Channel active -- disputes handled automatically
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Active Purchases (Proposed + Accepted not timed out) */}
        {categorized.active.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Active ({categorized.active.length})</Text>
            {categorized.active.map(p => {
              const isSeeding = p.status === 'Accepted' && !!p.magnetUri;
              const label = isSeeding ? 'Seeding' : p.status;
              const color = isSeeding ? '#F59E0B' : '#93C5FD';
              return renderPurchaseCard(p, color, label);
            })}
          </View>
        )}

        {/* Completed Purchases */}
        {categorized.completed.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Completed ({categorized.completed.length})</Text>
            {categorized.completed.map(p => renderPurchaseCard(p, '#4ADE80', 'Paid'))}
          </View>
        )}

        {/* Expired Purchases */}
        {categorized.expired.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Expired ({categorized.expired.length})</Text>
            {categorized.expired.map(p => renderPurchaseCard(p, '#9CA3AF', 'Expired'))}
          </View>
        )}

        {/* No channel state */}
        {channels.length === 0 && purchases.length === 0 && (
          <View style={styles.section}>
            <View style={styles.card}>
              <Text style={styles.emptyText}>
                No payment channels yet. A channel will be created automatically when a buyer purchases your data.
              </Text>
            </View>
          </View>
        )}

      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#3B23A6',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6B5FA4',
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
  },
  scrollContent: {
    paddingBottom: 100,
    paddingTop: 8,
  },
  section: {
    paddingHorizontal: 20,
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F1F3D',
    marginBottom: 10,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  earningsCard: {
    backgroundColor: '#3B23A6',
    borderRadius: 20,
    padding: 24,
  },
  earningsLabel: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '500',
  },
  earningsAmount: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 4,
    marginBottom: 16,
  },
  earningsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
    paddingTop: 16,
  },
  earningsStat: {
    alignItems: 'center',
  },
  earningsStatNum: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  earningsStatLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 2,
  },
  channelCard: {
    padding: 4,
    paddingBottom: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(91, 63, 228, 0.08)',
    backgroundColor: 'rgba(91, 63, 228, 0.08)',
    marginBottom: 12,
  },
  channelInner: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
  },
  channelTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  channelBalanceLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(59, 35, 166, 0.6)',
  },
  channelBalance: {
    fontSize: 28,
    fontWeight: '700',
    color: '#3B23A6',
    marginBottom: 6,
  },
  channelId: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'monospace',
    color: 'rgba(59, 35, 166, 0.4)',
    marginBottom: 16,
  },
  channelActions: {
    flexDirection: 'row',
    gap: 12,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyText: {
    fontSize: 14,
    color: '#6B5FA4',
    textAlign: 'center',
    lineHeight: 22,
  },
  primaryButton: {
    flex: 1,
    padding: 14,
    backgroundColor: '#3B23A6',
    borderRadius: 24,
    alignItems: 'center',
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  // Progress bar styles
  progressContainer: {
    marginBottom: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(59, 35, 166, 0.6)',
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3B23A6',
  },
  progressBarBg: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(59, 35, 166, 0.1)',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#3B23A6',
  },
  // Settlement styles
  settlementContainer: {
    backgroundColor: 'rgba(59, 35, 166, 0.05)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  settlementTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3B23A6',
    marginBottom: 8,
  },
  settlementRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  settlementItem: {
    alignItems: 'center',
    flex: 1,
  },
  settlementLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: 'rgba(59, 35, 166, 0.5)',
    marginBottom: 2,
  },
  settlementAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3B23A6',
  },
  // Auto-dispute banners
  autoDisputeBanner: {
    flex: 1,
    padding: 12,
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    alignItems: 'center',
  },
  autoDisputeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#92400E',
    textAlign: 'center',
  },
  openChannelInfo: {
    flex: 1,
    padding: 12,
    backgroundColor: 'rgba(59, 35, 166, 0.05)',
    borderRadius: 12,
    alignItems: 'center',
  },
  openChannelText: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(59, 35, 166, 0.5)',
    textAlign: 'center',
  },
  // Purchase cards
  purchaseCard: {
    padding: 4,
    paddingBottom: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(91, 63, 228, 0.08)',
    backgroundColor: 'rgba(91, 63, 228, 0.08)',
    marginBottom: 10,
  },
  purchaseInner: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
  },
  purchaseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  purchaseName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#3B23A6',
    flex: 1,
    lineHeight: 20,
  },
  purchasePrice: {
    fontSize: 18,
    fontWeight: '700',
    color: '#3B23A6',
    lineHeight: 24,
  },
  purchaseStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  purchaseDetail: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(59, 35, 166, 0.6)',
    lineHeight: 16,
  },
});

export default ChannelScreen;
