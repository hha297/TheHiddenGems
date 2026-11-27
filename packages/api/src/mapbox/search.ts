import type { Coordinates, GeoBounds } from '@hiddengems/types';

export type MapboxSearchSuggestion = {
  mapboxId: string;
  name: string;
  fullAddress: string | null;
  coordinates: Coordinates | null;
  featureType: string | null;
};

export type MapboxSearchClientConfig = {
  accessToken: string;
  /** Defaults to Mapbox Search Box suggest endpoint. */
  baseUrl?: string;
};

/**
 * Thin Search Box / Geocoding boundary.
 * Apps should call these helpers rather than embedding Mapbox URLs ad hoc.
 * Persistence of third-party results must respect Mapbox terms.
 */
export async function suggestPlaces(params: {
  config: MapboxSearchClientConfig;
  query: string;
  proximity?: Coordinates;
  bbox?: GeoBounds;
  language?: string;
  limit?: number;
  signal?: AbortSignal;
}): Promise<MapboxSearchSuggestion[]> {
  const { config, query, proximity, bbox, language, limit = 5, signal } = params;
  if (!query.trim()) return [];

  // Geocoding API returns coordinates directly — preferred for map camera moves.
  const url = new URL(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json`,
  );
  url.searchParams.set('access_token', config.accessToken);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('autocomplete', 'true');
  if (language) url.searchParams.set('language', language);
  if (proximity) {
    url.searchParams.set('proximity', `${proximity.longitude},${proximity.latitude}`);
  }
  if (bbox) {
    url.searchParams.set(
      'bbox',
      [
        bbox.southWest.longitude,
        bbox.southWest.latitude,
        bbox.northEast.longitude,
        bbox.northEast.latitude,
      ].join(','),
    );
  }

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Mapbox suggest failed (${response.status})`);
  }

  const payload = (await response.json()) as {
    features?: Array<{
      id?: string;
      text?: string;
      place_name?: string;
      center?: [number, number];
      place_type?: string[];
    }>;
  };

  return (payload.features ?? []).map((item) => ({
    mapboxId: item.id ?? item.place_name ?? crypto.randomUUID(),
    name: item.text ?? item.place_name ?? 'Result',
    fullAddress: item.place_name ?? null,
    coordinates: item.center
      ? { longitude: item.center[0], latitude: item.center[1] }
      : null,
    featureType: item.place_type?.[0] ?? null,
  }));
}

export type ReverseGeocodeResult = {
  placeName: string | null;
  fullAddress: string | null;
  locality: string | null;
  region: string | null;
  countryCode: string | null;
};

export async function reverseGeocode(params: {
  config: MapboxSearchClientConfig;
  coordinates: Coordinates;
  language?: string;
  signal?: AbortSignal;
}): Promise<ReverseGeocodeResult> {
  const { config, coordinates, language, signal } = params;
  const url = new URL(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${coordinates.longitude},${coordinates.latitude}.json`,
  );
  url.searchParams.set('access_token', config.accessToken);
  url.searchParams.set('limit', '1');
  url.searchParams.set('types', 'address,poi,place,locality,neighborhood,region,country');
  if (language) url.searchParams.set('language', language);

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Mapbox reverse geocode failed (${response.status})`);
  }

  const payload = (await response.json()) as {
    features?: Array<{
      place_name?: string;
      text?: string;
      context?: Array<{ id?: string; text?: string; short_code?: string }>;
      place_type?: string[];
      properties?: { short_code?: string };
    }>;
  };

  const feature = payload.features?.[0];
  const context = feature?.context ?? [];
  const findContext = (prefix: string) =>
    context.find((item) => typeof item.id === 'string' && item.id.startsWith(prefix));

  const placeCtx = findContext('place.');
  const localityCtx = findContext('locality.') ?? findContext('neighborhood.');
  const regionCtx = findContext('region.');
  const countryCtx = findContext('country.');

  const countryCode =
    countryCtx?.short_code?.toUpperCase() ??
    feature?.properties?.short_code?.toUpperCase() ??
    null;

  return {
    placeName: feature?.text ?? null,
    fullAddress: feature?.place_name ?? null,
    locality: localityCtx?.text ?? placeCtx?.text ?? null,
    region: regionCtx?.text ?? null,
    countryCode: countryCode ? countryCode.slice(-2) : null,
  };
}
