import type { GeoJSONSource, Map as MapboxMap, MapboxGeoJSONFeature, PointLike } from 'mapbox-gl';
import { colors } from '@hiddengems/design-tokens';
import type { Coordinates } from '@hiddengems/types';

/** User-location overlay — forest green primary from DESIGN.MD. */
const USER_LOCATION_COLOR = colors.primary;

type PolygonGeometry = {
  type: 'Polygon';
  coordinates: [number, number][][];
};

type FeatureGeometry =
  | { type: 'Point'; coordinates: [number, number] }
  | { type: 'MultiPoint'; coordinates: [number, number][] }
  | { type: 'LineString'; coordinates: [number, number][] }
  | { type: 'MultiLineString'; coordinates: [number, number][][] }
  | PolygonGeometry
  | { type: 'MultiPolygon'; coordinates: [number, number][][][] };

type SimpleFeature = {
  type: 'Feature';
  properties: Record<string, unknown> | null;
  geometry: FeatureGeometry;
};

type SimpleFeatureCollection = {
  type: 'FeatureCollection';
  features: SimpleFeature[];
};

type HoverableFeature = MapboxGeoJSONFeature & {
  id?: string | number;
  properties?: Record<string, unknown> | null;
  geometry?: FeatureGeometry;
};

export const USER_LOCATION_SOURCE = 'hg-user-location';
export const USER_LOCATION_ACCURACY_LAYER = 'hg-user-location-accuracy';
export const USER_LOCATION_ACCURACY_OUTLINE_LAYER = 'hg-user-location-accuracy-outline';
export const USER_LOCATION_DOT_LAYER = 'hg-user-location-dot';
export const USER_LOCATION_DOT_HALO_LAYER = 'hg-user-location-dot-halo';

export const HOVER_SOURCE = 'hg-hover-feature';
export const HOVER_FILL_LAYER = 'hg-hover-fill';
export const HOVER_LINE_LAYER = 'hg-hover-line';
export const HOVER_CIRCLE_LAYER = 'hg-hover-circle';

/** Invisible streets-v8 layers for hit-testing on non-queryable basemaps (Standard / Satellite). */
export const INTERACTION_SOURCE = 'hg-streets-interaction';
export const HIT_LAYER_PREFIX = 'hg-hit-';
/** Visible POI names once Mapbox Standard fades its own labels at high zoom. */
export const POI_LABEL_LAYER = 'hg-poi-labels';
/** Soft cap — past this, Standard indoor shells hide shops and feel empty. */
export const MAP_MAX_ZOOM = 18.5;
/** Comfortable inspect zoom — stay where basemap + overlay POIs remain readable. */
export const POI_INSPECT_ZOOM = 15.25;

export const LOCATION_OPT_IN_KEY = 'hiddengems.locationOptIn';
export const LAST_USER_LOCATION_KEY = 'hiddengems.lastUserLocation';

/** Styles whose basemap does not reliably expose footprints to queryRenderedFeatures. */
export function styleNeedsHitOverlay(styleId: string): boolean {
  return styleId === 'standard' || styleId === 'satellite';
}

/** Dark / imagery basemaps — lime accent reads better than forest primary. */
export function isDarkMapStyle(styleId: string): boolean {
  return styleId === 'dark' || styleId === 'satellite';
}

/**
 * Route stroke follows app chrome theme (same as Contribute / primary CTAs).
 * Dark chrome → lime; light chrome → forest primary.
 * Casing always uses high-contrast forest/white so strokes stay readable on
 * light Standard basemaps even when the line itself is lime.
 */
export function routeColorsForAppTheme(theme: 'light' | 'dark'): {
  line: string;
  casing: string;
} {
  if (theme === 'dark') {
    return { line: colors.accent, casing: colors.primary };
  }
  return { line: colors.primary, casing: colors.surface };
}

/** @deprecated Prefer routeColorsForAppTheme — kept for call sites keyed only on basemap. */
export function routeColorsForMapStyle(styleId: string): {
  line: string;
  casing: string;
} {
  return routeColorsForAppTheme(isDarkMapStyle(styleId) ? 'dark' : 'light');
}

/**
 * Standard basemap POI visibility.
 *
 * IMPORTANT: Do **not** call `setConfigProperty('basemap', …)` here. On Mapbox
 * Standard that API asynchronously rebuilds the imported style and drops all
 * runtime sources/layers (`community-places`, routes, etc.). Places then stay
 * invisible until the next camera interaction forces a re-sync. Community
 * markers use a brand-framed icon + halo so they stay distinguishable from
 * native POIs without a basemap rebuild.
 *
 * @returns always `false` (no style rebuild scheduled).
 */
export function configureStandardBasemapPois(map: MapboxMap, styleId: string): boolean {
  if (!styleNeedsHitOverlay(styleId)) return false;
  if (!isMapStyleReady(map)) return false;
  const mapFlag = map as MapboxMap & { __hgBasemapPoisConfiguredFor?: string };
  mapFlag.__hgBasemapPoisConfiguredFor = styleId;
  return false;
}

export type UserLocationState = {
  coordinates: Coordinates;
  accuracyMeters: number | null;
  updatedAt: number;
};

export type LocateUserErrorCode =
  | 'unsupported'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'unknown';

export class LocateUserError extends Error {
  code: LocateUserErrorCode;

