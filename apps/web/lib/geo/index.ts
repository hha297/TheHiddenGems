import { countriesNowProvider, matchCountrySearch } from '@/lib/geo/countriesnow-provider';
import type { GeoProvider } from '@/lib/geo/types';

export * from '@/lib/geo/types';
export { matchCountrySearch };

/** Active geographic reference provider (swap without rewriting filter UI). */
export const geoProvider: GeoProvider = countriesNowProvider;
