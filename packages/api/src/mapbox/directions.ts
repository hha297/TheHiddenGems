import type { Coordinates } from '@hiddengems/types';

export type RouteTravelMode = 'walking' | 'driving';

export type CollectionRouteSegment = {
  mode: RouteTravelMode;
  /** GeoJSON positions: [longitude, latitude] */
  coordinates: Array<[number, number]>;
};

export type MapboxRouteStep = {
  instruction: string;
  distanceMeters: number;
  durationSeconds: number;
};

export type MapboxRouteResult = {
  mode: RouteTravelMode;
  distanceMeters: number;
  durationSeconds: number;
  coordinates: Array<[number, number]>;
  steps: MapboxRouteStep[];
};

export type MapboxDirectionsClientConfig = {
  accessToken: string;
  baseUrl?: string;
};

/** Prefer walking (dashed) for short hops; driving (solid) otherwise. */
export const WALKING_DISTANCE_M = 1800;

/** Skip connectors shorter than this — zero-length lines often fail to render. */
export const MIN_ROUTE_SEGMENT_M = 5;

/**
 * Beyond this, skip Mapbox Directions and keep a straight connector.
 * Long hops are slow, often NoRoute, and make the map feel laggy.
 */
export const DIRECTIONS_MAX_DISTANCE_M = 80_000;

const DIRECTIONS_CONCURRENCY = 2;

function toRad(degrees: number) {
  return (degrees * Math.PI) / 180;
}

