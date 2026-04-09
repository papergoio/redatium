import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ViewStyle,
} from 'react-native';
import {colors} from '../../../theme/palette';
import {CompanyLogo} from './CompanyLogo';

interface ChipProps {
  id: string;
  label: string;
  onPress?: () => void;
  style?: ViewStyle;
  variant?: 'primary' | 'secondary';
}

export const Chip: React.FC<ChipProps> = ({
  id,
  label,
  onPress,
  style,
  variant = 'primary',
}) => {
  const backgroundColor =
    variant === 'primary' ? '#E8E4F7' : colors.transparentWhite10;

  return (
    <Pressable
      style={[styles.container, {backgroundColor}, style]}
      onPress={onPress}
      disabled={!onPress}>
      <CompanyLogo companyId={id} size={24} />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingLeft: 8,
    paddingRight: 16,
    borderRadius: 20,
    gap: 8,
    marginRight: 8,
    marginBottom: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.indigoBlue,
    fontFamily: 'Satoshi',
  },
});
