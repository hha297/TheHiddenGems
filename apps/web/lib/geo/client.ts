import type { GeoCity, GeoRegion } from '@/lib/geo/types';

const regionMemo = new Map<string, GeoRegion[]>();
const cityMemo = new Map<string, GeoCity[]>();
const inflightRegions = new Map<string, Promise<GeoRegion[]>>();
const inflightCities = new Map<string, Promise<GeoCity[]>>();

function regionKey(countryCode: string) {
  return countryCode.trim().toUpperCase();
}

function cityCacheKey(countryCode: string, regionNameOrCode?: string | null) {
  return `${regionKey(countryCode)}::${(regionNameOrCode ?? '').trim().toLowerCase()}`;
}

export async function fetchRegions(countryCode: string): Promise<GeoRegion[]> {
  const key = regionKey(countryCode);
  if (!key || key.startsWith('__')) return [];

  const cached = regionMemo.get(key);
  if (cached) return cached;

  const pending = inflightRegions.get(key);
  if (pending) return pending;

  const request = (async () => {
    try {
      const response = await fetch(`/api/geo/regions?country=${encodeURIComponent(key)}`);
      if (!response.ok) {
        throw new Error('Failed to load regions');
      }
      const payload = (await response.json()) as { regions?: GeoRegion[] };
      const regions = payload.regions ?? [];
      regionMemo.set(key, regions);
      return regions;
    } finally {
      inflightRegions.delete(key);
    }
  })();

  inflightRegions.set(key, request);
  return request;
}

export async function fetchCities(
  countryCode: string,
  regionNameOrCode?: string | null,
): Promise<GeoCity[]> {
  const country = regionKey(countryCode);
  if (!country || country.startsWith('__')) return [];

  const region = regionNameOrCode?.trim() || '';
  const key = cityCacheKey(country, region);

  const cached = cityMemo.get(key);
  if (cached) return cached;

  const pending = inflightCities.get(key);
  if (pending) return pending;

  const request = (async () => {
    try {
      const params = new URLSearchParams({ country });
      if (region) params.set('region', region);
      const response = await fetch(`/api/geo/cities?${params.toString()}`);
      if (!response.ok) {
        throw new Error('Failed to load cities');
      }
      const payload = (await response.json()) as { cities?: GeoCity[] };
      const cities = payload.cities ?? [];
      cityMemo.set(key, cities);
      return cities;
    } finally {
      inflightCities.delete(key);
    }
  })();

  inflightCities.set(key, request);
  return request;
}

/** Warm the region cache without awaiting — call on hover/highlight. */
export function prefetchRegions(countryCode: string): void {
  void fetchRegions(countryCode).catch(() => undefined);
}

/** Warm the city cache without awaiting — call on hover/highlight. */
export function prefetchCities(countryCode: string, regionNameOrCode?: string | null): void {
  void fetchCities(countryCode, regionNameOrCode).catch(() => undefined);
}
