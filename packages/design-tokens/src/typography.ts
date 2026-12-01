/**
 * Typography tokens — Darker Grotesque + Tiny5 logo.
 * Sized up for Darker Grotesque’s small optical size / thin weight.
 */

export const fontFamilies = {
  sans: 'var(--font-sans-face), ui-sans-serif, system-ui, sans-serif',
  serif: 'var(--font-sans-face), ui-sans-serif, system-ui, sans-serif',
  mono: 'var(--font-sans-face), ui-sans-serif, system-ui, sans-serif',
  logo: 'var(--font-logo-face), var(--font-sans-face), ui-sans-serif, system-ui, sans-serif',
} as const;

/** Native font family names (loaded via Expo / linked assets). */
export const nativeFontFamilies = {
  sans: 'DarkerGrotesque',
  sansMedium: 'DarkerGrotesque-Medium',
  sansSemiBold: 'DarkerGrotesque-SemiBold',
  sansBold: 'DarkerGrotesque-Bold',
  serif: 'DarkerGrotesque-Regular',
  logo: 'Tiny5-Regular',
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
    fontSize: 60,
    fontSizeMobile: 44,
    fontWeight: 700,
    lineHeight: 1.08,
  },
  displayLg: {
    fontSize: 44,
    fontSizeMobile: 36,
    fontWeight: 700,
    lineHeight: 1.12,
  },
  headingXl: {
    fontSize: 36,
    fontSizeMobile: 32,
    fontWeight: 700,
    lineHeight: 1.2,
  },
  headingLg: {
    fontSize: 28,
    fontWeight: 700,
    lineHeight: 1.25,
  },
  headingMd: {
    fontSize: 24,
    fontWeight: 650,
    lineHeight: 1.3,
  },
  headingSm: {
    fontSize: 21,
    fontWeight: 650,
    lineHeight: 1.35,
  },
  bodyLg: {
    fontSize: 23,
    fontWeight: 400,
    lineHeight: 1.55,
  },
  bodyMd: {
    fontSize: 21,
    fontWeight: 400,
    lineHeight: 1.5,
  },
  bodySm: {
    fontSize: 19,
    fontWeight: 400,
    lineHeight: 1.5,
  },
  labelMd: {
    fontSize: 19,
    fontWeight: 600,
    lineHeight: 1.35,
  },
  meta: {
    fontSize: 17,
    fontWeight: 500,
    lineHeight: 1.4,
  },
  button: {
    fontSize: 19,
    fontWeight: 650,
    lineHeight: 1,
  },
  caption: {
    fontSize: 17,
    fontWeight: 500,
    lineHeight: 1.4,
  },
} as const satisfies Record<string, TypeScaleToken>;

export type TypographyToken = keyof typeof typography;
