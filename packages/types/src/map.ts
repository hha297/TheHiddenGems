import type { Coordinates, GeoBounds } from './geo.js';

/** Product map styles — provider URIs live in @hiddengems/api map provider. */
export type MapStyleId = 'standard' | 'satellite' | 'outdoors' | 'light' | 'dark';

export type MapViewport = {
  center: Coordinates;
  zoom: number;
  bounds: GeoBounds;
  bearing?: number;
  pitch?: number;
};

export type MapMarker = {
  id: string;
  coordinates: Coordinates;
  selected?: boolean;
  label?: string;
  categorySlug?: string | null;
};

export type TemporaryMapPin = {
  coordinates: Coordinates;
  featureName?: string | null;
  address?: string | null;
  locality?: string | null;
  region?: string | null;
  countryCode?: string | null;
};
