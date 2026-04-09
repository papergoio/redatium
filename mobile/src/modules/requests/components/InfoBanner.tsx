import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';
import { Icon } from '../../../shared/components/ui/Icon';

interface InfoBannerProps {
  message: string;
  type?: 'info' | 'warning' | 'error' | 'success';
  showIcon?: boolean;
  style?: ViewStyle;
}

export const InfoBanner: React.FC<InfoBannerProps> = ({
  message,
  type = 'info',
  showIcon = true,
  style,
}) => {
  const { theme } = useTheme();

  const getBackgroundColor = () => {
    switch (type) {
      case 'warning':
        return '#FFF4E4';
      case 'error':
        return '#FFE4E4';
      case 'success':
        return theme.colors.secondaryLight;
      default:
        return theme.colors.surfaceVariant;
    }
  };

  const getTextColor = () => {
    switch (type) {
      case 'warning':
        return '#D97706';
      case 'error':
        return theme.colors.error;
      case 'success':
        return theme.colors.success;
      default:
        return theme.colors.textSecondary;
    }
  };

  const getIconName = () => {
    switch (type) {
      case 'warning':
        return 'warning';
      case 'error':
        return 'error';
      case 'success':
        return 'check';
      default:
        return 'info';
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: getBackgroundColor(),
        },
        style,
      ]}
    >
      {showIcon && (
        <Icon
          name={getIconName() as any}
          size={16}
          color={getTextColor()}
        />
      )}
      <Text
        style={[
          styles.message,
          {
            color: getTextColor(),
            marginLeft: showIcon ? 8 : 0,
          },
        ]}
      >
        {message}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginHorizontal: 20,
    marginVertical: 8,
  },
  message: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter-Regular',
    lineHeight: 20,
  },
});
