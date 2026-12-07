/**
 * 4px-base spacing scale
 * Source of truth: docs/DESIGN.MD
 */

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  section: 64,
  sectionMobile: 40,
} as const;

export const layout = {
  pageGutterMobile: 20,
  pageGutterTablet: 32,
  pageGutterDesktop: 40,
  contentMaxReading: 760,
  /** Aligns with AppNavbar chrome — shared app + marketing max width. */
  contentMaxStandard: 1600,
  cardPaddingMobile: 16,
  cardPaddingDesktop: 24,
  touchTargetMin: 44,
} as const;

export type SpacingToken = keyof typeof spacing;
export type LayoutToken = keyof typeof layout;
