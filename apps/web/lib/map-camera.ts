import type { Coordinates } from '@hiddengems/types';
import { isValidRouteCoordinate } from '@hiddengems/api/mapbox';

/**
 * Camera ownership for DiscoveryMap.
 *
 * Priority (high → low):
 * 1. user — explicit pan/zoom/rotate/pitch or Locate Me
 * 2. app — collection framing, place focus, search focus
 * 3. gps — automatic geolocation recenter
 * 4. free — nothing claimed yet
 *
 * A lower-priority owner must never move the camera while a higher one holds it.
 */
export type CameraOwner = 'free' | 'gps' | 'app' | 'user';

const OWNER_RANK: Record<CameraOwner, number> = {
  free: 0,
  gps: 1,
  app: 2,
  user: 3,
};

export function canCameraOwnerTakeOver(
  current: CameraOwner,
  next: CameraOwner,
): boolean {
  return OWNER_RANK[next] >= OWNER_RANK[current];
}

export function shouldAllowAutomaticGpsCamera(owner: CameraOwner): boolean {
  return owner === 'free' || owner === 'gps';
}

export type CameraPadding = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

/** Padding so collection markers stay clear of chrome + collection panel. */
export function collectionCameraPadding(viewportWidth: number): CameraPadding {
  const narrow = viewportWidth < 768;
  return {
    top: narrow ? 120 : 140,
    bottom: narrow ? 160 : 140,
    left: narrow ? 28 : 56,
    right: narrow ? 28 : 72,
  };
}

export type LngLatBoundsTuple = [[number, number], [number, number]];

/**
 * Bounds for camera fit. Handles antimeridian when the point cloud spans >180°
 * by choosing the smaller longitude arc (shift longitudes into a contiguous band).
 */
export function boundsForCoordinates(
  points: Coordinates[],
): LngLatBoundsTuple | null {
  const valid = points.filter(isValidRouteCoordinate);
  if (valid.length === 0) return null;

  const first = valid[0]!;
  if (valid.length === 1) {
    return [
      [first.longitude, first.latitude],
      [first.longitude, first.latitude],
    ];
  }

  let minLat = first.latitude;
  let maxLat = first.latitude;
  for (const point of valid) {
    minLat = Math.min(minLat, point.latitude);
    maxLat = Math.max(maxLat, point.latitude);
  }

  const lngs = valid.map((point) => point.longitude);
  let minLng = Math.min(...lngs);
  let maxLng = Math.max(...lngs);

  if (maxLng - minLng > 180) {
    // Shift longitudes so the denser hemisphere is contiguous in [0, 360).
    const shifted = lngs.map((lng) => (lng < 0 ? lng + 360 : lng));
    const shiftMin = Math.min(...shifted);
    const shiftMax = Math.max(...shifted);
    if (shiftMax - shiftMin <= 180) {
      minLng = shiftMin > 180 ? shiftMin - 360 : shiftMin;
      maxLng = shiftMax > 180 ? shiftMax - 360 : shiftMax;
      // Ensure west < east for Mapbox when the band crosses the antimeridian.
      if (minLng > maxLng) {
        return [
          [minLng, minLat],
          [maxLng + 360, maxLat],
        ];
      }
    }
  }

  return [
    [minLng, minLat],
    [maxLng, maxLat],
  ];
}

export function validCollectionCoordinates(
  places: Array<{ coordinates: Coordinates }>,
): Coordinates[] {
  const out: Coordinates[] = [];
  for (const place of places) {
    if (!isValidRouteCoordinate(place.coordinates)) continue;
    out.push(place.coordinates);
  }
  return out;
}
