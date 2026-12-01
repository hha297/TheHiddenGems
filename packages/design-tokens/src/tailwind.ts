import { colors } from './colors.js';
import { fontFamilies, typography } from './typography.js';
import { layout, spacing } from './spacing.js';
import { radii } from './radii.js';
import { shadows } from './shadows.js';

/**
 * Tailwind CSS v4-friendly theme extension values.
 * Apps map these into @theme or tailwind.config as needed.
 */
export const tailwindTheme = {
  colors: {
    primary: colors.primary,
    'primary-hover': colors.primaryHover,
    'primary-soft': colors.primarySoft,
    accent: colors.accent,
    'accent-soft': colors.accentSoft,
    'accent-warm': colors.accentWarm,
    canvas: colors.canvas,
    surface: colors.surface,
    'surface-soft': colors.surfaceSoft,
    'surface-muted': colors.surfaceMuted,
    'surface-dark': colors.surfaceDark,
    border: colors.border,
    'border-strong': colors.borderStrong,
    ink: colors.ink,
    body: colors.body,
    muted: colors.muted,
    subtle: colors.subtle,
    success: colors.success,
    'success-soft': colors.successSoft,
    warning: colors.warning,
    'warning-soft': colors.warningSoft,
    danger: colors.danger,
    'danger-soft': colors.dangerSoft,
    info: colors.info,
    'info-soft': colors.infoSoft,
  },
  fontFamily: {
    sans: fontFamilies.sans.split(', '),
    serif: fontFamilies.serif.split(', '),
    mono: fontFamilies.mono.split(', '),
    logo: fontFamilies.logo.split(', '),
  },
  fontSize: Object.fromEntries(
    Object.entries(typography).map(([key, value]) => [
      key,
      [
        `${value.fontSize}px`,
        {
          lineHeight: String(value.lineHeight),
          fontWeight: String(value.fontWeight),
        },
      ],
    ]),
  ),
  spacing: Object.fromEntries(
    Object.entries(spacing).map(([key, value]) => [key, `${value}px`]),
  ),
  borderRadius: Object.fromEntries(
    Object.entries(radii).map(([key, value]) => [
      key,
      key === 'full' ? '9999px' : `${value}px`,
    ]),
  ),
  boxShadow: {
    low: shadows.low,
    medium: shadows.medium,
    high: shadows.high,
  },
  maxWidth: {
    reading: `${layout.contentMaxReading}px`,
    content: `${layout.contentMaxStandard}px`,
  },
} as const;
