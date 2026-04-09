export const FontFamily = {
  SATOSHI_REGULAR: 'Satoshi-Regular',
  SATOSHI_MEDIUM: 'Satoshi-Medium',
  SATOSHI_BOLD: 'Satoshi-Bold',
  SATOSHI_BLACK: 'Satoshi-Black',
  INTER_REGULAR: 'Inter-Regular',
  INTER_MEDIUM: 'Inter-Medium',
  INTER_SEMIBOLD: 'Inter-SemiBold',
  INTER_BOLD: 'Inter-Bold',
} as const;

export const FontWeight = {
  REGULAR: '400' as '400',
  MEDIUM: '500' as '500',
  SEMIBOLD: '600' as '600',
  BOLD: '700' as '700',
  BLACK: '900' as '900',
} as const;

export const FontSize = {
  // Headings
  H1: 48,
  H2: 40,
  H3: 32,
  H4: 28,
  H5: 24,
  H6: 20,

  // Body
  BODY_LARGE: 18,
  BODY: 16,
  BODY_SMALL: 14,

  // Others
  CAPTION: 12,
  TINY: 10,

  // Special sizes from design
  TITLE: 40,
  SUBTITLE: 20,
} as const;

export const LineHeight = {
  TIGHT: 1.2,
  NORMAL: 1.5,
  RELAXED: 1.75,

  // Specific values from design
  H1: 56,
  H2: 48,
  H3: 40,
  TITLE: 48,
  BODY: 24,
  SUBTITLE: 28,
} as const;

export const LetterSpacing = {
  TIGHT: -0.03, // -3%
  NORMAL: 0,
  WIDE: 0.02,
  WIDER: 0.05,
} as const;

// Typography presets based on the design system
export const Typography = {
  h1: {
    fontFamily: FontFamily.SATOSHI_BOLD,
    fontSize: FontSize.H1,
    fontWeight: FontWeight.BOLD,
    lineHeight: LineHeight.H1,
  },
  h2: {
    fontFamily: FontFamily.SATOSHI_BOLD,
    fontSize: FontSize.H2,
    fontWeight: FontWeight.BOLD,
    lineHeight: LineHeight.H2,
  },
  h3: {
    fontFamily: FontFamily.SATOSHI_BOLD,
    fontSize: FontSize.H3,
    fontWeight: FontWeight.BOLD,
    lineHeight: LineHeight.H3,
  },
  title: {
    fontFamily: FontFamily.SATOSHI_BOLD,
    fontSize: FontSize.TITLE,
    fontWeight: FontWeight.BOLD,
    lineHeight: LineHeight.TITLE,
    letterSpacing: LetterSpacing.TIGHT,
  },
  subtitle: {
    fontFamily: FontFamily.SATOSHI_REGULAR,
    fontSize: FontSize.SUBTITLE,
    fontWeight: FontWeight.REGULAR,
    lineHeight: LineHeight.SUBTITLE,
  },
  body: {
    fontFamily: FontFamily.SATOSHI_REGULAR,
    fontSize: FontSize.BODY,
    fontWeight: FontWeight.REGULAR,
    lineHeight: LineHeight.BODY,
  },
  bodyBold: {
    fontFamily: FontFamily.SATOSHI_BOLD,
    fontSize: FontSize.BODY,
    fontWeight: FontWeight.BOLD,
    lineHeight: LineHeight.BODY,
  },
  caption: {
    fontFamily: FontFamily.SATOSHI_REGULAR,
    fontSize: FontSize.CAPTION,
    fontWeight: FontWeight.REGULAR,
    lineHeight: FontSize.CAPTION * LineHeight.NORMAL,
  },
  button: {
    fontFamily: FontFamily.INTER_SEMIBOLD,
    fontSize: FontSize.BODY,
    fontWeight: FontWeight.SEMIBOLD,
    lineHeight: LineHeight.BODY,
  },
} as const;

export type TypographyVariant = keyof typeof Typography;