  constructor(code: LocateUserErrorCode, message: string) {
    super(message);
    this.code = code;
    this.name = 'LocateUserError';
  }
}

const OWN_LAYER_PREFIXES = ['hg-', 'community-places', 'temp-pin'];

export function isOwnMapLayer(layerId: string | undefined): boolean {
  if (!layerId) return false;
  // Hit-test + high-zoom POI label overlays are intentionally queryable.
  if (layerId.startsWith(HIT_LAYER_PREFIX)) return false;
  if (layerId === POI_LABEL_LAYER) return false;
  return OWN_LAYER_PREFIXES.some((prefix) => layerId.startsWith(prefix));
}

type LayerWithSlot = {
  id: string;
  type: 'fill' | 'line' | 'circle' | 'fill-extrusion' | 'symbol';
  source: string;
  'source-layer': string;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
  slot?: string;
  minzoom?: number;
  maxzoom?: number;
  filter?: unknown;
};

/** True when Mapbox will accept addSource / addLayer / getSource. */
export function isMapStyleReady(map: MapboxMap): boolean {
  try {
    // During setStyle(), map.style is briefly undefined — getSource then throws getOwnSource.
    if (!(map as MapboxMap & { style?: unknown }).style) return false;
    return map.isStyleLoaded();
  } catch {
    return false;
  }
}

/** Safe getSource — Mapbox crashes with getOwnSource when style is mid-swap. */
export function safeGetSource(map: MapboxMap, sourceId: string) {
  if (!isMapStyleReady(map)) return undefined;
  try {
    return map.getSource(sourceId);
  } catch {
    return undefined;
  }
}

function safeGetLayer(map: MapboxMap, layerId: string) {
  if (!isMapStyleReady(map)) return undefined;
  try {
    return map.getLayer(layerId);
  } catch {
    return undefined;
  }
}

/**
 * Invisible Mapbox Streets v8 layers used only for pointer hit-testing.
 * Needed for Mapbox Standard / Standard Satellite (basemap tiles are not queryable).
 *
 * Buildings use fill-extrusion so pitched satellite/3D views still hit the
 * structure the user sees, not only the flat ground footprint.
 */
export function ensureInteractionHitLayers(map: MapboxMap, styleId: string) {
  if (!styleNeedsHitOverlay(styleId)) return;
  if (!isMapStyleReady(map)) return;

  try {
    configureStandardBasemapPois(map, styleId);

    // Keep the streets overlay stable — do not tear down/recreate the source on
    // every ensure (that was wiping hit layers and breaking POI hover/click).
    if (!safeGetSource(map, INTERACTION_SOURCE)) {
      map.addSource(INTERACTION_SOURCE, {
        type: 'vector',
        url: 'mapbox://mapbox.mapbox-streets-v8',
      });
    }

    // Mapbox Standard / Standard Satellite require a slot for custom layers.
    const slot = styleNeedsHitOverlay(styleId) ? 'top' : undefined;

    // Only discrete, hover-worthy features — not huge residential/forest landuse blobs.
    const layers: LayerWithSlot[] = [
      {
        id: `${HIT_LAYER_PREFIX}building`,
        type: 'fill-extrusion',
        source: INTERACTION_SOURCE,
        'source-layer': 'building',
        paint: {
          // Keep nearly invisible but queryable; pure 0 can be skipped on some GPUs.
          'fill-extrusion-color': '#000000',
          'fill-extrusion-opacity': 0.01,
          'fill-extrusion-height': [
            'coalesce',
            ['get', 'height'],
            ['get', 'render_height'],
            12,
          ],
          'fill-extrusion-base': [
            'coalesce',
            ['get', 'min_height'],
            ['get', 'render_min_height'],
            0,
          ],
        },
        minzoom: 13,
      },
      {
        id: `${HIT_LAYER_PREFIX}park`,
        type: 'fill',
        source: INTERACTION_SOURCE,
        'source-layer': 'landuse',
        filter: [
          'match',
          ['get', 'class'],
          ['park', 'cemetery', 'pitch', 'recreation_ground', 'garden', 'playground', 'golf_course', 'zoo'],
          true,
          false,
        ],
        paint: { 'fill-opacity': 0.01 },
        minzoom: 12,
      },
      {
        id: `${HIT_LAYER_PREFIX}water`,
        type: 'fill',
        source: INTERACTION_SOURCE,
        'source-layer': 'water',
        paint: { 'fill-opacity': 0.01 },
        minzoom: 10,
      },
      {
        // Generous invisible POI targets — satellite labels sit offset from the point.
        id: `${HIT_LAYER_PREFIX}poi`,
        type: 'circle',
        source: INTERACTION_SOURCE,
        'source-layer': 'poi_label',
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            12,
            18,
            15,
            28,
            18,
            36,
          ],
          'circle-opacity': 0.02,
          'circle-stroke-width': 0,
        },
        minzoom: 11,
      },
      {
        // Take over naming when Standard's own POI labels thin out / vanish indoors.
        id: POI_LABEL_LAYER,
        type: 'symbol',
        source: INTERACTION_SOURCE,
        'source-layer': 'poi_label',
        minzoom: 15.25,
        layout: {
          'text-field': [
            'coalesce',
            ['get', 'name'],
            ['get', 'name_en'],
            ['get', 'name_fi'],
            '',
          ],
          'text-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            15.25,
            11,
            17,
            12.5,
            18.5,
            13.5,
          ],
          // Widely available stacks — avoid style-specific fonts that can fail addLayer.
          'text-font': ['Open Sans Semibold', 'Arial Unicode MS Regular'],
          'text-offset': [0, 0.95],
          'text-anchor': 'top',
          'text-max-width': 9,
          'text-allow-overlap': false,
          'text-ignore-placement': false,
          'text-optional': true,
          'icon-allow-overlap': true,
        },
        paint: {
          'text-color': '#1f2933',
          'text-halo-color': '#ffffff',
          'text-halo-width': 1.4,
          'text-halo-blur': 0.25,
        },
      },
    ];

    // Drop legacy layers that block upgrades (flat building fill, roads).
    for (const legacyId of [`${HIT_LAYER_PREFIX}road`, `${HIT_LAYER_PREFIX}building-fill`]) {
      if (safeGetLayer(map, legacyId)) map.removeLayer(legacyId);
    }

    // If an older flat building fill exists under the same id, replace it.
    const buildingId = `${HIT_LAYER_PREFIX}building`;
    const existingBuilding = safeGetLayer(map, buildingId) as { type?: string } | undefined;
    if (existingBuilding && existingBuilding.type !== 'fill-extrusion') {
      map.removeLayer(buildingId);
    }

    for (const layer of layers) {
      if (safeGetLayer(map, layer.id)) continue;
      const definition = slot ? { ...layer, slot } : layer;
      map.addLayer(definition as Parameters<MapboxMap['addLayer']>[0]);
    }
  } catch {
    // Style can disappear mid-ensure during setStyle / HMR — never crash the map shell.
  }
}

