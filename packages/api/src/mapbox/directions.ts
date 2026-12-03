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

async function fetchDirectionsSegment(params: {
  config: MapboxDirectionsClientConfig;
  from: Coordinates;
  to: Coordinates;
  mode: RouteTravelMode;
  signal?: AbortSignal;
}): Promise<CollectionRouteSegment> {
  const { config, from, to, mode, signal } = params;
  const base = config.baseUrl ?? 'https://api.mapbox.com';
  const path = `${from.longitude},${from.latitude};${to.longitude},${to.latitude}`;
  const url = new URL(`${base}/directions/v5/mapbox/${mode}/${path}`);
  url.searchParams.set('access_token', config.accessToken);
  url.searchParams.set('geometries', 'geojson');
  url.searchParams.set('overview', 'full');
  url.searchParams.set('steps', 'false');

  const response = await fetch(url, { signal });
  if (!response.ok) return straightSegment(from, to, mode);
  const body = (await response.json()) as {
    routes?: Array<{ geometry?: { coordinates?: Array<[number, number]> } }>;
  };
  const coordinates = body.routes?.[0]?.geometry?.coordinates;
  if (!coordinates || coordinates.length < 2) return straightSegment(from, to, mode);
  return { mode, coordinates };
}

/** Instant straight connectors (shown while Directions loads, or as fallback). */
export function buildStraightCollectionRouteSegments(
  points: Coordinates[],
): CollectionRouteSegment[] {
  if (points.length < 2) return [];
  const segments: CollectionRouteSegment[] = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const from = points[i]!;
    const to = points[i + 1]!;
    segments.push(
      straightSegment(from, to, travelModeForDistance(haversineMeters(from, to))),
    );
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

/**
 * Build nav-style segments between ordered collection places.
 * Short gaps → walking (dashed); longer → driving (solid).
 */
export async function fetchCollectionRouteSegments(params: {
  config: MapboxDirectionsClientConfig;
  points: Coordinates[];
  signal?: AbortSignal;
}): Promise<CollectionRouteSegment[]> {
  const { config, points, signal } = params;
  if (points.length < 2) return [];

  const tasks: Array<Promise<CollectionRouteSegment>> = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const from = points[i]!;
    const to = points[i + 1]!;
    const mode = travelModeForDistance(haversineMeters(from, to));
    tasks.push(fetchDirectionsSegment({ config, from, to, mode, signal }));
  }
  try {
    return await Promise.all(tasks);
  } catch (error) {
    if (signal?.aborted) throw error;
    // Directions outage / rate limit → keep connectors visible.
    return buildStraightCollectionRouteSegments(points);
  }
}
