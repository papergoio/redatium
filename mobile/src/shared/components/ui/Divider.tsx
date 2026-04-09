import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { colors } from '../../../theme/palette';

interface DividerProps {
  style?: ViewStyle;
  color?: string;
  thickness?: number;
  horizontal?: boolean;
}

export const Divider: React.FC<DividerProps> = ({
  style,
  color = colors.gray,
  thickness = 1,
  horizontal = true,
}) => {
  return (
    <View
      style={[
        styles.divider,
        horizontal
          ? { height: thickness, width: '100%' }
          : { width: thickness, height: '100%' },
        { backgroundColor: color },
        style,
      ]}
    />
  );
};

const styles = StyleSheet.create({
  divider: {
    backgroundColor: colors.gray,
  },
});
