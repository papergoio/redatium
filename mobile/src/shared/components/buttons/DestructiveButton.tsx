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

interface DestructiveButtonProps {
  label?: string;
  labelKey?: string;
  onPress: () => void;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  icon?: React.ReactNode;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const DestructiveButton: React.FC<DestructiveButtonProps> = ({
  label,
  labelKey,
  onPress,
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
      backgroundColor: theme.colors.surface,
      borderColor: disabled ? theme.colors.border : theme.colors.error,
      borderWidth: 2,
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

  const getTextStyle = (): TextStyle => {
    const baseStyle: TextStyle = {
      ...styles.text,
      color: disabled ? theme.colors.textTertiary : theme.colors.error,
      fontFamily: 'Satoshi-Bold',
    };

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

  return (
    <Pressable
      style={[getButtonStyle(), style]}
      onPress={onPress}
      disabled={disabled || loading}
    >
      {loading ? (
        <ActivityIndicator size="small" color={theme.colors.error} />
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
    fontWeight: '700',
    textAlign: 'center',
  },
});