export function readLocationOptIn(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(LOCATION_OPT_IN_KEY) === '1';
}

export function writeLocationOptIn(enabled: boolean) {
  if (typeof window === 'undefined') return;
  if (enabled) {
    window.localStorage.setItem(LOCATION_OPT_IN_KEY, '1');
    // Clear legacy session key if present.
    window.sessionStorage.removeItem(LOCATION_OPT_IN_KEY);
  } else {
    window.localStorage.removeItem(LOCATION_OPT_IN_KEY);
    window.sessionStorage.removeItem(LOCATION_OPT_IN_KEY);
    window.localStorage.removeItem(LAST_USER_LOCATION_KEY);
  }
}

/** Last successful locate — used as the first-paint camera on reload. */
export function readLastUserLocation(): UserLocationState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_USER_LOCATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserLocationState>;
    const latitude = parsed.coordinates?.latitude;
    const longitude = parsed.coordinates?.longitude;
    if (typeof latitude !== 'number' || typeof longitude !== 'number') return null;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    return {
      coordinates: { latitude, longitude },
      accuracyMeters:
        typeof parsed.accuracyMeters === 'number' && Number.isFinite(parsed.accuracyMeters)
          ? parsed.accuracyMeters
          : null,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function writeLastUserLocation(location: UserLocationState) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    LAST_USER_LOCATION_KEY,
    JSON.stringify({
      coordinates: location.coordinates,
      accuracyMeters: location.accuracyMeters,
      updatedAt: location.updatedAt,
    }),
  );
}

