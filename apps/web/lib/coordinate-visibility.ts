/**
 * Public coordinate policy (P5).
 * Canonical coords stay in DB; public payloads must use this redaction.
 */

import type { Coordinates } from '@hiddengems/types';

export const COORDINATE_VISIBILITY = ['exact', 'approximate', 'hidden'] as const;
export type CoordinateVisibility = (typeof COORDINATE_VISIBILITY)[number];

/** ~100m grid — enough for area discovery without exact pin. */
export const APPROXIMATE_COORD_DECIMALS = 3;

export function isCoordinateVisibility(value: unknown): value is CoordinateVisibility {
  return (
    typeof value === 'string' &&
    (COORDINATE_VISIBILITY as readonly string[]).includes(value)
  );
}

export function roundCoordinate(value: number, decimals = APPROXIMATE_COORD_DECIMALS): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function toPublicCoordinates(
  coordinates: Coordinates | null | undefined,
  visibility: CoordinateVisibility | null | undefined,
  opts: { canSeeExact: boolean },
): Coordinates | null {
  if (!coordinates) return null;
  if (opts.canSeeExact) return coordinates;
  const policy = visibility ?? 'exact';
  if (policy === 'hidden') return null;
  if (policy === 'approximate') {
    return {
      latitude: roundCoordinate(coordinates.latitude),
      longitude: roundCoordinate(coordinates.longitude),
    };
  }
  return coordinates;
}

/**
 * True when the public representation must not be treated as a turn-by-turn pin.
 */
export function coordinatesAreApproximateOnly(
  visibility: CoordinateVisibility | null | undefined,
  opts: { canSeeExact: boolean },
): boolean {
  if (opts.canSeeExact) return false;
  return (visibility ?? 'exact') === 'approximate';
}
