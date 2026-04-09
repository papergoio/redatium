import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import { useTransfer } from '../contexts/TransferContext';
import { useTheme } from '../theme/useTheme';

export const SeedingStatusBar: React.FC = () => {
  const { activeSessions, stopSeeding } = useTransfer();
  const { theme } = useTheme();
  const [isExpanded, setIsExpanded] = useState(false);
  const [animation] = useState(new Animated.Value(0));
  const [elapsedTime, setElapsedTime] = useState('0:00');

  // Animation effect
  useEffect(() => {
    Animated.timing(animation, {
      toValue: isExpanded ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [isExpanded]);

  // Update elapsed time every second
  useEffect(() => {
    const interval = setInterval(() => {
      if (activeSessions.length > 0) {
        const duration = Math.floor((Date.now() - activeSessions[0].startTime) / 1000);
        const minutes = Math.floor(duration / 60);
        const seconds = duration % 60;
        setElapsedTime(`${minutes}:${seconds.toString().padStart(2, '0')}`);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [activeSessions]);

  if (activeSessions.length === 0) {
    return null;
  }

  const maxHeight = animation.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 500],
  });

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  };

  const handleStopSeeding = async (requestId: string) => {
    await stopSeeding(requestId);
  };

  const seedingSession = activeSessions[0]; // Show first active session

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.success + '15' }]}>
      <TouchableOpacity
        style={styles.header}
        onPress={() => setIsExpanded(!isExpanded)}
        activeOpacity={0.7}
      >
        <View style={styles.headerContent}>
          <View style={[styles.statusDot, { backgroundColor: theme.colors.success }]} />
          <View style={styles.headerInfo}>
            <Text style={[styles.statusText, { color: theme.colors.text }]}>
              Seeding Active
            </Text>
            <Text style={[styles.countText, { color: theme.colors.textSecondary }]}>
              {activeSessions.length} {activeSessions.length === 1 ? 'transfer' : 'transfers'}
            </Text>
          </View>
        </View>
        <View style={styles.quickInfo}>
          <Text style={[styles.quickInfoText, { color: theme.colors.textSecondary }]}>
            {seedingSession.peerCount} peer{seedingSession.peerCount !== 1 ? 's' : ''}
          </Text>
          <Text style={[styles.expandIcon, { color: theme.colors.text }]}>
            {isExpanded ? '▼' : '▶'}
          </Text>
        </View>
      </TouchableOpacity>

      <Animated.View style={[styles.expandedContent, { maxHeight }]}>
        {isExpanded && (
          <View style={styles.detailsContainer}>
            {activeSessions.map((session, index) => (
              <View
                key={session.requestId}
                style={[
                  styles.sessionCard,
                  { backgroundColor: '#FFFFFF' },
                  index > 0 && styles.sessionCardSpacing,
                ]}
              >
                <View style={styles.sessionHeader}>
                  <Text style={[styles.fileName, { color: '#1A1A1A' }]} numberOfLines={1}>
                    {session.fileName}
                  </Text>
                  <View style={[styles.statusBadge, { backgroundColor: theme.colors.success }]}>
                    <Text style={[styles.statusBadgeText, { color: '#FFFFFF' }]}>
                      {session.status === 'seeding' ? 'Seeding' : 'Completed'}
                    </Text>
                  </View>
                </View>

                <View style={styles.sessionDetails}>
                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: '#666666' }]}>
                      Duration:
                    </Text>
                    <Text style={[styles.detailValue, { color: '#1A1A1A' }]}>
                      {elapsedTime}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: '#666666' }]}>
                      Size:
                    </Text>
                    <Text style={[styles.detailValue, { color: '#1A1A1A' }]}>
                      {formatFileSize(session.fileSize)}
                    </Text>
                  </View>

                  <View style={styles.detailRow}>
                    <Text style={[styles.detailLabel, { color: '#666666' }]}>
                      Peers:
                    </Text>
                    <Text style={[styles.detailValue, { color: '#1A1A1A' }]}>
                      {session.peerCount} downloading
                    </Text>
                  </View>
                </View>

                {session.status === 'seeding' && (
                  <TouchableOpacity
                    style={[styles.stopButton, { backgroundColor: theme.colors.error }]}
                    onPress={() => handleStopSeeding(session.requestId)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.stopButtonText, { color: '#FFFFFF' }]}>Stop Seeding</Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 12,
  },
  headerInfo: {
    flex: 1,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    marginBottom: 2,
  },
  countText: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
  },
  quickInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  quickInfoText: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
    marginRight: 8,
  },
  expandIcon: {
    fontSize: 12,
    fontFamily: 'Inter-Regular',
  },
  expandedContent: {
    overflow: 'hidden',
  },
  detailsContainer: {
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  sessionCard: {
    borderRadius: 8,
    padding: 12,
  },
  sessionCardSpacing: {
    marginTop: 8,
  },
  sessionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  fileName: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
    flex: 1,
    marginRight: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
  sessionDetails: {
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  detailLabel: {
    fontSize: 13,
    fontFamily: 'Inter-Regular',
  },
  detailValue: {
    fontSize: 13,
    fontWeight: '500',
    fontFamily: 'Inter-Medium',
  },
  stopButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  stopButtonText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Inter-SemiBold',
  },
});
