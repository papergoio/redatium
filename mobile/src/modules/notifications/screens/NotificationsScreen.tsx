import React, { useCallback } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  Text,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NotificationCard } from '../components/NotificationCard';
import { Divider } from '../../../shared/components/ui/Divider';
import { MisuseOutline } from '../../../assets/icons';
import { colors, typography } from '../../../theme/palette';
import { useAppSelector, useAppDispatch } from '../../../core/store/hooks';
import {
  fetchNotificationsStart,
  fetchNotificationsSuccess,
  fetchNotificationsFailure,
} from '../../../core/slices/notificationsSlice';
import NotificationService from '../../../services/NotificationService';

const NotificationsScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const dispatch = useAppDispatch();

  // Get notifications from Redux
  const notifications = useAppSelector(state => state.notifications.items);
  const loading = useAppSelector(state => state.notifications.loading);
  const error = useAppSelector(state => state.notifications.error);

  // Manual refresh function
  const refetch = useCallback(async () => {
    try {
      dispatch(fetchNotificationsStart());
      const data = await NotificationService.getNotifications();
      dispatch(fetchNotificationsSuccess(data));
    } catch (err: any) {
      let errorMessage = 'Failed to load notifications';
      if (err.status === 404 || err.message?.includes('offline')) {
        errorMessage = 'Server is currently offline. Please try again later.';
      } else if (err.status === 401 || err.status === 403) {
        errorMessage = 'Authentication failed. Please reconnect your wallet.';
      } else if (err.status >= 500) {
        errorMessage = 'Server error. Please try again later.';
      } else if (err.message) {
        errorMessage = err.message;
      }
      dispatch(fetchNotificationsFailure(errorMessage));
    }
  }, [dispatch]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        {/* Close Button */}
        <Pressable
          style={styles.closeButton}
          onPress={() => navigation.goBack()}
        >
          <MisuseOutline width={24} height={24} fill={colors.indigoBlue} />
        </Pressable>

        {/* Title */}
        <Text style={styles.title}>Notifications</Text>

        {/* Empty View for centering */}
        <View style={styles.closeButton} />
      </View>

      {/* Content */}
      <View style={styles.contentContainer}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={refetch}
              colors={[colors.indigoBlue]}
              tintColor={colors.indigoBlue}
            />
          }
        >
          {/* Error State */}
          {error && !loading && (
            <View style={styles.messageContainer}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable style={styles.retryButton} onPress={refetch}>
                <Text style={styles.retryButtonText}>Retry</Text>
              </Pressable>
            </View>
          )}

          {/* Empty State */}
          {!loading && !error && notifications.length === 0 && (
            <View style={styles.messageContainer}>
              <Text style={styles.emptyText}>No notifications yet</Text>
            </View>
          )}

          {/* Notifications List */}
          {!error && notifications.map((notification, index) => (
            <React.Fragment key={notification.id}>
              <NotificationCard
                userId={notification.userId}
                requestType={notification.requestType}
                timestamp={notification.timestamp}
                onTransferPress={() =>
                  console.log(`Transfer for ${notification.userId}`)
                }
              />
              {index < notifications.length - 1 && (
                <Divider style={styles.divider} />
              )}
            </React.Fragment>
          ))}
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray,
  },
  closeButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...typography.sectionTitle,
    fontSize: 20,
    color: colors.indigoBlue,
    textAlign: 'center',
  },
  contentContainer: {
    flex: 1,
    backgroundColor: colors.white,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  divider: {
    marginHorizontal: 0,
  },
  messageContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  errorText: {
    ...typography.body,
    color: colors.red,
    textAlign: 'center',
    marginBottom: 16,
  },
  emptyText: {
    ...typography.body,
    color: colors.gray,
    textAlign: 'center',
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: colors.indigoBlue,
    borderRadius: 8,
  },
  retryButtonText: {
    ...typography.button,
    color: colors.white,
  },
});

export default NotificationsScreen;
