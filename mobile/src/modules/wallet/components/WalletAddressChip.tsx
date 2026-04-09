import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
  Clipboard,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';
import { useTranslation } from '../../../localization/useTranslation';
import { Icon } from '../../../shared/components/ui/Icon';

interface WalletAddressChipProps {
  address: string;
  showCopyButton?: boolean;
  onPress?: () => void;
  style?: ViewStyle;
}

export const WalletAddressChip: React.FC<WalletAddressChipProps> = ({
  address,
  showCopyButton = true,
  onPress,
  style,
}) => {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  const formatAddress = (addr: string) => {
    if (addr.length <= 20) return addr;
    return `${addr.slice(0, 6)}...${addr.slice(-6)}`;
  };

  const handleCopy = () => {
    Clipboard.setString(address);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePress = () => {
    if (showCopyButton && !onPress) {
      handleCopy();
    } else if (onPress) {
      onPress();
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.surfaceVariant,
        },
        style,
      ]}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      <View style={styles.content}>
        <View
          style={[
            styles.avatar,
            { backgroundColor: theme.colors.primaryLight },
          ]}
        >
          <Icon name="wallet" size={16} color={theme.colors.primary} />
        </View>
        <Text
          style={[
            styles.address,
            { color: theme.colors.text },
          ]}
          numberOfLines={1}
        >
          {formatAddress(address)}
        </Text>
        {showCopyButton && (
          <TouchableOpacity
            onPress={handleCopy}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Icon
              name={copied ? 'check' : 'copy'}
              size={16}
              color={copied ? theme.colors.success : theme.colors.textSecondary}
            />
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 24,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignSelf: 'center',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  address: {
    fontSize: 14,
    fontFamily: 'Inter-Medium',
    fontWeight: '500',
    marginRight: 8,
  },
});
