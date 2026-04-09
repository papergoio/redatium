import React from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  Text,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { EarningListItem } from '../../home/components/EarningListItem';
import { useRecentEarnings } from '../../home/hooks';
import {
  Undo as BackIcon,
  Notification as NotificationIcon,
  UserAvatar as UserIcon,
} from '../../../assets/icons';
import { colors, typography } from '../../../theme/palette';

const RecentEarningScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  // Fetch all recent earnings from API
  const { earnings, loading, error, refetch } = useRecentEarnings();

  // Get current time
  const currentTime = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  return (
    <View style={styles.container}>
      {/* Purple Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerContent}>
          {/* Left: Back button and Time */}
          <View style={styles.headerLeft}>
            <Pressable
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <BackIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
            <Text style={styles.timeText}>{"Back"}</Text>
          </View>

          {/* Right: Icons */}
          <View style={styles.headerIcons}>
            <Pressable
              style={styles.iconButton}
              onPress={() => navigation.navigate('Notifications' as any)}
            >
              <NotificationIcon width={24} height={24} fill="#FFFFFF" />
            </Pressable>
            <Pressable style={styles.iconButton}>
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
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={refetch} />
          }
        >
          {/* Title */}
          <Text style={styles.pageTitle}>Recent Transactions</Text>

          {/* Loading State */}
          {loading && earnings.length === 0 && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={colors.indigoBlue} />
              <Text style={styles.loadingText}>
                Loading transactions...
              </Text>
            </View>
          )}

          {/* Error State */}
          {error && !loading && (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable onPress={refetch} style={styles.retryButton}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          )}

          {/* Earnings List - Show ALL transactions */}
          {!loading && !error && earnings.length > 0 && (
            <View style={styles.earningsList}>
              {earnings.map((earning, index) => (
                <EarningListItem
                  key={earning.id}
                  title={earning.title}
                  subtitle={earning.subtitle}
                  amount={earning.amount}
                  onPress={() => console.log(`Pressed ${earning.title}`)}
                  showDivider={index < earnings.length - 1}
                />
              ))}
            </View>
          )}

          {/* Empty State */}
          {!loading && !error && earnings.length === 0 && (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>No transactions yet</Text>
            </View>
          )}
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
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  timeText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'Satoshi',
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
    paddingTop: 32,
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  pageTitle: {
    ...typography.sectionTitle,
    fontSize: 24,
    fontWeight: '700',
    color: colors.indigoBlue,
    marginBottom: 24,
    fontFamily: 'Satoshi',
  },
  earningsList: {
    backgroundColor: colors.white,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#8E8E93',
    fontFamily: 'Satoshi',
  },
  errorContainer: {
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    borderRadius: 12,
  },
  errorText: {
    fontSize: 14,
    color: '#FF3B30',
    fontFamily: 'Satoshi',
    textAlign: 'center',
    marginBottom: 12,
  },
  retryButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: colors.indigoBlue,
    borderRadius: 8,
  },
  retryText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    fontFamily: 'Satoshi',
  },
});

export default RecentEarningScreen;
