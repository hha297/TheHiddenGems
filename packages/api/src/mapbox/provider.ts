import type { Coordinates, GeoBounds, MapStyleId, MapViewport } from '@hiddengems/types';

/**
 * Provider-agnostic map contract.
 * Web (Mapbox GL JS) and mobile (@rnmapbox/maps) adapt to this shape.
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
  labelKey: string;
  descriptionKey: string;
  /** Provider-specific style URL or style object key. */
  styleUri: string;
  supports3d: boolean;
  /** Optional terrain exaggeration when DEM is enabled */
  terrainExaggeration?: number;
};

export type MapProviderConfig = {
  accessToken: string;
  defaultStyle: MapStyleId;
  styles: Record<MapStyleId, MapStyleDefinition>;
};

export const DEFAULT_MAPBOX_STYLES: Record<MapStyleId, MapStyleDefinition> = {
  standard: {
    id: 'standard',
    labelKey: 'styles.standard',
    descriptionKey: 'styleDescriptions.standard',
    // Mapbox Standard (3D basemap). Building/road hover uses an invisible
    // streets-v8 hit-test overlay in the web map — Standard itself is not queryable.
    styleUri: 'mapbox://styles/mapbox/standard',
    supports3d: true,
  },
  satellite: {
    id: 'satellite',
    labelKey: 'styles.satellite',
    descriptionKey: 'styleDescriptions.satellite',
    // Classic satellite-streets: queryable building extrusions + POI labels.
    // Standard Satellite hid building hover (imagery composites over featureset tint).
    styleUri: 'mapbox://styles/mapbox/satellite-streets-v12',
    supports3d: true,
  },
  outdoors: {
    id: 'outdoors',
    labelKey: 'styles.outdoors',
    descriptionKey: 'styleDescriptions.outdoors',
    styleUri: 'mapbox://styles/mapbox/outdoors-v12',
    supports3d: false,
    terrainExaggeration: 1.2,
  },
  light: {
    id: 'light',
    labelKey: 'styles.light',
    descriptionKey: 'styleDescriptions.light',
    styleUri: 'mapbox://styles/mapbox/light-v11',
    supports3d: false,
  },
  dark: {
    id: 'dark',
    labelKey: 'styles.dark',
    descriptionKey: 'styleDescriptions.dark',
    styleUri: 'mapbox://styles/mapbox/dark-v11',
    supports3d: false,
  },
};

/**
 * World-level default camera for first visit.
 * Zoom ~2.1 frames a usable world overview without an oversized globe.
 * DiscoveryMap forces mercator projection on web for predictable first paint.
 */
export const WORLD_CAMERA = {
  center: { latitude: 20, longitude: 10 } satisfies Coordinates,
  zoom: 2.1,
} as const;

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
  const latDelta = (360 / 2 ** zoom) * (heightPx / 256);
  const lonDelta = (360 / 2 ** zoom) * (widthPx / 256);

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
