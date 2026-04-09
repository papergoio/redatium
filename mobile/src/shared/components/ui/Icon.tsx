import React from 'react';
import { View, ViewStyle } from 'react-native';
import { SvgProps } from 'react-native-svg';
import { iconMap, IconName } from '../../../assets/icons';

interface IconProps extends Omit<SvgProps, 'width' | 'height'> {
  /**
   * Icon name from the iconMap or a React component (SVG)
   */
  name?: IconName;
  icon?: React.FC<SvgProps>;
  /**
   * Size of the icon (sets both width and height)
   */
  size?: number;
  /**
   * Custom width (overrides size)
   */
  width?: number;
  /**
   * Custom height (overrides size)
   */
  height?: number;
  /**
   * Container style
   */
  containerStyle?: ViewStyle;
  /**
   * Test ID for e2e tests
   */
  testID?: string;
}

export const Icon: React.FC<IconProps> = React.memo(({
  name,
  icon,
  size = 24,
  width,
  height,
  containerStyle,
  testID,
  ...svgProps
}) => {
  // Get the icon component
  const IconComponent = icon || (name ? iconMap[name] : null);

  if (!IconComponent) {
    console.warn(`Icon "${name}" not found`);
    return null;
  }

  const finalWidth = width || size;
  const finalHeight = height || size;

  return (
    <View
      testID={testID}
      style={[
        {
          width: finalWidth,
          height: finalHeight,
        },
        containerStyle,
      ]}
    >
      <IconComponent
        width="100%"
        height="100%"
        {...svgProps}
      />
    </View>
  );
});

Icon.displayName = 'Icon';
