/**
 * Spacing constants for consistent spacing throughout the app
 * Use these instead of hardcoded values
 */
export const Spacing = {
  // Base spacing units
  SPACING_4: 4,
  SPACING_8: 8,
  SPACING_12: 12,
  SPACING_16: 16,
  SPACING_20: 20,
  SPACING_24: 24,
  SPACING_32: 32,
  SPACING_40: 40,
  SPACING_48: 48,
  SPACING_56: 56,

  // Common specific spacings
  SCREEN_PADDING: 24,
  BUTTON_HEIGHT: 48,
  BUTTON_RADIUS: 30,
  CARD_RADIUS: 16,
  CARD_PADDING: 16,
  SECTION_GAP: 24,
  ITEM_GAP: 16,
} as const;

export type SpacingKey = keyof typeof Spacing;
