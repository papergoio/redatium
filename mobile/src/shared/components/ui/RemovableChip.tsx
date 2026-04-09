import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ViewStyle,
  Animated,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';
import { CompanyLogo } from './CompanyLogo';
import { Icon } from './Icon';

interface RemovableChipProps {
  id: string;
  label: string;
  onRemove?: () => void;
  onPress?: () => void;
  showRemoveButton?: boolean;
  selected?: boolean;
  disabled?: boolean;
  showLogo?: boolean;
  customColor?: string;
  size?: 'small' | 'medium' | 'large';
  style?: ViewStyle;
}

export const RemovableChip: React.FC<RemovableChipProps> = ({
  id,
  label,
  onRemove,
  onPress,
  showRemoveButton = true,
  selected = false,
  disabled = false,
  showLogo = true,
  customColor,
  size = 'medium',
  style,
}) => {
  const { theme } = useTheme();
  const scaleAnim = React.useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.95,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
    }).start();
  };

  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return {
          paddingVertical: 6,
          paddingHorizontal: 10,
          logoSize: 16,
          fontSize: 12,
        };
      case 'large':
        return {
          paddingVertical: 12,
          paddingHorizontal: 18,
          logoSize: 28,
          fontSize: 16,
        };
      default:
        return {
          paddingVertical: 8,
          paddingHorizontal: 14,
          logoSize: 20,
          fontSize: 14,
        };
    }
  };

  const sizeStyles = getSizeStyles();

  const backgroundColor = selected
    ? theme.colors.primaryLight
    : customColor || theme.colors.surfaceVariant;

  const textColor = selected
    ? theme.colors.primary
    : theme.colors.text;

  return (
    <Animated.View
      style={[
        { transform: [{ scale: scaleAnim }] },
      ]}
    >
      <TouchableOpacity
        style={[
          styles.container,
          {
            backgroundColor,
            opacity: disabled ? 0.5 : 1,
            paddingVertical: sizeStyles.paddingVertical,
            paddingHorizontal: sizeStyles.paddingHorizontal,
          },
          style,
        ]}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.7}
        disabled={disabled || !onPress}
      >
        {showLogo && (
          <CompanyLogo
            companyId={id}
            size={sizeStyles.logoSize}
          />
        )}

        <Text
          style={[
            styles.label,
            {
              color: textColor,
              fontSize: sizeStyles.fontSize,
              marginLeft: showLogo ? 6 : 0,
            },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>

        {showRemoveButton && onRemove && (
          <TouchableOpacity
            style={[
              styles.removeButton,
              {
                marginLeft: 6,
              },
            ]}
            onPress={onRemove}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <View
              style={[
                styles.removeIcon,
                {
                  backgroundColor: textColor,
                },
              ]}
            >
              <Icon name="close" size={10} color={backgroundColor} />
            </View>
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    marginRight: 8,
    marginBottom: 8,
  },
  label: {
    fontFamily: 'Inter-Medium',
    fontWeight: '500',
  },
  removeButton: {
    padding: 0,
  },
  removeIcon: {
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
