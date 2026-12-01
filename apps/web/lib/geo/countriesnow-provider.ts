import {
  SPECIAL_LOCATION,
  type GeoCity,
  type GeoCountry,
  type GeoProvider,
  type GeoRegion,
} from '@/lib/geo/types';
import { ISO_COUNTRIES } from '@/lib/geo/iso-countries';

const regionCache = new Map<string, GeoRegion[]>();
const cityCache = new Map<string, GeoCity[]>();
const inflightRegions = new Map<string, Promise<GeoRegion[]>>();
const inflightCities = new Map<string, Promise<GeoCity[]>>();

function normalizeIso(code: string) {
  return code.trim().toUpperCase();
}

function cityKey(countryCode: string, regionName: string) {
  return `${normalizeIso(countryCode)}::${regionName.trim().toLowerCase()}`;
}

async function postJson<T>(url: string, body: Record<string, string>): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    // Cache geographic reference responses across requests in the Next runtime.
    next: { revalidate: 86_400 },
  });
  if (!response.ok) {
    throw new Error(`Geographic lookup failed (${response.status})`);
  }
  return (await response.json()) as T;
}

function buildCountries(): GeoCountry[] {
  const list: GeoCountry[] = ISO_COUNTRIES.map((entry) => ({
    code: entry.code,
    name: entry.name,
    officialName: entry.officialName,
    alpha3: entry.alpha3,
    aliases: entry.aliases,
    isIso: true,
  })).sort((a, b) => a.name.localeCompare(b.name, 'en'));

  list.push(
    {
      code: SPECIAL_LOCATION.unknown,
      name: 'Unknown / Not specified',
      isIso: false,
    },
    {
      code: SPECIAL_LOCATION.international,
      name: 'International waters / Outside national territory',
      isIso: false,
    },
  );

  return list;
}

let countriesCache: GeoCountry[] | null = null;

/**
 * Geographic reference provider.
 * Countries: bundled ISO 3166-1 dataset.
 * Regions/cities: CountriesNow API (not derived from Places), cached in-memory.
 */
export const countriesNowProvider: GeoProvider = {
  id: 'iso+countriesnow',

  listCountries() {
    if (!countriesCache) countriesCache = buildCountries();
    return countriesCache;
  },

  async listRegions(countryCode) {
    const code = normalizeIso(countryCode);
    if (code.startsWith('__')) return [];
    const cached = regionCache.get(code);
    if (cached) return cached;

    const pending = inflightRegions.get(code);
    if (pending) return pending;

    const country = this.listCountries().find((entry) => entry.code === code);
    const request = (async () => {
      try {
        // CountriesNow keys states by English country name (not ISO).
        const nameCandidates = [
          country?.name,
          ...(country?.aliases ?? []),
          country?.officialName,
          code,
        ].filter((value, index, arr): value is string => Boolean(value) && arr.indexOf(value) === index);

        let states: Array<{ name: string; state_code?: string }> = [];
        for (const candidate of nameCandidates) {
          const payload = await postJson<{
            error: boolean;
            data?: { name?: string; states?: Array<{ name: string; state_code?: string }> };
          }>('https://countriesnow.space/api/v0.1/countries/states', {
            country: candidate,
          });
          if (!payload.error && payload.data?.states?.length) {
            states = payload.data.states;
            break;
          }
        }

        const regions = states
          .map(
            (state): GeoRegion => ({
              code: state.state_code || state.name,
              name: state.name,
              countryCode: code,
            }),
          )
          .sort((a, b) => a.name.localeCompare(b.name, 'en'));

        regionCache.set(code, regions);
        return regions;
      } finally {
        inflightRegions.delete(code);
      }
    })();

    inflightRegions.set(code, request);
    return request;
  },

  async listCities(countryCode, regionCode) {
    const code = normalizeIso(countryCode);
    if (code.startsWith('__')) return [];
    const regionName = (regionCode ?? '').trim();
    // When region is a code, resolve to the display name first.
    const regions = regionCache.get(code) ?? [];
    const region =
      regions.find((entry) => entry.code === regionName || entry.name === regionName) ?? null;
    const state = region?.name || regionName;
    if (!state) {
      // No region hierarchy — return empty here; caller may skip city until region exists
      // or we could load country cities. CountriesNow city endpoint expects a state.
      return [];
    }

    const key = cityKey(code, state);
    const cached = cityCache.get(key);
    if (cached) return cached;
    const pending = inflightCities.get(key);
    if (pending) return pending;

    const country = this.listCountries().find((entry) => entry.code === code);
    const request = (async () => {
      try {
        const payload = await postJson<{ error: boolean; data?: string[] }>(
          'https://countriesnow.space/api/v0.1/countries/state/cities',
          {
            country: country?.name ?? code,
            state,
          },
        );
        const cities = (payload.data ?? [])
          .map(
            (name): GeoCity => ({
              id: `${code}|${state}|${name}`,
              name,
              countryCode: code,
              regionCode: region?.code ?? state,
            }),
          )
          .sort((a, b) => a.name.localeCompare(b.name, 'en'));
        cityCache.set(key, cities);
        return cities;
      } finally {
        inflightCities.delete(key);
      }
    })();

    inflightCities.set(key, request);
    return request;
  },
};

export function matchCountrySearch(country: GeoCountry, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    country.name,
    country.officialName,
    country.code,
    country.alpha3,
    ...(country.aliases ?? []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(q);
}
