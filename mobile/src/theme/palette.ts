// Color Palette
export const colors = {
  // Primary colors
  indigoBlue: '#3B23A6',
  indigoBlueDark: '#3B23A6',
  indigoBlueTransparent10: 'rgba(59, 35, 166, 0.1)', // For glass effects

  // Background colors
  white: '#FFFFFF',
  lightLavender: '#F8F7FE',
  indigoBlue10: '#EBE9F9', // Indigo Blue 10%
  lavenderBorder: 'rgba(91, 63, 228, 0.08)',

  // Text colors
  textPrimary: '#3B23A6',
  textSecondary: 'rgba(59, 35, 166, 0.6)',
  textLight: '#8E8E93',

  // Accent colors
  mintGreen: '#DFF3E4',
  transparentWhite10: 'rgba(255, 255, 255, 0.1)',
  transparentWhite18: 'rgba(255, 255, 255, 0.18)', // For glass borders
  transparentWhite20: 'rgba(255, 255, 255, 0.2)',

  // System colors
  blue: '#007AFF',
  lightBlue: '#E8F4FF',
  gray: '#E5E5EA',
  softGray: '#F8F7FE',
  borderGray: '#E5E5EA',
  darkGray: '#1C1C1E',
  redDestructive: '#F22000',
  red: '#FF3B30',
  lightRed: '#FFEBEE',
  green: '#34C759',
};

// Typography styles
export const typography = {
  // Title Bold 16px
  titleBold: {
    fontFamily: 'Satoshi',
    fontSize: 16,
    fontWeight: '700' as '700',
    lineHeight: 20,
  },

  // Body Regular 16px
  bodyRegular: {
    fontFamily: 'Satoshi',
    fontSize: 16,
    fontWeight: '400' as '400',
    lineHeight: 22, // 137.5% line height - prevents descender clipping
  },

  // Small Bold 14px
  smallBold: {
    fontFamily: 'Satoshi',
    fontSize: 14,
    fontWeight: '700' as '700',
    lineHeight: 18,
  },

  // Balance amount
  balanceAmount: {
    fontFamily: 'Satoshi',
    fontSize: 40,
    fontWeight: '700' as '700',
    lineHeight: 54,
  },

  // Section Title
  sectionTitle: {
    fontFamily: 'Satoshi',
    fontSize: 18,
    fontWeight: '600' as '600',
    lineHeight: 24,
  },

  // Button Text
  buttonText: {
    fontFamily: 'Satoshi',
    fontSize: 14,
    fontWeight: '500' as '500',
    lineHeight: 18,
  },

  // Button Label
  buttonLabel: {
    fontFamily: 'Satoshi',
    fontSize: 14,
    fontWeight: '500' as '500',
    lineHeight: 18,
  },

  // Body Small
  bodySmall: {
    fontFamily: 'Satoshi',
    fontSize: 14,
    fontWeight: '400' as '400',
    lineHeight: 18,
  },

  // Card Title
  cardTitle: {
    fontFamily: 'Satoshi',
    fontSize: 16,
    fontWeight: '600' as '600',
    lineHeight: 20,
  },

  // Price Value
  priceValue: {
    fontFamily: 'Satoshi',
    fontSize: 18,
    fontWeight: '700' as '700',
    lineHeight: 24,
  },
};
