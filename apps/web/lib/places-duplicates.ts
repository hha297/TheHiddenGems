import type { Coordinates, PlaceSummary } from '@hiddengems/types';

function distanceMeters(a: Coordinates, b: Coordinates): number {
  const dlat = (a.latitude - b.latitude) * 111_320;
  const dlng =
    (a.longitude - b.longitude) * 111_320 * Math.cos((a.latitude * Math.PI) / 180);
  return Math.sqrt(dlat * dlat + dlng * dlng);
}

/** Nearest community place within radius, or null. */
export function findNearestPlace(
  places: PlaceSummary[],
  coordinates: Coordinates,
  radiusMeters = 70,
): PlaceSummary | null {
  let best: PlaceSummary | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const place of places) {
    const distance = distanceMeters(place.coordinates, coordinates);
    if (distance <= radiusMeters && distance < bestDistance) {
      best = place;
      bestDistance = distance;
    }
  }
  return best;
}

/** Rough proximity duplicate check using already-loaded viewport places (client fallback). */
export function findNearbyDuplicates(
  places: PlaceSummary[],
  name: string,
  coordinates: Coordinates,
  radiusMeters = 80,
): PlaceSummary[] {
  const normalized = name.trim().toLowerCase();
  return places.filter((place) => {
    const distance = distanceMeters(place.coordinates, coordinates);
    if (distance > radiusMeters) return false;
    if (!normalized) return true;
    return (
      place.name.toLowerCase().includes(normalized) ||
      normalized.includes(place.name.toLowerCase())
    );
  });
}
