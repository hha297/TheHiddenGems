import type { Coordinates, GeoBounds } from './geo.js';

export type MapStyleId =
  | 'standard'
  | 'satellite'
  | 'satellite-streets'
  | 'outdoors'
  | '3d';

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
};
