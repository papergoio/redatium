import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { colors, typography } from '../../../theme/palette';

interface WalletReconnectionBannerProps {
  walletAddress: string;
  onReconnect: () => void;
  onDismiss: () => void;
  isConnecting?: boolean;
}

/**
 * Wallet Reconnection Banner
 * Prominent banner shown when wallet needs reconnection
 */
const WalletReconnectionBanner: React.FC<WalletReconnectionBannerProps> = ({
  walletAddress,
  onReconnect,
  onDismiss,
  isConnecting = false,
}) => {
  const [elapsedTime, setElapsedTime] = useState(0);

  // Timer effect - runs when connecting
  useEffect(() => {
    if (isConnecting) {
      setElapsedTime(0);
      const interval = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);

      return () => clearInterval(interval);
    } else {
      setElapsedTime(0);
    }
  }, [isConnecting]);

  // Format wallet address: 0x1234...5678
  const formatAddress = (address: string): string => {
    if (!address || address.length < 10) return address;
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <TouchableOpacity
      style={styles.banner}
      onPress={isConnecting ? undefined : onReconnect}
      activeOpacity={isConnecting ? 1 : 0.9}
      disabled={isConnecting}
    >
      <View style={styles.contentContainer}>
        {/* Icon or Spinner */}
        <View style={styles.iconContainer}>
          {isConnecting ? (
            <ActivityIndicator size="small" color="#92400E" />
          ) : (
            <Text style={styles.icon}>⚠️</Text>
          )}
        </View>

        {/* Text content */}
        <View style={styles.textContainer}>
          <Text style={styles.title}>
            {isConnecting ? 'Connecting...' : 'Wallet Disconnected'}
          </Text>
          <Text style={styles.subtitle}>
            {isConnecting
              ? `${formatAddress(walletAddress)} • ${elapsedTime}s`
              : `${formatAddress(walletAddress)} • Tap to reconnect`
            }
          </Text>
        </View>

        {/* Dismiss button - hidden when connecting */}
        {!isConnecting && (
          <TouchableOpacity
            style={styles.dismissButton}
            onPress={(e) => {
              e.stopPropagation(); // Prevent triggering banner onPress
              onDismiss();
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.dismissText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  banner: {
    backgroundColor: '#FEF3C7', // Light amber/yellow for warning
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  contentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FDE68A', // Darker amber
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  icon: {
    fontSize: 20,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    ...typography.bodyRegular,
    color: '#92400E', // Dark amber text
    fontWeight: 'bold',
    marginBottom: 2,
  },
  subtitle: {
    ...typography.bodySmall,
    color: '#B45309', // Medium amber text
  },
  dismissButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  dismissText: {
    fontSize: 16,
    color: '#92400E',
    fontWeight: 'bold',
  },
});

export default WalletReconnectionBanner;
