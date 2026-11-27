/**
 * Typography tokens — Manrope primary, DM Serif Display optional editorial
 * Source of truth: docs/DESIGN.MD
 */

export const fontFamilies = {
  sans: 'Manrope, Inter, -apple-system, system-ui, sans-serif',
  serif: '"DM Serif Display", Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
} as const;

/** Native font family names (loaded via Expo / linked assets). */
export const nativeFontFamilies = {
  sans: 'Manrope',
  sansMedium: 'Manrope-Medium',
  sansSemiBold: 'Manrope-SemiBold',
  sansBold: 'Manrope-Bold',
  serif: 'DMSerifDisplay-Regular',
} as const;

export type TypeScaleToken = {
  fontSize: number;
  fontSizeMobile?: number;
  fontWeight: number;
  lineHeight: number;
  letterSpacing?: number;
};

export const typography = {
  displayXl: {
    fontSize: 56,
    fontSizeMobile: 40,
    fontWeight: 700,
    lineHeight: 1.08,
  },
  displayLg: {
    fontSize: 40,
    fontSizeMobile: 32,
    fontWeight: 700,
    lineHeight: 1.12,
  },
  headingXl: {
    fontSize: 32,
    fontSizeMobile: 28,
    fontWeight: 700,
    lineHeight: 1.2,
  },
  headingLg: {
    fontSize: 24,
    fontWeight: 700,
    lineHeight: 1.25,
  },
  headingMd: {
    fontSize: 20,
    fontWeight: 650,
    lineHeight: 1.3,
  },
  headingSm: {
    fontSize: 17,
    fontWeight: 650,
    lineHeight: 1.35,
  },
  bodyLg: {
    fontSize: 18,
    fontWeight: 400,
    lineHeight: 1.55,
  },
  bodyMd: {
    fontSize: 16,
    fontWeight: 400,
    lineHeight: 1.5,
  },
  bodySm: {
    fontSize: 14,
    fontWeight: 400,
    lineHeight: 1.5,
  },
  labelMd: {
    fontSize: 14,
    fontWeight: 600,
    lineHeight: 1.35,
  },
  meta: {
    fontSize: 12,
    fontWeight: 500,
    lineHeight: 1.4,
  },
  button: {
    fontSize: 14,
    fontWeight: 650,
    lineHeight: 1,
  },
  caption: {
    fontSize: 12,
    fontWeight: 400,
    lineHeight: 1.4,
  },
} as const satisfies Record<string, TypeScaleToken>;

export type TypographyToken = keyof typeof typography;
