import type { Coordinates, GeoBounds } from '@hiddengems/types';

const EARTH_RADIUS_M = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Haversine distance in meters between two WGS84 coordinates. */
export function distanceMeters(a: Coordinates, b: Coordinates): number {
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}

export function isValidCoordinates(value: Coordinates): boolean {
  return (
    Number.isFinite(value.latitude) &&
    Number.isFinite(value.longitude) &&
    value.latitude >= -90 &&
    value.latitude <= 90 &&
    value.longitude >= -180 &&
    value.longitude <= 180
  );
}

export function isWithinBounds(point: Coordinates, bounds: GeoBounds): boolean {
  const { southWest, northEast } = bounds;
  const withinLat = point.latitude >= southWest.latitude && point.latitude <= northEast.latitude;

  if (southWest.longitude <= northEast.longitude) {
    return (
      withinLat &&
      point.longitude >= southWest.longitude &&
      point.longitude <= northEast.longitude
    );
  }

  // Antimeridian-crossing viewport
  return (
    withinLat &&
    (point.longitude >= southWest.longitude || point.longitude <= northEast.longitude)
  );
}

export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}