export function haversineMeters(a: Coordinates, b: Coordinates): number {
  const R = 6371000;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function travelModeForDistance(meters: number): RouteTravelMode {
  return meters <= WALKING_DISTANCE_M ? 'walking' : 'driving';
}

export function isValidRouteCoordinate(point: Coordinates | null | undefined): point is Coordinates {
  if (!point) return false;
  const { longitude, latitude } = point;
  return (
    Number.isFinite(longitude) &&
    Number.isFinite(latitude) &&
    Math.abs(longitude) <= 180 &&
    Math.abs(latitude) <= 90
  );
}

/**
 * Drop invalid coords and collapse consecutive duplicates so route building
 * never chokes on a bad/missing place point.
 */
export function sanitizeCollectionRoutePoints(points: Coordinates[]): Coordinates[] {
  const cleaned: Coordinates[] = [];
  for (const point of points) {
    if (!isValidRouteCoordinate(point)) continue;
    const prev = cleaned[cleaned.length - 1];
    if (prev && haversineMeters(prev, point) < MIN_ROUTE_SEGMENT_M) continue;
    cleaned.push(point);
  }
  return cleaned;
}

function straightSegment(
  a: Coordinates,
  b: Coordinates,
  mode: RouteTravelMode,
): CollectionRouteSegment {
  return {
    mode,
    coordinates: [
      [a.longitude, a.latitude],
      [b.longitude, b.latitude],
    ],
  };
}

function isDrawableSegment(segment: CollectionRouteSegment | null | undefined): segment is CollectionRouteSegment {
  if (!segment || segment.coordinates.length < 2) return false;
  const first = segment.coordinates[0];
  const last = segment.coordinates[segment.coordinates.length - 1];
  if (!first || !last) return false;
  if (!Number.isFinite(first[0]) || !Number.isFinite(first[1])) return false;
  if (!Number.isFinite(last[0]) || !Number.isFinite(last[1])) return false;
  // Degenerate line (same endpoint) — skip; Mapbox often drops these.
  if (first[0] === last[0] && first[1] === last[1] && segment.coordinates.length === 2) {
    return false;
  }
  return true;
}

async function fetchDirectionsSegment(params: {
  config: MapboxDirectionsClientConfig;
  from: Coordinates;
  to: Coordinates;
  mode: RouteTravelMode;
  signal?: AbortSignal;
}): Promise<CollectionRouteSegment | null> {
  const { config, from, to, mode, signal } = params;
  const distance = haversineMeters(from, to);
  if (distance < MIN_ROUTE_SEGMENT_M) return null;

  try {
    const base = config.baseUrl ?? 'https://api.mapbox.com';
    const path = `${from.longitude},${from.latitude};${to.longitude},${to.latitude}`;
    const url = new URL(`${base}/directions/v5/mapbox/${mode}/${path}`);
    url.searchParams.set('access_token', config.accessToken);
    url.searchParams.set('geometries', 'geojson');
    url.searchParams.set('overview', 'full');
    url.searchParams.set('steps', 'false');

    const response = await fetch(url, { signal });
    if (!response.ok) {
      // No walking/driving graph (islands, oceans, blocked) → straight connector.
      return straightSegment(from, to, mode);
    }
    const body = (await response.json()) as {
      code?: string;
      routes?: Array<{ geometry?: { coordinates?: Array<[number, number]> } }>;
    };
    // Mapbox returns 200 with code NoRoute / InvalidInput when it can't path.
    if (body.code && body.code !== 'Ok') {
      return straightSegment(from, to, mode);
    }
    const coordinates = body.routes?.[0]?.geometry?.coordinates;
    if (!coordinates || coordinates.length < 2) {
      return straightSegment(from, to, mode);
    }
    const segment = { mode, coordinates };
    return isDrawableSegment(segment) ? segment : straightSegment(from, to, mode);
  } catch (error) {
    if (signal?.aborted) throw error;
    // Network / parse failure for this hop only — keep a straight line.
    return straightSegment(from, to, mode);
  }
}

/** Instant straight connectors (shown while Directions loads, or as fallback). */
export function buildStraightCollectionRouteSegments(
  points: Coordinates[],
): CollectionRouteSegment[] {
  const cleaned = sanitizeCollectionRoutePoints(points);
  if (cleaned.length < 2) return [];
  const segments: CollectionRouteSegment[] = [];
  for (let i = 0; i < cleaned.length - 1; i += 1) {
    const from = cleaned[i]!;
    const to = cleaned[i + 1]!;
    const distance = haversineMeters(from, to);
    if (distance < MIN_ROUTE_SEGMENT_M) continue;
    const segment = straightSegment(from, to, travelModeForDistance(distance));
    if (isDrawableSegment(segment)) segments.push(segment);
  }
  return segments;
}

/**
 * Single origin → destination route with steps (place-detail navigation).
 */
export async function fetchMapboxRoute(params: {
  config: MapboxDirectionsClientConfig;
  from: Coordinates;
  to: Coordinates;
  mode: RouteTravelMode;
  language?: string;
  signal?: AbortSignal;
}): Promise<MapboxRouteResult> {
  const { config, from, to, mode, language, signal } = params;
  const base = config.baseUrl ?? 'https://api.mapbox.com';
  const path = `${from.longitude},${from.latitude};${to.longitude},${to.latitude}`;
  const url = new URL(`${base}/directions/v5/mapbox/${mode}/${path}`);
  url.searchParams.set('access_token', config.accessToken);
  url.searchParams.set('geometries', 'geojson');
  url.searchParams.set('overview', 'full');
  url.searchParams.set('steps', 'true');
  url.searchParams.set('banner_instructions', 'false');
  url.searchParams.set('voice_instructions', 'false');
  if (language) url.searchParams.set('language', language);

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Directions failed (${response.status})`);
  }
  const body = (await response.json()) as {
    routes?: Array<{
      distance?: number;
      duration?: number;
      geometry?: { coordinates?: Array<[number, number]> };
      legs?: Array<{
        steps?: Array<{
          distance?: number;
          duration?: number;
          maneuver?: { instruction?: string };
        }>;
      }>;
    }>;
  };
  const route = body.routes?.[0];
  const coordinates = route?.geometry?.coordinates;
  if (!route || !coordinates || coordinates.length < 2) {
    throw new Error('No route found');
  }

  const steps: MapboxRouteStep[] = [];
  for (const leg of route.legs ?? []) {
    for (const step of leg.steps ?? []) {
      const instruction = step.maneuver?.instruction?.trim();
      if (!instruction) continue;
      steps.push({
        instruction,
        distanceMeters: step.distance ?? 0,
        durationSeconds: step.duration ?? 0,
      });
    }
  }

  return {
    mode,
    distanceMeters: route.distance ?? 0,
    durationSeconds: route.duration ?? 0,
    coordinates,
    steps,
  };
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
  signal?: AbortSignal,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const index = next;
      next += 1;
      results[index] = await worker(items[index]!, index);
    }
  }
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, () => run());
  await Promise.all(runners);
  return results;
}

/**
 * Build nav-style segments between ordered collection places.
 * Short gaps → walking (dashed); longer → driving (solid).
 * Invalid / duplicate / unroutable hops are skipped or replaced with straight lines —
 * one bad place must not wipe the whole collection route.
 *
 * Long hops skip Directions (straight only) to avoid lag / NoRoute storms.
 */
export async function fetchCollectionRouteSegments(params: {
  config: MapboxDirectionsClientConfig;
  points: Coordinates[];
  signal?: AbortSignal;
}): Promise<CollectionRouteSegment[]> {
  const { config, signal } = params;
  const cleaned = sanitizeCollectionRoutePoints(params.points);
  if (cleaned.length < 2) return [];

  const fallback = buildStraightCollectionRouteSegments(cleaned);
  type Hop = {
    from: Coordinates;
    to: Coordinates;
    distance: number;
    mode: RouteTravelMode;
  };
  const hops: Hop[] = [];
  for (let i = 0; i < cleaned.length - 1; i += 1) {
    const from = cleaned[i]!;
    const to = cleaned[i + 1]!;
    const distance = haversineMeters(from, to);
    if (distance < MIN_ROUTE_SEGMENT_M) continue;
    hops.push({
      from,
      to,
      distance,
      mode: travelModeForDistance(distance),
    });
  }

  try {
    const segments = await mapPool(
      hops,
      DIRECTIONS_CONCURRENCY,
      async (hop) => {
        // Far apart: straight connector only (fast + reliable).
        if (hop.distance > DIRECTIONS_MAX_DISTANCE_M) {
          return straightSegment(hop.from, hop.to, hop.mode);
        }
        const routed = await fetchDirectionsSegment({
          config,
          from: hop.from,
          to: hop.to,
          mode: hop.mode,
          signal,
        });
        return routed ?? straightSegment(hop.from, hop.to, hop.mode);
      },
      signal,
    );
    const drawable = segments.filter(isDrawableSegment);
    return drawable.length > 0 ? drawable : fallback;
  } catch (error) {
    if (signal?.aborted) throw error;
    return fallback;
  }
}
