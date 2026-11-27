import { colors } from './colors.js';
import { layout } from './spacing.js';

/**
 * Semantic theme roles for light theme.
 * Structured so a future dark theme can swap values without rewriting components.
 */
export const lightTheme = {
  mode: 'light' as const,
  color: {
    background: colors.canvas,
    surface: colors.surface,
    surfaceSoft: colors.surfaceSoft,
    surfaceMuted: colors.surfaceMuted,
    surfaceInverse: colors.surfaceDark,
    border: colors.border,
    borderStrong: colors.borderStrong,
    overlay: colors.overlay,
    text: colors.ink,
    textBody: colors.body,
    textMuted: colors.muted,
    textSubtle: colors.subtle,
    textDisabled: colors.disabled,
    textOnPrimary: colors.onPrimary,
    textOnDark: colors.onDark,
    primary: colors.primary,
    primaryHover: colors.primaryHover,
    primarySoft: colors.primarySoft,
    accent: colors.accent,
    accentSoft: colors.accentSoft,
    accentWarm: colors.accentWarm,
    success: colors.success,
    successSoft: colors.successSoft,
    warning: colors.warning,
    warningSoft: colors.warningSoft,
    danger: colors.danger,
    dangerSoft: colors.dangerSoft,
    info: colors.info,
    infoSoft: colors.infoSoft,
    focusRing: colors.focusRing,
  },
  interaction: {
    touchTargetMin: layout.touchTargetMin,
  },
} as const;

export type Theme = typeof lightTheme;
export type ThemeColor = keyof typeof lightTheme.color;

/** Default export for current product theme (dark mode deferred). */
export const theme = lightTheme;
