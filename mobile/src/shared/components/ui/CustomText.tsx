import React from "react";
import { Text, TextStyle, TextProps as RNTextProps } from "react-native";
import { useTheme } from "../../../theme/useTheme";
import { TextStyles, TextStyleKey } from "../../../theme/textStyles";

interface CustomTextProps extends RNTextProps {
  textStyle?: TextStyleKey;
  color?: string;
  align?: "left" | "center" | "right" | "justify";
  uppercase?: boolean;
  lowercase?: boolean;
  capitalize?: boolean;
  underline?: boolean;
  italic?: boolean;
  children: React.ReactNode;
}

export const CustomText: React.FC<CustomTextProps> = ({
  textStyle = "body",
  color,
  align,
  uppercase = false,
  lowercase = false,
  capitalize = false,
  underline = false,
  italic = false,
  style,
  children,
  ...props
}) => {
  const { theme } = useTheme();

  // Get base styles from TextStyles
  const baseStyles = TextStyles[textStyle] || TextStyles.body;

  // Build final text style
  const finalStyle: TextStyle = {
    ...baseStyles,
    color: color || theme.colors.text,
    ...(align && { textAlign: align }),
    ...(underline && { textDecorationLine: "underline" }),
    ...(italic && { fontStyle: "italic" }),
  };

  // Transform text if needed
  let processedText = children;
  if (typeof children === "string") {
    if (uppercase) processedText = children.toUpperCase();
    else if (lowercase) processedText = children.toLowerCase();
    else if (capitalize) {
      processedText = children.charAt(0).toUpperCase() + children.slice(1);
    }
  }

  return (
    <Text style={[finalStyle, style]} {...props}>
      {processedText}
    </Text>
  );
};

// Convenience components for common text styles
export const Heading1: React.FC<Omit<CustomTextProps, "textStyle">> = (
  props
) => <CustomText textStyle="h1" {...props} />;

export const Heading2: React.FC<Omit<CustomTextProps, "textStyle">> = (
  props
) => <CustomText textStyle="h2" {...props} />;

export const Heading3: React.FC<Omit<CustomTextProps, "textStyle">> = (
  props
) => <CustomText textStyle="h3" {...props} />;

export const Title: React.FC<Omit<CustomTextProps, "textStyle">> = (props) => (
  <CustomText textStyle="title" {...props} />
);

export const Subtitle: React.FC<Omit<CustomTextProps, "textStyle">> = (
  props
) => <CustomText textStyle="subtitle" {...props} />;

export const Body: React.FC<Omit<CustomTextProps, "textStyle">> = (props) => (
  <CustomText textStyle="body" {...props} />
);

export const BodyBold: React.FC<Omit<CustomTextProps, "textStyle">> = (
  props
) => <CustomText textStyle="bodyBold" {...props} />;

export const Caption: React.FC<Omit<CustomTextProps, "textStyle">> = (
  props
) => <CustomText textStyle="caption" {...props} />;

export const ButtonText: React.FC<Omit<CustomTextProps, "textStyle">> = (
  props
) => <CustomText textStyle="button" {...props} />;
