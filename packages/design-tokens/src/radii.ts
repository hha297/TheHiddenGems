/**
 * Border radius scale
 * Source of truth: docs/DESIGN.MD
 */

export const radii = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 9999,
} as const;

export type RadiusToken = keyof typeof radii;
