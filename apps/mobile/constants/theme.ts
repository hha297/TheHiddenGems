import { theme as sharedTheme, nativeFontFamilies, nativeShadows, radii, spacing } from '@hiddengems/design-tokens';

/**
 * Mobile theme adapter — consumes shared design tokens.
 */
export const theme = {
  ...sharedTheme,
  fonts: nativeFontFamilies,
  radii,
  spacing,
  shadows: nativeShadows,
} as const;
