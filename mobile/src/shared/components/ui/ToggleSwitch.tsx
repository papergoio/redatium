import React, { useRef, useEffect } from 'react';
import {
  View,
  TouchableWithoutFeedback,
  Animated,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { useTheme } from '../../../theme/useTheme';

interface ToggleSwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  trackColor?: {
    false: string;
    true: string;
  };
  thumbColor?: string;
  size?: 'small' | 'medium' | 'large';
  style?: ViewStyle;
}

export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({
  value,
  onValueChange,
  disabled = false,
  trackColor,
  thumbColor,
  size = 'medium',
  style,
}) => {
  const { theme } = useTheme();
  const animatedValue = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(animatedValue, {
      toValue: value ? 1 : 0,
      duration: 200,
      useNativeDriver: false,
    }).start();
  }, [value]);

  const getDimensions = () => {
    switch (size) {
      case 'small':
        return { width: 36, height: 20, thumbSize: 16, padding: 2 };
      case 'large':
        return { width: 56, height: 32, thumbSize: 28, padding: 2 };
      default:
        return { width: 48, height: 26, thumbSize: 22, padding: 2 };
    }
  };

  const { width, height, thumbSize, padding } = getDimensions();

  const translateX = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [padding, width - thumbSize - padding],
  });

  const trackBackgroundColor = animatedValue.interpolate({
    inputRange: [0, 1],
    outputRange: [
      trackColor?.false || theme.colors.border,
      trackColor?.true || theme.colors.primary,
    ],
  });

  const handlePress = () => {
    if (!disabled) {
      onValueChange(!value);
    }
  };

  return (
    <TouchableWithoutFeedback onPress={handlePress}>
      <View style={[styles.container, style]} pointerEvents="box-only">
        <Animated.View
          style={[
            styles.track,
            {
              width,
              height,
              borderRadius: height / 2,
              backgroundColor: trackBackgroundColor,
              opacity: disabled ? 0.5 : 1,
            },
          ]}
        >
          <Animated.View
            style={[
              styles.thumb,
              {
                width: thumbSize,
                height: thumbSize,
                borderRadius: thumbSize / 2,
                backgroundColor: thumbColor || theme.colors.surface,
                transform: [{ translateX }],
              },
            ]}
          />
        </Animated.View>
      </View>
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: {
    justifyContent: 'center',
  },
  thumb: {
    position: 'absolute',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.2,
    shadowRadius: 2,
  },
});
