/** Stable geographic identifiers — ISO codes or explicit special IDs. */

export const SPECIAL_LOCATION = {
  unknown: '__unknown__',
  international: '__international__',
} as const;

export type SpecialLocationId = (typeof SPECIAL_LOCATION)[keyof typeof SPECIAL_LOCATION];

export type GeoCountry = {
  code: string;
  name: string;
  officialName?: string;
  alpha3?: string;
  aliases?: string[];
  /** False for special non-ISO entries. */
  isIso: boolean;
};

export type GeoRegion = {
  /** Provider state/province code (ISO 3166-2 subdivision where available). */
  code: string;
  name: string;
  countryCode: string;
};

export type GeoCity = {
  /** Stable provider id (country|region|name slug). */
  id: string;
  name: string;
  countryCode: string;
  regionCode: string | null;
};

export type GeoProvider = {
  id: string;
  listCountries: () => GeoCountry[];
  listRegions: (countryCode: string) => Promise<GeoRegion[]>;
  listCities: (countryCode: string, regionCode?: string | null) => Promise<GeoCity[]>;
};
