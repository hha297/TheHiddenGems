import {
  theme as sharedTheme,
  nativeFontFamilies,
  nativeShadows,
  radii,
  spacing,
  layout,
  typography,
  motion,
  zIndex,
  colors,
} from '@hiddengems/design-tokens';
import type { TextStyle } from 'react-native';

/**
 * Mobile theme adapter — consumes shared design tokens only.
 * Do not introduce parallel color/spacing systems in screens.
 */
export const theme = {
  ...sharedTheme,
  fonts: nativeFontFamilies,
  radii,
  spacing,
  layout,
  shadows: nativeShadows,
  motion,
  zIndex,
  colors,
  typography,
} as const;

export type AppTheme = typeof theme;

type TypeScaleKey = keyof typeof typography;

const weightToFamily: Record<number, string> = {
  400: nativeFontFamilies.sans,
  500: nativeFontFamilies.sansMedium,
  600: nativeFontFamilies.sansSemiBold,
  650: nativeFontFamilies.sansSemiBold,
  700: nativeFontFamilies.sansBold,
};

/**
 * Resolve a design-token type scale into React Native TextStyle.
 * Uses mobile fontSize when provided by the token.
 */
export function typeStyle(token: TypeScaleKey, overrides?: TextStyle): TextStyle {
  const scale = typography[token] as {
    fontSize: number;
    fontSizeMobile?: number;
    fontWeight: number;
    lineHeight: number;
    letterSpacing?: number;
  };
  const fontSize = scale.fontSizeMobile ?? scale.fontSize;
  const fontFamily = weightToFamily[scale.fontWeight] ?? nativeFontFamilies.sans;

  return {
    fontFamily,
    fontSize,
    lineHeight: Math.round(fontSize * scale.lineHeight),
    letterSpacing: scale.letterSpacing ?? 0,
    ...overrides,
  };
}

export const logoTypeStyle: TextStyle = {
  fontFamily: nativeFontFamilies.logo,
  fontSize: 22,
  lineHeight: 28,
  letterSpacing: 0.5,
};
