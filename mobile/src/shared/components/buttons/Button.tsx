import React from 'react';
import {
  Pressable,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
} from 'react-native';
import {useTheme} from '../../../theme/useTheme';
import {useTranslation} from '../../../localization/useTranslation';

export type ButtonSize = 'large' | 'medium' | 'small';
export type ButtonVariant = 'primary' | 'destructive' | 'ghost';

interface ButtonProps {
  label?: string;
  labelKey?: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const Button: React.FC<ButtonProps> = ({
  label,
  labelKey,
  onPress,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  loading = false,
  fullWidth = false,
  icon,
  style,
  textStyle,
}) => {
  const {theme} = useTheme();
  const {t} = useTranslation();

  const buttonLabel = labelKey ? t(labelKey) : label;

  const getButtonStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      ...styles.base,
      ...(fullWidth && styles.fullWidth),
    };

    // Variant styles
    switch (variant) {
      case 'primary':
        baseStyle.backgroundColor = disabled
          ? theme.colors.primaryLight
          : theme.colors.primary;
        break;
      case 'destructive':
        baseStyle.backgroundColor = '#FFFFFF';
        baseStyle.borderColor = disabled
          ? theme.colors.border
          : theme.colors.destructive;
        baseStyle.borderWidth = 1;
        break;
      case 'ghost':
        baseStyle.backgroundColor = 'transparent';
        break;
    }

    // Size styles
    switch (size) {
      case 'large':
        baseStyle.paddingVertical = 16;
        baseStyle.paddingHorizontal = variant === 'ghost' ? 16 : 32;
        baseStyle.borderRadius = 12;
        break;
      case 'small':
        baseStyle.paddingVertical = 10;
        baseStyle.paddingHorizontal = variant === 'ghost' ? 12 : 20;
        baseStyle.borderRadius = 12;
        break;
      default: // medium
        baseStyle.paddingVertical = 16;
        baseStyle.paddingHorizontal = variant === 'ghost' ? 16 : 24;
        baseStyle.borderRadius = 12;
    }

    return baseStyle;
  };

  const getTextStyle = (): TextStyle => {
    const baseStyle: TextStyle = {
      ...styles.text,
    };

    // Variant styles
    switch (variant) {
      case 'primary':
        baseStyle.color = disabled
          ? theme.colors.textTertiary
          : theme.colors.textInverse;
        baseStyle.fontFamily = 'Satoshi-Bold';
        baseStyle.fontWeight = '700';
        break;
      case 'destructive':
        baseStyle.color = disabled
          ? theme.colors.textTertiary
          : theme.colors.destructive;
        baseStyle.fontFamily = 'Satoshi-Bold';
        baseStyle.fontWeight = '700';
        break;
      case 'ghost':
        baseStyle.color = disabled
          ? theme.colors.textTertiary
          : theme.colors.primary;
        baseStyle.fontFamily = 'Satoshi-Medium';
        baseStyle.fontWeight = '600';
        break;
    }

    // Size styles
    switch (size) {
      case 'large':
        baseStyle.fontSize = 18;
        break;
      case 'small':
        baseStyle.fontSize = 14;
        break;
      default: // medium
        baseStyle.fontSize = 16;
    }

    return baseStyle;
  };

  const getLoadingColor = (): string => {
    switch (variant) {
      case 'primary':
        return theme.colors.textInverse;
      case 'destructive':
        return theme.colors.destructive;
      case 'ghost':
        return theme.colors.primary;
      default:
        return theme.colors.textInverse;
    }
  };

  return (
    <Pressable
      style={[getButtonStyle(), style]}
      onPress={onPress}
      disabled={disabled || loading}
    >
      {loading ? (
        <ActivityIndicator size="small" color={getLoadingColor()} />
      ) : (
        <>
          {icon && <>{icon}</>}
          {buttonLabel && (
            <Text style={[getTextStyle(), textStyle]}>{buttonLabel}</Text>
          )}
        </>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  fullWidth: {
    width: '100%',
  },
  text: {
    textAlign: 'center',
  },
});