/** Approximate geodesic circle as polygon (meters). */
export function circlePolygon(
  center: Coordinates,
  radiusMeters: number,
  steps = 64,
): PolygonGeometry {
  const coords: [number, number][] = [];
  const lat = (center.latitude * Math.PI) / 180;
  const lng = (center.longitude * Math.PI) / 180;
  const angular = radiusMeters / 6_371_000;

  for (let i = 0; i <= steps; i += 1) {
    const bearing = (i / steps) * Math.PI * 2;
    const lat2 = Math.asin(
      Math.sin(lat) * Math.cos(angular) + Math.cos(lat) * Math.sin(angular) * Math.cos(bearing),
    );
    const lng2 =
      lng +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angular) * Math.cos(lat),
        Math.cos(angular) - Math.sin(lat) * Math.sin(lat2),
      );
    coords.push([(lng2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
  }

  return { type: 'Polygon', coordinates: [coords] };
}

export function userLocationToGeoJSON(location: UserLocationState | null): SimpleFeatureCollection {
  if (!location) {
    return { type: 'FeatureCollection', features: [] };
  }

  const features: SimpleFeature[] = [
    {
      type: 'Feature',
      properties: { kind: 'dot' },
      geometry: {
        type: 'Point',
        coordinates: [location.coordinates.longitude, location.coordinates.latitude],
      },
    },
  ];

  const accuracy = location.accuracyMeters;
  if (typeof accuracy === 'number' && accuracy > 0 && accuracy < 5000) {
    features.unshift({
      type: 'Feature',
      properties: { kind: 'accuracy' },
      geometry: circlePolygon(location.coordinates, accuracy),
    });
  }

  return { type: 'FeatureCollection', features };
}

function styleSlot(styleId: string): string | undefined {
  return styleNeedsHitOverlay(styleId) ? 'top' : undefined;
}

function addGeoJsonLayer(
  map: MapboxMap,
  definition: Record<string, unknown> & { id: string },
  slot?: string,
) {
  // setStyle wipes layers; skip if already present to avoid remove/add races
  // (hover + style.load can call ensure* concurrently → "already exists").
  if (safeGetLayer(map, definition.id)) return;
  try {
    const withSlot = slot ? { ...definition, slot } : definition;
    map.addLayer(withSlot as Parameters<MapboxMap['addLayer']>[0]);
  } catch {
    /* duplicate add from a parallel ensure — ignore */
  }
}

/** Brand accuracy ring + location dot. Uses Standard `top` slot when needed. */
export function ensureUserLocationLayers(map: MapboxMap, styleId: string) {
  if (!isMapStyleReady(map)) return;

  try {
  if (!safeGetSource(map, USER_LOCATION_SOURCE)) {
    map.addSource(USER_LOCATION_SOURCE, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }

  const slot = styleSlot(styleId);

  addGeoJsonLayer(
    map,
    {
      id: USER_LOCATION_ACCURACY_LAYER,
      type: 'fill',
      source: USER_LOCATION_SOURCE,
      filter: ['==', ['get', 'kind'], 'accuracy'],
      paint: {
        'fill-color': USER_LOCATION_COLOR,
        'fill-opacity': 0.16,
      },
    },
    slot,
  );

  addGeoJsonLayer(
    map,
    {
      id: USER_LOCATION_ACCURACY_OUTLINE_LAYER,
      type: 'line',
      source: USER_LOCATION_SOURCE,
      filter: ['==', ['get', 'kind'], 'accuracy'],
      paint: {
        'line-color': USER_LOCATION_COLOR,
        'line-width': 1.5,
        'line-opacity': 0.45,
      },
    },
    slot,
  );

  addGeoJsonLayer(
    map,
    {
      id: USER_LOCATION_DOT_HALO_LAYER,
      type: 'circle',
      source: USER_LOCATION_SOURCE,
      filter: ['==', ['get', 'kind'], 'dot'],
      paint: {
        'circle-radius': 16,
        'circle-color': USER_LOCATION_COLOR,
        'circle-opacity': 0.22,
      },
    },
    slot,
  );

  addGeoJsonLayer(
    map,
    {
      id: USER_LOCATION_DOT_LAYER,
      type: 'circle',
      source: USER_LOCATION_SOURCE,
      filter: ['==', ['get', 'kind'], 'dot'],
      paint: {
        'circle-radius': 8,
        'circle-color': USER_LOCATION_COLOR,
        'circle-stroke-width': 3,
        'circle-stroke-color': '#FFFFFF',
      },
    },
    slot,
  );
  } catch {
    /* style mid-swap */
  }
}

export function syncUserLocation(
  map: MapboxMap,
  location: UserLocationState | null,
  styleId: string,
) {
  if (!isMapStyleReady(map)) return;
  ensureUserLocationLayers(map, styleId);
  const source = safeGetSource(map, USER_LOCATION_SOURCE) as GeoJSONSource | undefined;
  source?.setData(userLocationToGeoJSON(location));
}

export function ensureHoverLayers(map: MapboxMap, styleId: string) {
  if (!isMapStyleReady(map)) return;

  try {
  if (!safeGetSource(map, HOVER_SOURCE)) {
    map.addSource(HOVER_SOURCE, {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
  }

  const slot = styleSlot(styleId);

  addGeoJsonLayer(
    map,
    {
      id: HOVER_FILL_LAYER,
      type: 'fill',
      source: HOVER_SOURCE,
      filter: [
        'any',
        ['==', ['geometry-type'], 'Polygon'],
        ['==', ['geometry-type'], 'MultiPolygon'],
      ],
      paint: {
        'fill-color': '#174C3C',
        'fill-opacity': 0.18,
      },
    },
    slot,
  );

  addGeoJsonLayer(
    map,
    {
      id: HOVER_LINE_LAYER,
      type: 'line',
      source: HOVER_SOURCE,
      filter: [
        'any',
        ['==', ['geometry-type'], 'Polygon'],
        ['==', ['geometry-type'], 'MultiPolygon'],
        ['==', ['geometry-type'], 'LineString'],
        ['==', ['geometry-type'], 'MultiLineString'],
      ],
      paint: {
        'line-color': '#A8D96C',
        'line-width': [
          'match',
          ['geometry-type'],
          'LineString',
          5,
          'MultiLineString',
          5,
          2.5,
        ],
        'line-opacity': 0.95,
      },
    },
    slot,
  );

  addGeoJsonLayer(
    map,
    {
      id: HOVER_CIRCLE_LAYER,
      type: 'circle',
      source: HOVER_SOURCE,
      filter: [
        'any',
        ['==', ['geometry-type'], 'Point'],
        ['==', ['geometry-type'], 'MultiPoint'],
      ],
      paint: {
        'circle-radius': 12,
        'circle-color': '#A8D96C',
        'circle-opacity': 0.35,
        'circle-stroke-width': 2,
        'circle-stroke-color': '#174C3C',
      },
    },
    slot,
  );
  } catch {
    /* style mid-swap */
  }
}

export function clearHoverFeature(map: MapboxMap) {
  const source = safeGetSource(map, HOVER_SOURCE) as GeoJSONSource | undefined;
  source?.setData({ type: 'FeatureCollection', features: [] });
}

export function setHoverFeature(map: MapboxMap, feature: HoverableFeature, styleId = 'standard') {
  ensureHoverLayers(map, styleId);
  const source = safeGetSource(map, HOVER_SOURCE) as GeoJSONSource | undefined;
  if (!source || !feature.geometry) return;

  source.setData({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: feature.properties ?? {},
        geometry: feature.geometry,
      },
    ],
  });
}

/** Park-like landuse classes worth hovering — exclude residential/forest mega-polygons. */
const PARK_LANDUSE_CLASSES = new Set([
  'park',
  'cemetery',
  'pitch',
  'recreation_ground',
  'garden',
  'playground',
  'golf_course',
  'zoo',
]);

function featureClass(feature: HoverableFeature): string {
  const value = feature.properties?.class ?? feature.properties?.type;
  return typeof value === 'string' ? value.toLowerCase() : '';
}

function sourceKind(feature: HoverableFeature): string {
  return (feature.sourceLayer ?? feature.layer?.id ?? '').toLowerCase();
}

const TRANSPORT_CLASSES = new Set([
  'motorway',
  'trunk',
  'primary',
  'secondary',
  'tertiary',
  'street',
  'service',
  'path',
  'footway',
  'pedestrian',
  'sidewalk',
  'cycleway',
  'track',
  'trail',
  'walkway',
  'steps',
  'crossing',
  'link',
  'ferry',
  'rail',
  'subway',
  'tram',
]);

/** Linear transport layers — roads, paths, sidewalks — not useful for hover. */
function isTransportLine(kind: string, cls: string, layerId: string): boolean {
  if (
    kind.includes('road') ||
    kind.includes('street') ||
    kind.includes('bridge') ||
    kind.includes('tunnel') ||
    layerId.includes('road')
  ) {
    return true;
  }
  return TRANSPORT_CLASSES.has(cls);
}

/**
 * Priority: named shop/POI → building → water → park.
 * Malls/buildings must not swallow nearby café/shop hits (green fill over whole footprint).
 * Roads / paths are ignored. Lower is better. null = reject.
 */
function hoverPriority(feature: HoverableFeature): number | null {
  const layerId = feature.layer?.id ?? '';
  if (isOwnMapLayer(layerId)) return null;
  if (!feature.geometry) return null;

  // Lines are almost always roads/paths — skip them.
  const geomType = feature.geometry.type;
  if (geomType === 'LineString' || geomType === 'MultiLineString') return null;

  const kind = sourceKind(feature);
  const cls = featureClass(feature);
  const isHit = layerId.startsWith(HIT_LAYER_PREFIX);

  // Skip roads, footpaths, cycleways — noisy and not actionable.
  if (isTransportLine(kind, cls, layerId)) return null;

  // Standard basemap featureset hits often omit layer/sourceLayer — treat named points as POIs.
  if (
    !layerId &&
    !kind &&
    (geomType === 'Point' || geomType === 'MultiPoint') &&
    extractMapFeatureName(feature.properties)
  ) {
    return 0;
  }

  if (
    kind.includes('poi') ||
    kind.includes('transit') ||
    (layerId.includes('poi') && !layerId.includes('label-place'))
  ) {
    return 0;
  }

  if (kind.includes('building') || layerId.includes('building')) return 1;

  if (kind.includes('water') && !kind.includes('way-label') && !kind.includes('shadow')) {
    return 2;
  }

  // Only small park-like landuse — never generic residential/wood/scrub blobs.
  if (kind.includes('landuse') || kind.includes('park') || (isHit && layerId.includes('park'))) {
    if (PARK_LANDUSE_CLASSES.has(cls) || layerId.includes(`${HIT_LAYER_PREFIX}park`)) {
      return 3;
    }
    return null;
  }

  // Reject landcover / national_park mega areas / admin boundaries.
  if (
    kind.includes('landcover') ||
    kind.includes('national_park') ||
    kind.includes('admin') ||
    kind.includes('boundary') ||
    kind.includes('housenum')
  ) {
    return null;
  }

  return null;
}

/** Approximate lon/lat span of a geometry — used to drop neighborhood-sized blobs. */
function geometrySpanDegrees(geometry: FeatureGeometry): number {
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  const visit = (pair: [number, number]) => {
    minLng = Math.min(minLng, pair[0]);
    maxLng = Math.max(maxLng, pair[0]);
    minLat = Math.min(minLat, pair[1]);
    maxLat = Math.max(maxLat, pair[1]);
  };

  const walk = (coords: unknown): void => {
    if (!Array.isArray(coords) || coords.length === 0) return;
    if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
      visit(coords as [number, number]);
      return;
    }
    for (const child of coords) walk(child);
  };

  walk(geometry.coordinates);
  if (!Number.isFinite(minLng)) return 0;
  return Math.max(maxLng - minLng, maxLat - minLat);
}

function isTooLargeToHover(feature: HoverableFeature, zoom: number): boolean {
  if (!feature.geometry) return true;
  const type = feature.geometry.type;
  // Roads/points are fine; only clamp large fills.
  if (type === 'Point' || type === 'MultiPoint' || type === 'LineString' || type === 'MultiLineString') {
    return false;
  }

  const span = geometrySpanDegrees(feature.geometry);
  // Rough caps: ~250m at z15+, ~600m at z13, ~1.5km otherwise.
  const maxSpan = zoom >= 15 ? 0.0025 : zoom >= 13 ? 0.006 : 0.015;
  return span > maxSpan;
}

/**
 * Safe wrapper around Mapbox `queryRenderedFeatures`.
 * Mapbox Standard / 3D model tiles can throw (`getModel` undefined) when querying
 * all layers — never let that bubble into React.
 */
export function safeQueryRenderedFeatures(
  map: MapboxMap,
  pointOrBox: PointLike | [PointLike, PointLike],
  options?: {
    layers?: string[];
    /** GL JS v3 featureset target (e.g. Standard basemap `poi`). */
    target?: { featuresetId: string; importId?: string };
  },
): MapboxGeoJSONFeature[] {
  try {
    if (!isMapStyleReady(map)) return [];
    if (options?.target) {
      return map.queryRenderedFeatures(pointOrBox, {
        target: options.target,
      }) as MapboxGeoJSONFeature[];
    }
    if (options?.layers) {
      const layers = options.layers.filter((id) => Boolean(safeGetLayer(map, id)));
      if (layers.length === 0) return [];
      return map.queryRenderedFeatures(pointOrBox, { layers });
    }
    return map.queryRenderedFeatures(pointOrBox);
  } catch {
    return [];
  }
}

const HOVER_HIT_LAYERS = [
  `${HIT_LAYER_PREFIX}building`,
  `${HIT_LAYER_PREFIX}park`,
  `${HIT_LAYER_PREFIX}water`,
  `${HIT_LAYER_PREFIX}poi`,
] as const;

function pointToXY(point: PointLike): { x: number; y: number } {
  if (Array.isArray(point)) return { x: point[0], y: point[1] };
  return { x: point.x, y: point.y };
}

function pointHitBox(point: PointLike, pad: number): [PointLike, PointLike] {
  const { x, y } = pointToXY(point);
  return [
    [x - pad, y - pad],
    [x + pad, y + pad],
  ];
}

/** Read a human label from Mapbox vector / geocode feature properties. */
export function extractMapFeatureName(
  properties: Record<string, unknown> | null | undefined,
): string | null {
  if (!properties) return null;

  const preferredKeys = [
    'name',
    'Name',
    'name_en',
    'name_fi',
    'name_sv',
    'name_int',
    'name:en',
    'name:fi',
    'name:sv',
  ];
  for (const key of preferredKeys) {
    const value = properties[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }

  for (const [key, value] of Object.entries(properties)) {
    if (
      (key === 'name' || key.startsWith('name_') || key.startsWith('name:')) &&
      typeof value === 'string' &&
      value.trim()
    ) {
      return value.trim();
    }
  }

  return null;
}

/** Larger hit pad when the camera is pitched (satellite 3D / Standard). */
function pitchAwarePad(map: MapboxMap, base: number): number {
  const pitch = map.getPitch();
  if (pitch <= 20) return base;
  if (pitch <= 45) return base + 10;
  return base + 18;
}

function featurePointDistanceSq(feature: HoverableFeature, point: PointLike, map: MapboxMap): number {
  const { x, y } = pointToXY(point);
  const geom = feature.geometry;
  if (!geom) return Number.POSITIVE_INFINITY;

  let lng: number | null = null;
  let lat: number | null = null;
  if (geom.type === 'Point') {
    lng = geom.coordinates[0];
    lat = geom.coordinates[1];
  } else if (geom.type === 'MultiPoint' && geom.coordinates[0]) {
    lng = geom.coordinates[0][0];
    lat = geom.coordinates[0][1];
  }
  if (lng == null || lat == null) return Number.POSITIVE_INFINITY;

  try {
    const projected = map.project([lng, lat]);
    const dx = projected.x - x;
    const dy = projected.y - y;
    return dx * dx + dy * dy;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

export type ClickMapFeature = {
  name: string;
  coordinates: Coordinates | null;
};

function coordinatesFromFeature(feature: HoverableFeature): Coordinates | null {
  const geom = feature.geometry;
  if (!geom) return null;
  if (geom.type === 'Point') {
    return { longitude: geom.coordinates[0], latitude: geom.coordinates[1] };
  }
  if (geom.type === 'MultiPoint' && geom.coordinates[0]) {
    return {
      longitude: geom.coordinates[0][0],
      latitude: geom.coordinates[0][1],
    };
  }
  return null;
}

function closestNamedFeature(
  features: HoverableFeature[],
  point: PointLike,
  map: MapboxMap,
): HoverableFeature | null {
  let best: HoverableFeature | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const feature of features) {
    if (!extractMapFeatureName(feature.properties)) continue;
    const dist = featurePointDistanceSq(feature, point, map);
    if (dist < bestDist) {
      bestDist = dist;
      best = feature;
    }
  }
  return best;
}

function clickFeatureFromHoverable(feature: HoverableFeature | null): ClickMapFeature | null {
  const name = extractMapFeatureName(feature?.properties);
  if (!name || !feature) return null;
  return { name, coordinates: coordinatesFromFeature(feature) };
}

/**
 * Prefer the visible Standard/Satellite basemap POI featureset, then our
 * streets-v8 hit/label overlays. Featureset matches what the user actually sees.
 */
function pickNamedPoiFeatureNear(
  map: MapboxMap,
  point: PointLike,
  pad: number,
  styleId?: string,
): ClickMapFeature | null {
  const box = pointHitBox(point, pad);

  if (!styleId || styleNeedsHitOverlay(styleId)) {
    const basemapPois = safeQueryRenderedFeatures(map, box, {
      target: { featuresetId: 'poi', importId: 'basemap' },
    }) as HoverableFeature[];
    const fromBasemap = clickFeatureFromHoverable(
      closestNamedFeature(basemapPois, point, map),
    );
    if (fromBasemap) return fromBasemap;
  }

  const overlayLayers = [`${HIT_LAYER_PREFIX}poi`, POI_LABEL_LAYER].filter((id) =>
    Boolean(safeGetLayer(map, id)),
  );
  if (overlayLayers.length > 0) {
    const overlayPois = safeQueryRenderedFeatures(map, box, {
      layers: overlayLayers,
    }) as HoverableFeature[];
    const fromOverlay = clickFeatureFromHoverable(
      closestNamedFeature(overlayPois, point, map),
    );
    if (fromOverlay) return fromOverlay;
  }

  return null;
}

/**
 * Prefer a labeled POI / named map feature under the click.
 * Buildings often have no name; POI labels (e.g. school names) should win for spot titles.
 */
export function pickClickFeature(
  map: MapboxMap,
  point: PointLike,
  styleId?: string,
): ClickMapFeature | null {
  if (!isMapStyleReady(map)) return null;

  const pad = pitchAwarePad(map, 28);
  const namedPoi = pickNamedPoiFeatureNear(map, point, pad, styleId);
  if (namedPoi) return namedPoi;

  // Non-overlay styles: scan rendered layers for POI / place labels near the point.
  if (!styleId || !styleNeedsHitOverlay(styleId)) {
    const rendered = safeQueryRenderedFeatures(map, pointHitBox(point, pad)) as HoverableFeature[];
    let best: HoverableFeature | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const feature of rendered) {
      const layerId = feature.layer?.id ?? '';
      if (isOwnMapLayer(layerId)) continue;
      const kind = `${feature.sourceLayer ?? ''} ${layerId}`.toLowerCase();
      if (!kind.includes('poi') && !kind.includes('place-label') && !kind.includes('transit')) {
        continue;
      }
      if (!extractMapFeatureName(feature.properties)) continue;
      const dist = featurePointDistanceSq(feature, point, map);
      if (dist < bestDist) {
        bestDist = dist;
        best = feature;
      }
    }
    const name = extractMapFeatureName(best?.properties);
    if (name) return { name, coordinates: best ? coordinatesFromFeature(best) : null };
  }

  const hover = pickHoverFeature(map, point, styleId);
  const hoverName = extractMapFeatureName(hover?.properties);
  if (hoverName) {
    return { name: hoverName, coordinates: hover ? coordinatesFromFeature(hover) : null };
  }

  // Building footprint hit with no name — still try a wider POI search nearby.
  if (hover?.layer?.id?.includes('building')) {
    return pickNamedPoiFeatureNear(map, point, pad + 16, styleId);
  }

  return null;
}

export function pickClickFeatureName(
  map: MapboxMap,
  point: PointLike,
  styleId?: string,
): string | null {
  return pickClickFeature(map, point, styleId)?.name ?? null;
}

/** Loose label match for "Fazer" vs "Fazer Leipomo". */
export function mapLabelsMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  const left = (a ?? '').trim().toLowerCase();
  const right = (b ?? '').trim().toLowerCase();
  if (!left || !right) return false;
  return left === right || left.includes(right) || right.includes(left);
}

export function pickHoverFeature(
  map: MapboxMap,
  point: PointLike,
  styleId?: string,
): HoverableFeature | null {
  // Prefer dedicated hit-overlay layers on Standard/Satellite — querying the full
  // Standard style can crash inside Mapbox model padding evaluation.
  const hitLayers = HOVER_HIT_LAYERS.filter((id) => Boolean(safeGetLayer(map, id)));
  const preferHitOnly = Boolean(styleId && styleNeedsHitOverlay(styleId)) || hitLayers.length > 0;
  const poiPad = pitchAwarePad(map, 22);
  const box = pointHitBox(point, poiPad);

  // Named POIs first — basemap featureset matches visible Standard labels.
  if (!styleId || styleNeedsHitOverlay(styleId)) {
    const basemapPois = safeQueryRenderedFeatures(map, box, {
      target: { featuresetId: 'poi', importId: 'basemap' },
    }) as HoverableFeature[];
    const fromBasemap = closestNamedFeature(basemapPois, point, map);
    if (fromBasemap) return fromBasemap;
  }

  const overlayLayers = [`${HIT_LAYER_PREFIX}poi`, POI_LABEL_LAYER].filter((id) =>
    Boolean(safeGetLayer(map, id)),
  );
  if (overlayLayers.length > 0) {
    const overlayPois = safeQueryRenderedFeatures(map, box, {
      layers: overlayLayers,
    }) as HoverableFeature[];
    const fromOverlay = closestNamedFeature(overlayPois, point, map);
    if (fromOverlay) return fromOverlay;
  }

  const queryGeometry =
    preferHitOnly && hitLayers.length > 0
      ? pointHitBox(point, pitchAwarePad(map, 10))
      : point;

  const features = (
    preferHitOnly && hitLayers.length > 0
      ? safeQueryRenderedFeatures(map, queryGeometry, { layers: [...hitLayers] })
      : safeQueryRenderedFeatures(map, queryGeometry)
  ) as HoverableFeature[];

  const zoom = map.getZoom();

  const candidates = features
    .map((feature) => {
      const priority = hoverPriority(feature);
      if (priority == null) return null;
      if (isTooLargeToHover(feature, zoom)) return null;
      const span = feature.geometry ? geometrySpanDegrees(feature.geometry) : 0;
      const named = Boolean(extractMapFeatureName(feature.properties));
      // Named POIs beat unnamed buildings for recognition (satellite labels).
      const nameBoost = named && priority === 0 ? -0.5 : named ? -0.25 : 0;
      return { feature, priority: priority + nameBoost, span };
    })
    .filter((item): item is { feature: HoverableFeature; priority: number; span: number } =>
      Boolean(item),
    )
    .sort((a, b) => a.priority - b.priority || a.span - b.span);

  return candidates[0]?.feature ?? null;
}

export function featureIdentity(feature: HoverableFeature): string {
  const layerId = feature.layer?.id ?? 'unknown';
  const source = feature.source ?? '';
  const sourceLayer = feature.sourceLayer ?? '';
  const id = feature.id ?? feature.properties?.id ?? feature.properties?.name ?? '';
  return `${source}:${sourceLayer}:${layerId}:${String(id)}`;
}

/** Duck-type PositionError — `instanceof` is unreliable across browser realms. */
function isPositionError(error: unknown): error is GeolocationPositionError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    typeof (error as { code: unknown }).code === 'number'
  );
}

