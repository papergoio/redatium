import React from 'react';
import { View, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { RedatiumLogoIcon } from '../../../assets/icons';
import { CustomText } from '../ui/CustomText';
import { colors } from '../../../theme/palette';
import { Spacing } from '../../styles/Constants';

export interface RedatiumBrandProps {
  /**
   * Size of the logo icon
   */
  iconSize?: {
    width: number;
    height: number;
  };
  /**
   * Size of the logo box container
   */
  boxSize?: {
    width: number;
    height: number;
  };
  /**
   * Border radius of the logo box
   */
  boxBorderRadius?: number;
  /**
   * Background color of the logo box
   */
  boxBackgroundColor?: string;
  /**
   * Text to display next to the logo (defaults to "Redatium")
   */
  text?: string;
  /**
   * Text style from CustomText (h1, h2, body, etc.)
   */
  textStyle?: 'h1' | 'h2' | 'h3' | 'large' | 'body' | 'subtitle' | 'small';
  /**
   * Text color
   */
  textColor?: string;
  /**
   * Additional text styles
   */
  textExtraStyle?: TextStyle;
  /**
   * Gap between logo box and text
   */
  gap?: number;
  /**
   * Hide the text (show only logo box)
   */
  hideText?: boolean;
  /**
   * Container style
   */
  containerStyle?: ViewStyle;
  /**
   * Logo box style override
   */
  boxStyle?: ViewStyle;
}

export const RedatiumBrand: React.FC<RedatiumBrandProps> = ({
  iconSize = { width: 24, height: 30 },
  boxSize = { width: 44, height: 44 },
  boxBorderRadius = 5,
  boxBackgroundColor = colors.white,
  text = 'Redatium',
  textStyle = 'h2',
  textColor = colors.white,
  textExtraStyle,
  gap = Spacing.SPACING_16,
  hideText = false,
  containerStyle,
  boxStyle,
}) => {
  return (
    <View style={[styles.container, containerStyle]}>
      <View
        style={[
          styles.logoBox,
          {
            width: boxSize.width,
            height: boxSize.height,
            borderRadius: boxBorderRadius,
            backgroundColor: boxBackgroundColor,
            marginRight: hideText ? 0 : gap,
          },
          boxStyle,
        ]}
      >
        <RedatiumLogoIcon width={iconSize.width} height={iconSize.height} />
      </View>

      {!hideText && (
        <CustomText
          textStyle={textStyle}
          color={textColor}
          style={[styles.text, textExtraStyle]}
        >
          {text}
        </CustomText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoBox: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    fontWeight: '700',
  },
});
