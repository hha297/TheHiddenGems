/**
 * Brand and semantic color tokens — Modern Nature Editorial
 * Source of truth: docs/DESIGN.MD
 */

export const brandColors = {
  primary: '#174C3C',
  primaryHover: '#123D30',
  primarySoft: '#E2ECE6',
  accent: '#A8D96C',
  accentSoft: '#EDF5DF',
  accentWarm: '#C9784E',
} as const;

export const surfaceColors = {
  /** Cool near-white page background — less yellow than legacy ivory. */
  canvas: '#F5F6F3',
  surface: '#FFFFFF',
  surfaceSoft: '#EEF0EC',
  surfaceMuted: '#E6E8E3',
  surfaceDark: '#242820',
  border: '#D5D8D1',
  borderStrong: '#B4B9AF',
  overlay: 'rgba(20, 28, 22, 0.48)',
} as const;

export const textColors = {
  ink: '#242820',
  body: '#4D5148',
  muted: '#70756A',
  subtle: '#92978B',
  onPrimary: '#FFFFFF',
  onDark: '#FFFFFF',
  disabled: '#92978B',
} as const;

export const semanticColors = {
  success: '#287A55',
  successSoft: '#E0EFE5',
  warning: '#A86616',
  warningSoft: '#F7EEDB',
  danger: '#B83E36',
  dangerSoft: '#F7E4E1',
  info: '#286B8A',
  infoSoft: '#E2EFF4',
  focusRing: 'rgba(23, 76, 60, 0.28)',
} as const;

export const colors = {
  ...brandColors,
  ...surfaceColors,
  ...textColors,
  ...semanticColors,
} as const;

export type BrandColor = keyof typeof brandColors;
export type SurfaceColor = keyof typeof surfaceColors;
export type TextColor = keyof typeof textColors;
export type SemanticColor = keyof typeof semanticColors;
export type ColorToken = keyof typeof colors;
