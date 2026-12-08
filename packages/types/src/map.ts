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
  /** Owner-only draft pins — rendered with reduced opacity on the map. */
  status?: 'draft' | 'published' | 'archived' | 'hidden' | null;
  /** When true, map shows a verified check overlay on the pin. */
  verified?: boolean;
};

export type TemporaryMapPin = {
  coordinates: Coordinates;
  featureName?: string | null;
  address?: string | null;
  locality?: string | null;
  region?: string | null;
  countryCode?: string | null;
};
