import {
  haversineMeters,
  isValidRouteCoordinate,
  type RouteTravelMode,
} from '@hiddengems/api/mapbox';
import type { Coordinates } from '@hiddengems/types';

export type OptimizableStop = {
  placeId: string;
  coordinates: Coordinates | null;
};

/**
 * Approximate route order: nearest-neighbor from a start, then 2-opt polish.
 * Not globally optimal — labeled as approximate in UI (Feature E).
 */
export function proposeOptimizedPlaceOrder(
  stops: OptimizableStop[],
  opts?: { startPlaceId?: string | null },
): { placeIds: string[]; skippedPlaceIds: string[]; approximate: true } {
  const valid: Array<{ placeId: string; coordinates: Coordinates }> = [];
  const skipped: string[] = [];

  for (const stop of stops) {
    if (isValidRouteCoordinate(stop.coordinates)) {
      valid.push({ placeId: stop.placeId, coordinates: stop.coordinates });
    } else {
      skipped.push(stop.placeId);
    }
  }

  if (valid.length <= 2) {
    return {
      placeIds: [...valid.map((v) => v.placeId), ...skipped],
      skippedPlaceIds: skipped,
      approximate: true,
    };
  }

  let startIdx = 0;
  if (opts?.startPlaceId) {
    const found = valid.findIndex((v) => v.placeId === opts.startPlaceId);
    if (found >= 0) startIdx = found;
  }

  const remaining = valid.slice();
  const [start] = remaining.splice(startIdx, 1);
  const ordered = [start!];

  while (remaining.length > 0) {
    const last = ordered[ordered.length - 1]!;
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < remaining.length; i += 1) {
      const d = haversineMeters(last.coordinates, remaining[i]!.coordinates);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    ordered.push(remaining.splice(bestIdx, 1)[0]!);
  }

  // 2-opt improvement on haversine tour (open path: no return-to-start).
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < ordered.length - 2; i += 1) {
      for (let k = i + 1; k < ordered.length - 1; k += 1) {
        const a = ordered[i]!;
        const b = ordered[i + 1]!;
        const c = ordered[k]!;
        const d = ordered[k + 1]!;
        const before =
          haversineMeters(a.coordinates, b.coordinates) +
          haversineMeters(c.coordinates, d.coordinates);
        const after =
          haversineMeters(a.coordinates, c.coordinates) +
          haversineMeters(b.coordinates, d.coordinates);
        if (after + 1 < before) {
          const slice = ordered.slice(i + 1, k + 1).reverse();
          ordered.splice(i + 1, k - i, ...slice);
          improved = true;
        }
      }
    }
  }

  return {
    placeIds: [...ordered.map((o) => o.placeId), ...skipped],
    skippedPlaceIds: skipped,
    approximate: true,
  };
}

export function estimateLegMetrics(
  a: Coordinates,
  b: Coordinates,
  mode: RouteTravelMode,
): { distanceMeters: number; durationSeconds: number } {
  const distanceMeters = haversineMeters(a, b);
  // Rough speeds when Directions unavailable: walk 5 km/h, drive 40 km/h urban.
  const mps = mode === 'walking' ? 1.4 : 11.1;
  return {
    distanceMeters,
    durationSeconds: distanceMeters / mps,
  };
}
