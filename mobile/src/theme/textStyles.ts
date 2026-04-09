import { TextStyle } from 'react-native';

export const TextStyles = {
  // Large text styles
  large: {
    fontSize: 40,
    fontWeight: '700' as '700',
    lineHeight: 48,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  largeMedium: {
    fontSize: 40,
    fontWeight: '500' as '500',
    lineHeight: 48,
    fontFamily: 'Satoshi-Medium',
  } as TextStyle,

  largeRegular: {
    fontSize: 40,
    fontWeight: '400' as '400',
    lineHeight: 48,
    fontFamily: 'Satoshi-Regular',
  } as TextStyle,

  // Heading styles
  h1: {
    fontSize: 48,
    fontWeight: '700' as '700',
    lineHeight: 56,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  h2: {
    fontSize: 40,
    fontWeight: '700' as '700',
    lineHeight: 48,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  h3: {
    fontSize: 32,
    fontWeight: '700' as '700',
    lineHeight: 40,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  h4: {
    fontSize: 28,
    fontWeight: '600' as '600',
    lineHeight: 36,
    fontFamily: 'Satoshi-Medium',
  } as TextStyle,

  h5: {
    fontSize: 24,
    fontWeight: '600' as '600',
    lineHeight: 32,
    fontFamily: 'Satoshi-Medium',
  } as TextStyle,

  h6: {
    fontSize: 20,
    fontWeight: '600' as '600',
    lineHeight: 28,
    fontFamily: 'Satoshi-Medium',
  } as TextStyle,

  // Title styles
  title: {
    fontSize: 40,
    fontWeight: '700' as '700',
    lineHeight: 48,
    letterSpacing: -0.3,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  titleMedium: {
    fontSize: 32,
    fontWeight: '700' as '700',
    lineHeight: 40,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  titleSmall: {
    fontSize: 24,
    fontWeight: '700' as '700',
    lineHeight: 32,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  // Subtitle styles
  subtitle: {
    fontSize: 16,
    fontWeight: '400' as '400',
    lineHeight: 22,
    letterSpacing: 0,
    fontFamily: 'Inter-Regular',
  } as TextStyle,

  subtitleMedium: {
    fontSize: 20,
    fontWeight: '500' as '500',
    lineHeight: 28,
    fontFamily: 'Satoshi-Medium',
  } as TextStyle,

  subtitleBold: {
    fontSize: 20,
    fontWeight: '700' as '700',
    lineHeight: 28,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  // Body text styles
  bodyLarge: {
    fontSize: 18,
    fontWeight: '400' as '400',
    lineHeight: 26,
    fontFamily: 'Satoshi-Regular',
  } as TextStyle,

  bodyLargeMedium: {
    fontSize: 18,
    fontWeight: '500' as '500',
    lineHeight: 26,
    fontFamily: 'Satoshi-Medium',
  } as TextStyle,

  bodyLargeBold: {
    fontSize: 18,
    fontWeight: '700' as '700',
    lineHeight: 26,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  body: {
    fontSize: 16,
    fontWeight: '400' as '400',
    lineHeight: 24,
    fontFamily: 'Satoshi-Regular',
  } as TextStyle,

  bodyMedium: {
    fontSize: 16,
    fontWeight: '500' as '500',
    lineHeight: 24,
    fontFamily: 'Satoshi-Medium',
  } as TextStyle,

  bodyBold: {
    fontSize: 16,
    fontWeight: '700' as '700',
    lineHeight: 24,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  bodySmall: {
    fontSize: 14,
    fontWeight: '400' as '400',
    lineHeight: 20,
    fontFamily: 'Satoshi-Regular',
  } as TextStyle,

  bodySmallMedium: {
    fontSize: 14,
    fontWeight: '500' as '500',
    lineHeight: 20,
    fontFamily: 'Satoshi-Medium',
  } as TextStyle,

  bodySmallBold: {
    fontSize: 14,
    fontWeight: '700' as '700',
    lineHeight: 20,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  // Caption styles
  caption: {
    fontSize: 12,
    fontWeight: '400' as '400',
    lineHeight: 18,
    fontFamily: 'Satoshi-Regular',
  } as TextStyle,

  captionMedium: {
    fontSize: 12,
    fontWeight: '500' as '500',
    lineHeight: 18,
    fontFamily: 'Satoshi-Medium',
  } as TextStyle,

  captionBold: {
    fontSize: 12,
    fontWeight: '700' as '700',
    lineHeight: 18,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  // Tiny text
  tiny: {
    fontSize: 10,
    fontWeight: '400' as '400',
    lineHeight: 14,
    fontFamily: 'Satoshi-Regular',
  } as TextStyle,

  tinyMedium: {
    fontSize: 10,
    fontWeight: '500' as '500',
    lineHeight: 14,
    fontFamily: 'Satoshi-Medium',
  } as TextStyle,

  tinyBold: {
    fontSize: 10,
    fontWeight: '700' as '700',
    lineHeight: 14,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  // Button text
  button: {
    fontSize: 16,
    fontWeight: '600' as '600',
    lineHeight: 24,
    fontFamily: 'Inter-SemiBold',
  } as TextStyle,

  buttonLarge: {
    fontSize: 18,
    fontWeight: '600' as '600',
    lineHeight: 26,
    fontFamily: 'Inter-SemiBold',
  } as TextStyle,

  buttonSmall: {
    fontSize: 14,
    fontWeight: '600' as '600',
    lineHeight: 20,
    fontFamily: 'Inter-SemiBold',
  } as TextStyle,

  // Label styles
  label: {
    fontSize: 14,
    fontWeight: '500' as '500',
    lineHeight: 20,
    fontFamily: 'Satoshi-Medium',
  } as TextStyle,

  labelBold: {
    fontSize: 14,
    fontWeight: '700' as '700',
    lineHeight: 20,
    fontFamily: 'Satoshi-Bold',
  } as TextStyle,

  // Link styles
  link: {
    fontSize: 16,
    fontWeight: '500' as '500',
    lineHeight: 24,
    textDecorationLine: 'underline',
    fontFamily: 'Satoshi-Medium',
  } as TextStyle,

  linkSmall: {
    fontSize: 14,
    fontWeight: '500' as '500',
    lineHeight: 20,
    textDecorationLine: 'underline',
    fontFamily: 'Satoshi-Medium',
  } as TextStyle,
} as const;

export type TextStyleKey = keyof typeof TextStyles;
