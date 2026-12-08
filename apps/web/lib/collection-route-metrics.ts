import {
  fetchMapboxRoute,
  haversineMeters,
  isValidRouteCoordinate,
  sanitizeCollectionRoutePoints,
  travelModeForDistance,
  type MapboxDirectionsClientConfig,
  type RouteTravelMode,
} from '@hiddengems/api/mapbox';
import type { Coordinates } from '@hiddengems/types';
import { estimateLegMetrics } from '@/lib/route-optimize';

export type CollectionRouteLeg = {
  fromPlaceId: string;
  toPlaceId: string;
  mode: RouteTravelMode;
  distanceMeters: number;
  durationSeconds: number;
  ok: boolean;
  approximate: boolean;
};

export type CollectionRouteMetrics = {
  mode: RouteTravelMode | 'mixed';
  totalDistanceMeters: number;
  totalDurationSeconds: number;
  legs: CollectionRouteLeg[];
  failedLegs: number;
};

type Stop = { placeId: string; coordinates: Coordinates | null };

const metricsCache = new Map<string, { at: number; value: CollectionRouteMetrics }>();
const CACHE_TTL_MS = 10 * 60_000;

function cacheKey(
  stops: Stop[],
  mode: RouteTravelMode | 'auto',
): string {
  return `${mode}|${stops.map((s) => `${s.placeId}:${s.coordinates?.latitude},${s.coordinates?.longitude}`).join(';')}`;
}

export function invalidateCollectionRouteMetricsCache() {
  metricsCache.clear();
}

export async function computeCollectionRouteMetrics(
  stops: Stop[],
  opts: {
    accessToken: string;
    mode?: RouteTravelMode | 'auto';
    signal?: AbortSignal;
  },
): Promise<CollectionRouteMetrics> {
  const modePref = opts.mode ?? 'auto';
  const key = cacheKey(stops, modePref);
  const hit = metricsCache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

  const legs: CollectionRouteLeg[] = [];
  let totalDistance = 0;
  let totalDuration = 0;
  let failed = 0;
  const modes = new Set<RouteTravelMode>();

  const config: MapboxDirectionsClientConfig = { accessToken: opts.accessToken };

  for (let i = 0; i < stops.length - 1; i += 1) {
    const from = stops[i]!;
    const to = stops[i + 1]!;
    if (
      !isValidRouteCoordinate(from.coordinates) ||
      !isValidRouteCoordinate(to.coordinates)
    ) {
      failed += 1;
      legs.push({
        fromPlaceId: from.placeId,
        toPlaceId: to.placeId,
        mode: 'walking',
        distanceMeters: 0,
        durationSeconds: 0,
        ok: false,
        approximate: true,
      });
      continue;
    }

    const straight = haversineMeters(from.coordinates, to.coordinates);
    const mode: RouteTravelMode =
      modePref === 'auto' ? travelModeForDistance(straight) : modePref;
    modes.add(mode);

    try {
      const route = await fetchMapboxRoute({
        config,
        from: from.coordinates,
        to: to.coordinates,
        mode,
        signal: opts.signal,
      });
      legs.push({
        fromPlaceId: from.placeId,
        toPlaceId: to.placeId,
        mode: route.mode,
        distanceMeters: route.distanceMeters,
        durationSeconds: route.durationSeconds,
        ok: true,
        approximate: false,
      });
      totalDuration += route.durationSeconds;
      totalDistance += route.distanceMeters;
      continue;
    } catch {
      /* fall through to estimate */
    }

    const est = estimateLegMetrics(from.coordinates, to.coordinates, mode);
    legs.push({
      fromPlaceId: from.placeId,
      toPlaceId: to.placeId,
      mode,
      distanceMeters: est.distanceMeters,
      durationSeconds: est.durationSeconds,
      ok: true,
      approximate: true,
    });
    totalDistance += est.distanceMeters;
    totalDuration += est.durationSeconds;
  }

  const value: CollectionRouteMetrics = {
    mode: modes.size === 1 ? [...modes][0]! : 'mixed',
    totalDistanceMeters: totalDistance,
    totalDurationSeconds: totalDuration,
    legs,
    failedLegs: failed,
  };
  metricsCache.set(key, { at: Date.now(), value });
  return value;
}

export function formatDistanceKm(meters: number, locale = 'en'): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(
    meters / 1000,
  ) + ' km';
}

export function formatDurationMinutes(seconds: number, _locale = 'en'): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export { sanitizeCollectionRoutePoints };
