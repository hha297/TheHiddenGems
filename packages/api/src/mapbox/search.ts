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

  return (payload.features ?? []).map((item, index) => ({
    mapboxId: item.id ?? item.place_name ?? `mapbox-${index}-${item.text ?? 'result'}`,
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
  houseNumber: string | null;
  postcode: string | null;
  locality: string | null;
  region: string | null;
  countryCode: string | null;
  /** True when a nearby Mapbox POI name was preferred over a street address. */
  matchedNearbyPoi: boolean;
  /** POI category string from Mapbox (e.g. "food, cafe"). */
  poiCategory: string | null;
  /** Mapbox Maki icon id when present (e.g. "cafe", "park"). */
  poiMaki: string | null;
  /** First place_type from the chosen feature (e.g. "poi", "address"). */
  featureType: string | null;
};

type MapboxGeocodeFeature = {
  place_name?: string;
  text?: string;
  /** House / building number when place_type includes address. */
  address?: string;
  center?: [number, number];
  context?: Array<{ id?: string; text?: string; short_code?: string }>;
  place_type?: string[];
  properties?: {
    short_code?: string;
    address?: string;
    category?: string;
    maki?: string;
  };
};

function formatFullAddress(parts: {
  street: string | null;
  houseNumber: string | null;
  postcode: string | null;
  locality: string | null;
  region: string | null;
  country: string | null;
  fallback: string | null;
}): string | null {
  const streetLine = [parts.street, parts.houseNumber].filter(Boolean).join(' ').trim();
  const cityLine = [parts.postcode, parts.locality].filter(Boolean).join(' ').trim();
  const composed = [streetLine || null, cityLine || null, parts.country || parts.region || null]
    .filter(Boolean)
    .join(', ');
  if (composed) return composed;
  return parts.fallback;
}

function distanceMeters(
  from: Coordinates,
  to: { longitude: number; latitude: number },
): number {
  const dlat = (to.latitude - from.latitude) * 111_320;
  const dlng =
    (to.longitude - from.longitude) * 111_320 * Math.cos((from.latitude * Math.PI) / 180);
  return Math.sqrt(dlat * dlat + dlng * dlng);
}

/** Prefer the geographically closest feature (with a soft boost for house numbers). */
function pickClosestGeocodeFeature(
  features: MapboxGeocodeFeature[],
  origin: Coordinates,
): MapboxGeocodeFeature | null {
  if (features.length === 0) return null;
  let best: MapboxGeocodeFeature | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  for (const feature of features) {
    if (!feature.center) continue;
    const meters = distanceMeters(origin, {
      longitude: feature.center[0],
      latitude: feature.center[1],
    });
    const hasHouse =
      (typeof feature.address === 'string' && feature.address.trim().length > 0) ||
      (typeof feature.properties?.address === 'string' &&
        feature.properties.address.trim().length > 0);
    // Small bias toward numbered addresses when distances are similar.
    const score = meters - (hasHouse ? 8 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = feature;
    }
  }
  return best ?? features[0] ?? null;
}

async function fetchReverseFeatures(params: {
  config: MapboxSearchClientConfig;
  coordinates: Coordinates;
  language?: string;
  signal?: AbortSignal;
  types: string;
  limit: number;
}): Promise<MapboxGeocodeFeature[]> {
  const { config, coordinates, language, signal, types, limit } = params;
  const url = new URL(
    `https://api.mapbox.com/geocoding/v5/mapbox.places/${coordinates.longitude},${coordinates.latitude}.json`,
  );
  url.searchParams.set('access_token', config.accessToken);
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('types', types);
  if (language) url.searchParams.set('language', language);

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Mapbox reverse geocode failed (${response.status})`);
  }
  const payload = (await response.json()) as { features?: MapboxGeocodeFeature[] };
  return payload.features ?? [];
}

function toReverseResult(
  feature: MapboxGeocodeFeature | null,
  extras?: Partial<Pick<ReverseGeocodeResult, 'matchedNearbyPoi'>>,
): ReverseGeocodeResult {
  if (!feature) {
    return {
      placeName: null,
      fullAddress: null,
      houseNumber: null,
      postcode: null,
      locality: null,
      region: null,
      countryCode: null,
      matchedNearbyPoi: false,
      poiCategory: null,
      poiMaki: null,
      featureType: null,
    };
  }

  const context = feature.context ?? [];
  const findContext = (prefix: string) =>
    context.find((item) => typeof item.id === 'string' && item.id.startsWith(prefix));

  const postcodeCtx = findContext('postcode.');
  const placeCtx = findContext('place.');
  const localityCtx = findContext('locality.') ?? findContext('neighborhood.');
  const regionCtx = findContext('region.');
  const countryCtx = findContext('country.');

  const houseNumber =
    (typeof feature.address === 'string' && feature.address.trim()) ||
    (typeof feature.properties?.address === 'string' && feature.properties.address.trim()) ||
    null;

  const streetName = feature.text?.trim() || null;
  const locality = localityCtx?.text ?? placeCtx?.text ?? null;
  const region = regionCtx?.text ?? null;
  const country = countryCtx?.text ?? null;
  const postcode = postcodeCtx?.text ?? null;

  const countryCodeRaw =
    countryCtx?.short_code?.toUpperCase() ??
    feature.properties?.short_code?.toUpperCase() ??
    null;

  const composed =
    formatFullAddress({
      street: streetName,
      houseNumber,
      postcode,
      locality,
      region,
      country,
      fallback: feature.place_name ?? null,
    }) ?? feature.place_name ?? null;

  const placeNameFromApi = feature.place_name?.trim() || null;
  const preferApiPlaceName =
    placeNameFromApi &&
    (!houseNumber || placeNameFromApi.includes(houseNumber)) &&
    (!postcode || placeNameFromApi.includes(postcode));

  const poiCategory =
    typeof feature.properties?.category === 'string' ? feature.properties.category.trim() : null;
  const poiMaki =
    typeof feature.properties?.maki === 'string' ? feature.properties.maki.trim() : null;

  return {
    placeName: streetName,
    fullAddress: preferApiPlaceName ? placeNameFromApi : composed,
    houseNumber,
    postcode,
    locality,
    region,
    countryCode: countryCodeRaw ? countryCodeRaw.slice(-2) : null,
    matchedNearbyPoi: extras?.matchedNearbyPoi ?? false,
    poiCategory,
    poiMaki,
    featureType: feature.place_type?.[0] ?? null,
  };
}

/** Max distance to adopt a nearby POI name (e.g. school/shop label) instead of a street. */
const NEARBY_POI_NAME_RADIUS_M = 90;

export async function reverseGeocode(params: {
  config: MapboxSearchClientConfig;
  coordinates: Coordinates;
  language?: string;
  signal?: AbortSignal;
}): Promise<ReverseGeocodeResult> {
  const { config, coordinates, language, signal } = params;

  // Mapbox reverse: limit>1 requires a single `types` value.
  // Fetch address + POI in parallel so labeled map spots can keep a proper title.
  const [addressFeatures, poiFeatures] = await Promise.all([
    fetchReverseFeatures({
      config,
      coordinates,
      language,
      signal,
      types: 'address',
      limit: 5,
    }),
    fetchReverseFeatures({
      config,
      coordinates,
      language,
      signal,
      types: 'poi',
      limit: 5,
    }),
  ]);

  const address = pickClosestGeocodeFeature(addressFeatures, coordinates);
  const poi = pickClosestGeocodeFeature(poiFeatures, coordinates);

  if (!address && !poi) {
    const fallback = await fetchReverseFeatures({
      config,
      coordinates,
      language,
      signal,
      types: 'place,locality,neighborhood,region,country',
      limit: 1,
    });
    return toReverseResult(pickClosestGeocodeFeature(fallback, coordinates));
  }

  const addressResult = toReverseResult(address);
  const poiName = poi?.text?.trim() || null;
  const poiMeters =
    poi?.center != null
      ? distanceMeters(coordinates, {
          longitude: poi.center[0],
          latitude: poi.center[1],
        })
      : Number.POSITIVE_INFINITY;

  if (poiName && poiMeters <= NEARBY_POI_NAME_RADIUS_M) {
    const poiResult = toReverseResult(poi, { matchedNearbyPoi: true });
    return {
      ...addressResult,
      placeName: poiName,
      // Keep structured address when available; otherwise use the POI place_name.
      fullAddress: addressResult.fullAddress ?? poiResult.fullAddress,
      locality: addressResult.locality ?? poiResult.locality,
      region: addressResult.region ?? poiResult.region,
      countryCode: addressResult.countryCode ?? poiResult.countryCode,
      postcode: addressResult.postcode ?? poiResult.postcode,
      houseNumber: addressResult.houseNumber ?? poiResult.houseNumber,
      matchedNearbyPoi: true,
      poiCategory: poiResult.poiCategory,
      poiMaki: poiResult.poiMaki,
      featureType: poiResult.featureType ?? 'poi',
    };
  }

  if (address) return addressResult;
  return toReverseResult(poi, { matchedNearbyPoi: Boolean(poiName) });
}
