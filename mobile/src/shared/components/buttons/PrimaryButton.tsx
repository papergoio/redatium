import React from 'react';
import {
  Pressable,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
} from 'react-native';
import {useTheme} from '../../../theme/useTheme';
import {useTranslation} from '../../../localization/useTranslation';
import { CustomText } from '../ui/CustomText';

export type ButtonSize = 'large' | 'medium' | 'small';
export type ButtonVariant = 'primary' | 'secondary';

interface PrimaryButtonProps {
  label?: string;
  labelKey?: string;
  onPress: () => void;
  size?: ButtonSize;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
  children?: React.ReactNode;
}

export const PrimaryButton: React.FC<PrimaryButtonProps> = ({
  label,
  labelKey,
  onPress,
  size = 'medium',
  variant = 'primary',
  disabled = false,
  loading = false,
  fullWidth = false,
  icon,
  style,
  textStyle,
  children,
}) => {
  const {theme} = useTheme();
  const {t} = useTranslation();

  const buttonLabel = labelKey ? t(labelKey) : label;

  const getButtonStyle = (): ViewStyle => {
    const baseStyle: ViewStyle = {
      ...styles.base,
      backgroundColor: disabled ? theme.colors.primaryLight : theme.colors.primary,
      ...(fullWidth && styles.fullWidth),
    };

    // Size styles
    switch (size) {
      case 'large':
        baseStyle.paddingVertical = 16;
        baseStyle.paddingHorizontal = 32;
        baseStyle.borderRadius = 12;
        break;
      case 'small':
        baseStyle.paddingVertical = 10;
        baseStyle.paddingHorizontal = 20;
        baseStyle.borderRadius = 12;
        break;
      default: // medium
        baseStyle.paddingVertical = 16;
        baseStyle.paddingHorizontal = 24;
        baseStyle.borderRadius = 12;
    }

    return baseStyle;
  };

  const getTextColor = () => {
    return disabled ? theme.colors.textTertiary : theme.colors.textInverse;
  };

  return (
    <Pressable
      style={[getButtonStyle(), style]}
      onPress={onPress}
      disabled={disabled || loading}
    >
      {loading ? (
        <ActivityIndicator size="small" color={theme.colors.textInverse} />
      ) : (
        <>
          {icon && <>{icon}</>}
          {buttonLabel && (
            <CustomText
              textStyle="bodyMedium"
              color={getTextColor()}
              style={[styles.text, textStyle]}
            >
              {buttonLabel}
            </CustomText>
          )}
          {children}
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
    fontWeight: '700',
    textAlign: 'center',
  },
});
