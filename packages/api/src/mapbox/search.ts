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
  limit?: number;
  signal?: AbortSignal;
}): Promise<MapboxSearchSuggestion[]> {
  const { config, query, proximity, bbox, limit = 5, signal } = params;
  if (!query.trim()) return [];

  const baseUrl = config.baseUrl ?? 'https://api.mapbox.com/search/searchbox/v1/suggest';
  const url = new URL(baseUrl);
  url.searchParams.set('q', query);
  url.searchParams.set('access_token', config.accessToken);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('session_token', crypto.randomUUID());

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
    suggestions?: Array<{
      mapbox_id: string;
      name: string;
      full_address?: string;
      feature_type?: string;
    }>;
  };

  return (payload.suggestions ?? []).map((item) => ({
    mapboxId: item.mapbox_id,
    name: item.name,
    fullAddress: item.full_address ?? null,
    coordinates: null,
    featureType: item.feature_type ?? null,
  }));
}

export async function reverseGeocode(params: {
  config: MapboxSearchClientConfig;
  coordinates: Coordinates;
  signal?: AbortSignal;
}): Promise<{ placeName: string | null; fullAddress: string | null }> {
  const { config, coordinates, signal } = params;
  const url = new URL(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${coordinates.longitude},${coordinates.latitude}.json`,
  );
  url.searchParams.set('access_token', config.accessToken);
  url.searchParams.set('limit', '1');

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Mapbox reverse geocode failed (${response.status})`);
  }

  const payload = (await response.json()) as {
    features?: Array<{ place_name?: string; text?: string }>;
  };

  const feature = payload.features?.[0];
  return {
    placeName: feature?.text ?? null,
    fullAddress: feature?.place_name ?? null,
  };
}
