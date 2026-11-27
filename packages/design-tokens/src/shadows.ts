/**
 * Elevation tokens — prefer subtle borders; shadows for floating UI only
 * Source of truth: docs/DESIGN.MD
 */

export const shadows = {
  none: 'none',
  low: '0 1px 2px rgba(36, 40, 32, 0.06)',
  medium: '0 4px 12px rgba(36, 40, 32, 0.10)',
  high: '0 12px 32px rgba(36, 40, 32, 0.16)',
} as const;

/** React Native shadow style fragments (iOS-oriented; Android uses elevation). */
export const nativeShadows = {
  low: {
    shadowColor: '#242820',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  medium: {
    shadowColor: '#242820',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  high: {
    shadowColor: '#242820',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 32,
    elevation: 8,
  },
} as const;

export type ShadowToken = keyof typeof shadows;