function positionErrorToLocateError(error: GeolocationPositionError): LocateUserError {
  if (error.code === 1) return new LocateUserError('denied', error.message);
  if (error.code === 2) return new LocateUserError('unavailable', error.message);
  if (error.code === 3) return new LocateUserError('timeout', error.message);
  return new LocateUserError('unknown', error.message);
}

function requestPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

/** Reject coarse network/IP estimates that can be kilometers off. */
const MAX_ACCEPTABLE_ACCURACY_METERS = 1_000;

function assertUsablePosition(position: GeolocationPosition): GeolocationPosition {
  const accuracy = position.coords.accuracy;
  if (Number.isFinite(accuracy) && accuracy > MAX_ACCEPTABLE_ACCURACY_METERS) {
    throw new LocateUserError(
      'unavailable',
      `Location accuracy too coarse (${Math.round(accuracy)}m)`,
    );
  }
  return position;
}

/**
 * One-shot high-accuracy browser geolocation only — no IP/network approximation.
 * Requires an explicit site Allow (and working OS location services).
 */
export async function getCurrentPositionOnce(): Promise<GeolocationPosition> {
  if (typeof window === 'undefined' || !navigator.geolocation) {
    throw new LocateUserError('unsupported', 'Geolocation unsupported');
  }

  if (!window.isSecureContext) {
    throw new LocateUserError(
      'unavailable',
      'Geolocation requires a secure context (HTTPS or localhost)',
    );
  }

  // Always call getCurrentPosition on this path (Locate is a user gesture).
  // That is the only way the browser can show the native Allow dialog when
  // permission is still "prompt". We never short-circuit on Permissions API
  // "denied" here — if the site was previously Blocked, the browser will not
  // re-prompt and will fail with PERMISSION_DENIED (code 1).
  try {
    const position = await requestPosition({
      enableHighAccuracy: true,
      timeout: 20_000,
      maximumAge: 0,
    });
    return assertUsablePosition(position);
  } catch (error) {
    if (error instanceof LocateUserError) throw error;
    if (isPositionError(error)) throw positionErrorToLocateError(error);
    throw new LocateUserError(
      'unknown',
      error instanceof Error ? error.message : 'Locate failed',
    );
  }
}

