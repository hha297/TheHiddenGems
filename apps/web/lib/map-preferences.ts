import type { MapStyleId } from '@hiddengems/types';

export const MAP_STYLE_PREF_KEY = 'hiddengems.mapStyle';
export const DISTANCE_UNIT_PREF_KEY = 'hiddengems.distanceUnit';

export type DistanceUnit = 'km' | 'mi';

const MAP_STYLES: readonly MapStyleId[] = [
  'standard',
  'satellite',
  'outdoors',
  'light',
  'dark',
];

export function isMapStyleId(value: string | null | undefined): value is MapStyleId {
  return Boolean(value && (MAP_STYLES as readonly string[]).includes(value));
}

export function readMapStylePreference(fallback: MapStyleId = 'standard'): MapStyleId {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(MAP_STYLE_PREF_KEY);
    return isMapStyleId(raw) ? raw : fallback;
  } catch {
    return fallback;
  }
}

export function writeMapStylePreference(styleId: MapStyleId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MAP_STYLE_PREF_KEY, styleId);
  } catch {
    /* ignore quota / private mode */
  }
}

export function readDistanceUnitPreference(fallback: DistanceUnit = 'km'): DistanceUnit {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(DISTANCE_UNIT_PREF_KEY);
    return raw === 'mi' || raw === 'km' ? raw : fallback;
  } catch {
    return fallback;
  }
}

export function writeDistanceUnitPreference(unit: DistanceUnit): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DISTANCE_UNIT_PREF_KEY, unit);
  } catch {
    /* ignore quota / private mode */
  }
}

/** Format route/map distances using the user's preferred unit. */
export function formatDistanceMeters(
  meters: number,
  locale: string,
  unit: DistanceUnit = 'km',
): string {
  if (unit === 'mi') {
    const miles = meters / 1609.344;
    if (miles >= 0.1) {
      return new Intl.NumberFormat(locale, {
        style: 'unit',
        unit: 'mile',
        unitDisplay: 'short',
        maximumFractionDigits: miles >= 10 ? 0 : 1,
      }).format(miles);
    }
    return new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: 'foot',
      unitDisplay: 'short',
      maximumFractionDigits: 0,
    }).format(Math.round(meters * 3.28084));
  }

  if (meters >= 1000) {
    return new Intl.NumberFormat(locale, {
      style: 'unit',
      unit: 'kilometer',
      unitDisplay: 'short',
      maximumFractionDigits: 1,
    }).format(meters / 1000);
  }
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'meter',
    unitDisplay: 'short',
    maximumFractionDigits: 0,
  }).format(Math.round(meters));
}
