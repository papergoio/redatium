import React from 'react';
import { View } from 'react-native';
import Svg, { Rect, Pattern, Defs } from 'react-native-svg';
import { useTheme } from '../../../theme/useTheme';

interface PixelPatternProps {
  width: number;
  height: number;
  pixelSize?: number;
  color?: string;
  opacity?: number;
}

export const PixelPattern: React.FC<PixelPatternProps> = ({
  width,
  height,
  pixelSize = 8,
  color,
  opacity = 0.3,
}) => {
  const { theme } = useTheme();
  const patternColor = color || theme.colors.pixelPattern;

  return (
    <Svg
      width={width}
      height={height}
      style={{ position: 'absolute', bottom: 0, left: 0 }}
    >
      <Defs>
        <Pattern
          id="pixelPattern"
          x={0}
          y={0}
          width={pixelSize * 2}
          height={pixelSize * 2}
          patternUnits="userSpaceOnUse"
        >
          <Rect
            x={0}
            y={0}
            width={pixelSize}
            height={pixelSize}
            fill={patternColor}
            opacity={opacity}
          />
          <Rect
            x={pixelSize}
            y={pixelSize}
            width={pixelSize}
            height={pixelSize}
            fill={patternColor}
            opacity={opacity}
          />
        </Pattern>
      </Defs>
      <Rect
        x={0}
        y={0}
        width={width}
        height={height}
        fill="url(#pixelPattern)"
      />
    </Svg>
  );
};