/** Resolve precise user location from the browser only. */
export async function resolveUserLocation(): Promise<UserLocationState> {
  const position = await getCurrentPositionOnce();
  return {
    coordinates: {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    },
    accuracyMeters: Number.isFinite(position.coords.accuracy)
      ? position.coords.accuracy
      : null,
    updatedAt: Date.now(),
  };
}

export async function queryGeolocationPermission(): Promise<PermissionState | 'unsupported'> {
  try {
    if (!navigator.permissions?.query) return 'unsupported';
    const status = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
    return status.state;
  } catch {
    return 'unsupported';
  }
}

export function zoomForAccuracy(accuracyMeters: number | null, currentZoom: number): number {
  if (accuracyMeters == null) return Math.max(currentZoom, 14);
  if (accuracyMeters <= 30) return Math.max(currentZoom, 16);
  if (accuracyMeters <= 100) return Math.max(currentZoom, 15);
  if (accuracyMeters <= 500) return Math.max(currentZoom, 14);
  return Math.max(currentZoom, 13);
}

export function isAlreadyNearLocation(
  mapCenter: Coordinates,
  user: Coordinates,
  mapZoom: number,
): boolean {
  if (mapZoom < 12) return false;
  const dlat = (mapCenter.latitude - user.latitude) * 111_320;
  const dlng =
    (mapCenter.longitude - user.longitude) *
    111_320 *
    Math.cos((user.latitude * Math.PI) / 180);
  const meters = Math.sqrt(dlat * dlat + dlng * dlng);
  return meters < 80;
}
