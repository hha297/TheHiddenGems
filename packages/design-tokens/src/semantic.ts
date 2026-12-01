import { colors } from './colors.js';
import { layout } from './spacing.js';

/**
 * Semantic theme roles — light and dark.
 * Components should consume theme roles, not raw brand hex values.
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

export const darkTheme = {
  mode: 'dark' as const,
  color: {
    background: '#161914',
    surface: '#1F231C',
    surfaceSoft: '#2A2F27',
    surfaceMuted: '#32382F',
    surfaceInverse: '#F3F2EA',
    border: '#3A4037',
    borderStrong: '#525A4C',
    overlay: 'rgba(8, 10, 8, 0.64)',
    text: '#F3F2EA',
    textBody: '#C9CDC2',
    textMuted: '#9AA193',
    textSubtle: '#7A8172',
    textDisabled: '#6A7163',
    textOnPrimary: '#FFFFFF',
    textOnDark: '#FFFFFF',
    primary: '#A8D96C',
    primaryHover: '#97C75C',
    primarySoft: '#243328',
    accent: '#A8D96C',
    accentSoft: '#243328',
    accentWarm: '#C9784E',
    success: '#4CAF7A',
    successSoft: '#1E3328',
    warning: '#D09A4A',
    warningSoft: '#33271A',
    danger: '#D96B63',
    dangerSoft: '#33201E',
    info: '#5B9BB5',
    infoSoft: '#1C2C33',
    focusRing: 'rgba(168, 217, 108, 0.32)',
  },
  interaction: {
    touchTargetMin: layout.touchTargetMin,
  },
} as const;

export type Theme = typeof lightTheme | typeof darkTheme;
export type ThemeColor = keyof typeof lightTheme.color;
export type ThemeMode = Theme['mode'];

/** Default export for current product theme. */
export const theme = lightTheme;

export function getTheme(mode: ThemeMode): Theme {
  return mode === 'dark' ? darkTheme : lightTheme;
}
