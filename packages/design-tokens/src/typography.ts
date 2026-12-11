/**
 * Typography tokens — JetBrains Mono UI + Tiny5 logo.
 * Scale trimmed ~2px vs prior Darker Grotesque optical bump.
 */

export const fontFamilies = {
  sans: 'var(--font-sans-face), ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  serif: 'var(--font-sans-face), ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  mono: 'var(--font-sans-face), ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  logo: 'var(--font-logo-face), var(--font-sans-face), ui-sans-serif, system-ui, sans-serif',
} as const;

/** Native font family names (loaded via Expo / linked assets). */
export const nativeFontFamilies = {
  sans: 'JetBrainsMono',
  sansMedium: 'JetBrainsMono-Medium',
  sansSemiBold: 'JetBrainsMono-SemiBold',
  sansBold: 'JetBrainsMono-Bold',
  /** Same face as sans — product UI is mono-only; kept for token completeness. */
  serif: 'JetBrainsMono',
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
    fontSize: 18,
    fontWeight: 650,
    lineHeight: 1.35,
  },
  bodyLg: {
    fontSize: 20,
    fontWeight: 400,
    lineHeight: 1.55,
  },
  bodyMd: {
    fontSize: 18,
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
    fontSize: 14,
    fontWeight: 500,
    lineHeight: 1.4,
  },
  button: {
    fontSize: 16,
    fontWeight: 650,
    lineHeight: 1,
  },
  caption: {
    fontSize: 14,
    fontWeight: 500,
    lineHeight: 1.4,
  },
} as const satisfies Record<string, TypeScaleToken>;

export type TypographyToken = keyof typeof typography;
