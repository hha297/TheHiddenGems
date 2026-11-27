import type { Coordinates, GeoBounds, MapStyleId, MapViewport } from '@hiddengems/types';

/**
 * Provider-agnostic map contract.
 * Web (Mapbox GL JS) and mobile (@rnmapbox/maps) adapt to this shape.
 * MapLibre can implement the same interface later without rewriting domain code.
 */
export type MapCameraState = {
  center: Coordinates;
  zoom: number;
  bearing: number;
  pitch: number;
};

export type MapProviderEvents = {
  onViewportChange?: (viewport: MapViewport) => void;
  onPress?: (coordinates: Coordinates) => void;
  onMarkerPress?: (markerId: string) => void;
};

export type MapStyleDefinition = {
  id: MapStyleId;
  label: string;
  /** Provider-specific style URL or style object key. */
  styleUri: string;
  supports3d: boolean;
};

export type MapProviderConfig = {
  accessToken: string;
  defaultStyle: MapStyleId;
  styles: Record<MapStyleId, MapStyleDefinition>;
};

export const DEFAULT_MAPBOX_STYLES: Record<MapStyleId, MapStyleDefinition> = {
  standard: {
    id: 'standard',
    label: 'Standard',
    styleUri: 'mapbox://styles/mapbox/standard',
    supports3d: true,
  },
  satellite: {
    id: 'satellite',
    label: 'Satellite',
    styleUri: 'mapbox://styles/mapbox/satellite-v9',
    supports3d: false,
  },
  'satellite-streets': {
    id: 'satellite-streets',
    label: 'Satellite with labels',
    styleUri: 'mapbox://styles/mapbox/satellite-streets-v12',
    supports3d: false,
  },
  outdoors: {
    id: 'outdoors',
    label: 'Outdoors / Terrain',
    styleUri: 'mapbox://styles/mapbox/outdoors-v12',
    supports3d: false,
  },
  '3d': {
    id: '3d',
    label: '3D',
    styleUri: 'mapbox://styles/mapbox/standard',
    supports3d: true,
  },
};

export function createMapProviderConfig(accessToken: string): MapProviderConfig {
  return {
    accessToken,
    defaultStyle: 'standard',
    styles: DEFAULT_MAPBOX_STYLES,
  };
}

export function boundsFromCamera(
  center: Coordinates,
  zoom: number,
  widthPx: number,
  heightPx: number,
): GeoBounds {
  // Approximate viewport bounds for planning / tests; real SDKs provide exact bounds.
  const latDelta = 360 / 2 ** zoom * (heightPx / 256);
  const lonDelta = 360 / 2 ** zoom * (widthPx / 256);

  return {
    southWest: {
      latitude: center.latitude - latDelta / 2,
      longitude: center.longitude - lonDelta / 2,
    },
    northEast: {
      latitude: center.latitude + latDelta / 2,
      longitude: center.longitude + lonDelta / 2,
    },
  };
}
