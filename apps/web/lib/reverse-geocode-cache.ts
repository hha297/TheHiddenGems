import { reverseGeocode, type ReverseGeocodeResult } from '@hiddengems/api/mapbox';
import type { Coordinates } from '@hiddengems/types';

/** ~11m grid — enough to reuse nearby clicks/hovers without over-fetching. */
function cacheKey(coordinates: Coordinates): string {
  return `${coordinates.latitude.toFixed(4)},${coordinates.longitude.toFixed(4)}`;
}

const cache = new Map<string, ReverseGeocodeResult>();
const inflight = new Map<string, Promise<ReverseGeocodeResult>>();

export function getCachedReverseGeocode(
  coordinates: Coordinates,
): ReverseGeocodeResult | null {
  return cache.get(cacheKey(coordinates)) ?? null;
}

export async function loadReverseGeocode(params: {
  accessToken: string;
  coordinates: Coordinates;
  language?: string;
  signal?: AbortSignal;
}): Promise<ReverseGeocodeResult> {
  const key = cacheKey(params.coordinates);
  const cached = cache.get(key);
  if (cached) return cached;

  const existing = inflight.get(key);
  if (existing) return existing;

  const promise = reverseGeocode({
    config: { accessToken: params.accessToken },
    coordinates: params.coordinates,
    language: params.language,
    signal: params.signal,
  })
    .then((result) => {
      cache.set(key, result);
      inflight.delete(key);
      return result;
    })
    .catch((error) => {
      inflight.delete(key);
      throw error;
    });

  inflight.set(key, promise);
  return promise;
}

/** Fire-and-forget warm for map hover — ignores failures. */
export function prefetchReverseGeocode(params: {
  accessToken: string;
  coordinates: Coordinates;
  language?: string;
}): void {
  if (!params.accessToken) return;
  void loadReverseGeocode(params).catch(() => {
    /* ignore */
  });
}
