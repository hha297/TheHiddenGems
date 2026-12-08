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
/** 3D building hover — our layer, theme-colored (not basemap feature-state). */
export const HOVER_EXTRUSION_LAYER = 'hg-hover-extrusion';
/**
 * Satellite: real fill-extrusion from `composite`/`streets` building tiles.
 * Hover uses feature-state (whole 3D object) — GeoJSON overlays fail on imagery.
 */
export const SAT_BUILDING_LAYER = 'hg-sat-3d-buildings';

/**
 * 3D building hover tint only.
 * Light chrome → forest primary `#174C3C`; dark chrome → lime `#A8D96C`.
 */
export function buildingHoverColorForTheme(theme: 'light' | 'dark'): string {
  return theme === 'dark' ? colors.accent : colors.primary;
}

/** App-chrome theme → map hover / building highlight colors (matches primary CTA). */
export function hoverColorsForAppTheme(theme: 'light' | 'dark'): {
  highlight: string;
  select: string;
  fill: string;
  line: string;
  circle: string;
  circleStroke: string;
} {
  // 3D buildings + geo hover share the same brand tint (light forest / dark lime).
  const building = buildingHoverColorForTheme(theme);
  if (theme === 'dark') {
    return {
      highlight: building,
      select: building,
      fill: building,
      line: building,
      circle: building,
      circleStroke: '#FFFFFF',
    };
  }
  return {
    highlight: building,
    select: building,
    fill: building,
    line: building,
    circle: building,
    circleStroke: building,
  };
}

/** Invisible streets-v8 layers for hit-testing on non-queryable basemaps (Standard / Satellite). */
export const INTERACTION_SOURCE = 'hg-streets-interaction';
export const HIT_LAYER_PREFIX = 'hg-hit-';
/** Visible POI names once Mapbox Standard fades its own labels at high zoom. */
export const POI_LABEL_LAYER = 'hg-poi-labels';
/** GeoJSON POI labels forced visible at high zoom (Standard indoor fade workaround). */
export const DENSE_POI_SOURCE = 'hg-dense-poi';
export const DENSE_POI_LAYER = 'hg-dense-poi-labels';
/** Only force labels when Standard indoor wipe is strong (avoids doubling mid-zoom). */
export const DENSE_POI_MIN_ZOOM = 17;
/**
 * Hard max zoom (Mapbox tiles support up to 22). 20 keeps satellite imagery +
 * streets labels useful for mall-level POI separation without empty Standard shells.
 */
export const MAP_MAX_ZOOM = 20;
/** Inspect fly-to — close enough to separate shops inside a mall (desktop). */
export const POI_INSPECT_ZOOM = 18;
/** Mobile inspect zoom — lower so the spot card does not bury the pin. */
export const POI_INSPECT_ZOOM_MOBILE = 16;

export function poiInspectZoom(viewportWidth: number): number {
  return viewportWidth < 768 ? POI_INSPECT_ZOOM_MOBILE : POI_INSPECT_ZOOM;
}

export const LOCATION_OPT_IN_KEY = 'hiddengems.locationOptIn';
export const LAST_USER_LOCATION_KEY = 'hiddengems.lastUserLocation';

/**
 * Standard needs streets-v8 hit overlays (basemap tiles are not queryable).
 * Satellite (satellite-streets) also gets POI + building hit overlays: imagery
 * offsets labels and pitched extrusions often miss full-style queries.
 */
export function styleNeedsStreetsHitOverlay(styleId: string): boolean {
  return styleId === 'standard' || styleId === 'satellite';
}

/** Styles that use Mapbox Standard featuresets (buildings/poi) for interaction. */
export function styleNeedsHitOverlay(styleId: string): boolean {
  return styleId === 'standard';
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

export type LocateUserErrorCode = 'unsupported' | 'denied' | 'unavailable' | 'timeout' | 'unknown';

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
  if (layerId === DENSE_POI_LAYER) return false;
  // Satellite 3D building hover layer must remain queryable.
  if (layerId === SAT_BUILDING_LAYER) return false;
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
 * Satellite: invisible flat building footprints for hit-testing only.
 * No always-on 3D extrusion (that painted black boxes over imagery).
 * Visual hover is painted via GeoJSON fill+outline for the one hovered building.
 */
export function ensureSatelliteBuildingHoverLayer(
  map: MapboxMap,
  styleId: string,
  _theme: 'light' | 'dark' = 'light',
) {
  if (!isMapStyleReady(map)) return;

  if (styleId !== 'satellite') {
    if (safeGetLayer(map, SAT_BUILDING_LAYER)) {
      try {
        map.removeLayer(SAT_BUILDING_LAYER);
      } catch {
        /* style mid-swap */
      }
    }
    return;
  }

  const sourceId = safeGetSource(map, 'composite')
    ? 'composite'
    : INTERACTION_SOURCE;

  if (sourceId === INTERACTION_SOURCE && !safeGetSource(map, INTERACTION_SOURCE)) {
    try {
      map.addSource(INTERACTION_SOURCE, {
        type: 'vector',
        url: 'mapbox://mapbox.mapbox-streets-v8',
      });
    } catch {
      return;
    }
  }

  try {
    // Drop legacy fill-extrusion version (black 3D boxes) before adding flat hit fill.
    if (safeGetLayer(map, SAT_BUILDING_LAYER)) {
      const existing = map.getLayer(SAT_BUILDING_LAYER) as { type?: string } | undefined;
      if (existing?.type === 'fill') return;
      try {
        map.removeLayer(SAT_BUILDING_LAYER);
      } catch {
        /* style mid-swap */
      }
    }

    let beforeId: string | undefined;
    try {
      const style = map.getStyle();
      beforeId = style?.layers?.find(
        (layer) =>
          layer.type === 'symbol' &&
          (layer.id.includes('label') || layer.id.includes('place') || layer.id.includes('poi')),
      )?.id;
    } catch {
      beforeId = undefined;
    }

    const layerDef = {
      id: SAT_BUILDING_LAYER,
      type: 'fill' as const,
      source: sourceId,
      'source-layer': 'building',
      minzoom: 14,
      paint: {
        'fill-color': '#000000',
        // Must be > 0 or Mapbox skips the layer in hit-testing.
        'fill-opacity': 0.01,
      },
    };

    if (beforeId) {
      map.addLayer(layerDef as Parameters<MapboxMap['addLayer']>[0], beforeId);
    } else {
      map.addLayer(layerDef as Parameters<MapboxMap['addLayer']>[0]);
    }
  } catch {
    /* composite missing / style mid-swap */
  }
}

/**
 * Invisible Mapbox Streets v8 layers used only for pointer hit-testing.
 * Standard: park/water/poi (buildings via featureset — never top-slot building hit).
 * Satellite: POI circles + invisible SAT_BUILDING_LAYER fill (hit-test only).
 */
export function ensureInteractionHitLayers(map: MapboxMap, styleId: string) {
  if (!styleNeedsStreetsHitOverlay(styleId)) return;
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

    // Standard requires a slot; classic satellite-streets does not.
    const slot = styleNeedsHitOverlay(styleId) ? 'top' : undefined;

    // Drop legacy invisible building hits — Satellite uses SAT_BUILDING_LAYER instead.
    for (const legacyBuilding of [
      `${HIT_LAYER_PREFIX}building`,
      `${HIT_LAYER_PREFIX}building-fill`,
    ]) {
      if (safeGetLayer(map, legacyBuilding)) {
        try {
          map.removeLayer(legacyBuilding);
        } catch {
          /* style mid-swap */
        }
      }
    }

    const theme =
      (map as MapboxMap & { __hgHoverTheme?: 'light' | 'dark' }).__hgHoverTheme ?? 'light';
    ensureSatelliteBuildingHoverLayer(map, styleId, theme);

    const layers: LayerWithSlot[] = [
      {
        id: `${HIT_LAYER_PREFIX}park`,
        type: 'fill',
        source: INTERACTION_SOURCE,
        'source-layer': 'landuse',
        filter: [
          'match',
          ['get', 'class'],
          [
            'park',
            'cemetery',
            'pitch',
            'recreation_ground',
            'garden',
            'playground',
            'golf_course',
            'zoo',
          ],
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
            14,
            15,
            18,
            17,
            22,
            19,
            26,
            20,
            30,
          ],
          'circle-opacity': 0.02,
          'circle-stroke-width': 0,
        },
        minzoom: 11,
      },
      // NOTE: Do not add a second vector POI label layer on Standard — it doubles
      // Mapbox's own labels at mid zoom. High-zoom shops use DENSE_POI GeoJSON instead.
    ];

    // Drop legacy layers (roads + old overlapping POI label overlay).
    for (const legacyId of [`${HIT_LAYER_PREFIX}road`, POI_LABEL_LAYER]) {
      if (safeGetLayer(map, legacyId)) {
        try {
          map.removeLayer(legacyId);
        } catch {
          /* style mid-swap */
        }
      }
    }

    for (const layer of layers) {
      if (safeGetLayer(map, layer.id)) continue;
      const definition = slot ? { ...layer, slot } : layer;
      try {
        map.addLayer(definition as Parameters<MapboxMap['addLayer']>[0]);
      } catch {
        // Parallel ensure* / style.load races — "already exists" is safe to ignore.
      }
    }
  } catch {
    // Style can disappear mid-ensure during setStyle / HMR — never crash the map shell.
  }

  ensureDensePoiLayers(map, styleId);
}

const SHOP_MAKI = new Set([
  'restaurant',
  'restaurant-pizza',
  'restaurant-noodle',
  'restaurant-seafood',
  'fast-food',
  'cafe',
  'bakery',
  'bar',
  'beer',
  'grocery',
  'shop',
  'clothing-store',
  'convenience',
  'pharmacy',
  'fitness-centre',
  'alcohol-shop',
  'ice-cream',
  'confectionery',
  'furniture',
  'jewelry-store',
  'shoe',
  'music',
  'bookstore',
]);

const NOISY_MAKI = new Set([
  'bus',
  'rail',
  'rail-metro',
  'rail-light',
  'entrance',
  'door',
  'toilet',
  'parking',
  'parking-garage',
  'elevator',
]);

function densePoiPriority(maki: string, name: string): number {
  const key = maki.toLowerCase();
  if (SHOP_MAKI.has(key) || key.includes('restaurant') || key.includes('shop')) return 0;
  if (NOISY_MAKI.has(key) || /asema|station|entrance|wc/i.test(name)) return 2;
  return 1;
}

/**
 * GeoJSON label layer for max-zoom only — one copy per shop, no stack on basemap labels.
 */
export function ensureDensePoiLayers(map: MapboxMap, styleId: string) {
  if (!isMapStyleReady(map)) return;

  if (styleId !== 'standard') {
    if (safeGetLayer(map, DENSE_POI_LAYER)) {
      try {
        map.removeLayer(DENSE_POI_LAYER);
      } catch {
        /* style mid-swap */
      }
    }
    return;
  }

  try {
    if (!safeGetSource(map, DENSE_POI_SOURCE)) {
      map.addSource(DENSE_POI_SOURCE, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }

    if (safeGetLayer(map, DENSE_POI_LAYER)) return;

    const slot = styleSlot(styleId);
    const layerDef = {
      id: DENSE_POI_LAYER,
      type: 'symbol' as const,
      source: DENSE_POI_SOURCE,
      layout: {
        'text-field': ['coalesce', ['get', 'name'], ''],
        'text-size': ['interpolate', ['linear'], ['zoom'], 17, 12, 18.5, 13, 20, 14],
        'text-font': ['Open Sans Semibold', 'Arial Unicode MS Regular'],
        'text-offset': [0, 1.05],
        'text-anchor': 'top',
        'text-max-width': 9,
        // Collision among our own labels — we already hard-dedupe identical names.
        'text-allow-overlap': false,
        'text-ignore-placement': false,
        'text-optional': true,
        'icon-image': ['coalesce', ['get', 'maki'], 'marker'],
        'icon-size': 0.85,
        'icon-anchor': 'bottom',
        'icon-allow-overlap': false,
        'icon-ignore-placement': false,
        'icon-optional': true,
      },
      paint: {
        'text-color': '#1f2933',
        'text-halo-color': '#ffffff',
        'text-halo-width': 1.5,
        'text-halo-blur': 0.3,
        'icon-opacity': 0.95,
      },
    };

    const withSlot = slot ? { ...layerDef, slot } : layerDef;
    map.addLayer(withSlot as Parameters<MapboxMap['addLayer']>[0]);
  } catch {
    /* style mid-swap */
  }
}

type DensePoiCandidate = {
  name: string;
  maki: string;
  lng: number;
  lat: number;
  priority: number;
};

/**
 * Repopulate dense POI labels (zoom ≥ 17 only). Dedupes same-name piles (bus stops, etc.).
 */
export function syncDensePoiLabels(map: MapboxMap, styleId: string) {
  if (!isMapStyleReady(map)) return;
  if (styleId !== 'standard') {
    const source = safeGetSource(map, DENSE_POI_SOURCE) as GeoJSONSource | undefined;
    source?.setData({ type: 'FeatureCollection', features: [] });
    return;
  }

  ensureDensePoiLayers(map, styleId);
  const source = safeGetSource(map, DENSE_POI_SOURCE) as GeoJSONSource | undefined;
  if (!source) return;

  const zoom = map.getZoom();
  if (zoom < DENSE_POI_MIN_ZOOM) {
    source.setData({ type: 'FeatureCollection', features: [] });
    return;
  }

  const canvas = map.getCanvas();
  const box: [PointLike, PointLike] = [
    [0, 0],
    [canvas.width, canvas.height],
  ];

  const raw: DensePoiCandidate[] = [];

  const absorb = (features: HoverableFeature[]) => {
    for (const feature of features) {
      const name = extractMapFeatureName(feature.properties);
      if (!name) continue;
      let lng: number | null = null;
      let lat: number | null = null;
      const coords = coordinatesFromFeature(feature);
      if (coords) {
        lng = coords.longitude;
        lat = coords.latitude;
      } else if (feature.geometry?.type === 'Point') {
        lng = feature.geometry.coordinates[0];
        lat = feature.geometry.coordinates[1];
      }
      if (lng == null || lat == null) continue;

      const makiRaw =
        typeof feature.properties?.maki === 'string'
          ? feature.properties.maki
          : typeof feature.properties?.class === 'string'
            ? feature.properties.class
            : 'marker';
      const maki = makiRaw.replace(/_/g, '-').toLowerCase();
      raw.push({
        name,
        maki,
        lng,
        lat,
        priority: densePoiPriority(maki, name),
      });
    }
  };

  // Prefer Standard featureset (actual visible shops) then streets hit tiles.
  absorb(
    safeQueryRenderedFeatures(map, box, {
      target: { featuresetId: 'poi', importId: 'basemap' },
    }) as HoverableFeature[],
  );
  absorb(
    safeQueryRenderedFeatures(map, box, {
      target: { featuresetId: 'poi' },
    }) as HoverableFeature[],
  );

  const hitPoiId = `${HIT_LAYER_PREFIX}poi`;
  if (safeGetLayer(map, hitPoiId)) {
    absorb(safeQueryRenderedFeatures(map, box, { layers: [hitPoiId] }) as HoverableFeature[]);
  }

  if (raw.length < 12 && safeGetSource(map, INTERACTION_SOURCE)) {
    try {
      const fromSource = map.querySourceFeatures(INTERACTION_SOURCE, {
        sourceLayer: 'poi_label',
      }) as HoverableFeature[];
      const bounds = map.getBounds();
      const west = bounds.getWest();
      const east = bounds.getEast();
      const south = bounds.getSouth();
      const north = bounds.getNorth();
      absorb(
        fromSource.filter((feature) => {
          if (feature.geometry?.type !== 'Point') return false;
          const [lng, lat] = feature.geometry.coordinates;
          return lng >= west && lng <= east && lat >= south && lat <= north;
        }),
      );
    } catch {
      /* source not ready */
    }
  }

  raw.sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name));

  const accepted: DensePoiCandidate[] = [];
  const minScreenDistSq = 26 * 26;
  const sameNameDistSq = 48 * 48;

  for (const candidate of raw) {
    let projected: { x: number; y: number };
    try {
      projected = map.project([candidate.lng, candidate.lat]);
    } catch {
      continue;
    }

    let blocked = false;
    for (const other of accepted) {
      let otherProj: { x: number; y: number };
      try {
        otherProj = map.project([other.lng, other.lat]);
      } catch {
        continue;
      }
      const dx = projected.x - otherProj.x;
      const dy = projected.y - otherProj.y;
      const distSq = dx * dx + dy * dy;
      const sameName =
        candidate.name.trim().toLowerCase() === other.name.trim().toLowerCase();
      if (sameName && distSq < sameNameDistSq) {
        blocked = true;
        break;
      }
      if (distSq < minScreenDistSq) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    accepted.push(candidate);
    if (accepted.length >= 40) break;
  }

  source.setData({
    type: 'FeatureCollection',
    features: accepted.map((item) => ({
      type: 'Feature' as const,
      properties: { name: item.name, maki: item.maki },
      geometry: {
        type: 'Point' as const,
        coordinates: [item.lng, item.lat] as [number, number],
      },
    })),
  });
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

export function ensureHoverLayers(
  map: MapboxMap,
  styleId: string,
  theme: 'light' | 'dark' = 'light',
) {
  if (!isMapStyleReady(map)) return;

  try {
    if (!safeGetSource(map, HOVER_SOURCE)) {
      map.addSource(HOVER_SOURCE, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }

    const slot = styleSlot(styleId);
    const paint = hoverColorsForAppTheme(theme);

    // Flat fills for parks / non-extruded polygons (not buildings).
    addGeoJsonLayer(
      map,
      {
        id: HOVER_FILL_LAYER,
        type: 'fill',
        source: HOVER_SOURCE,
        filter: [
          'all',
          [
            'any',
            ['==', ['geometry-type'], 'Polygon'],
            ['==', ['geometry-type'], 'MultiPolygon'],
          ],
          ['!=', ['get', '__hgExtrude'], true],
        ],
        paint: {
          'fill-color': paint.fill,
          'fill-opacity': 0.28,
        },
      },
      slot,
    );

    // Full 3D building tint — works on Standard + Satellite without basemap config.
    // Satellite imagery needs stronger opacity or the tint reads as "no hover".
    const extrudeOpacity = styleId === 'satellite' ? 0.72 : 0.55;
    addGeoJsonLayer(
      map,
      {
        id: HOVER_EXTRUSION_LAYER,
        type: 'fill-extrusion',
        source: HOVER_SOURCE,
        filter: [
          'all',
          [
            'any',
            ['==', ['geometry-type'], 'Polygon'],
            ['==', ['geometry-type'], 'MultiPolygon'],
          ],
          ['==', ['get', '__hgExtrude'], true],
        ],
        paint: {
          'fill-extrusion-color': paint.highlight,
          'fill-extrusion-opacity': extrudeOpacity,
          'fill-extrusion-height': ['coalesce', ['get', 'height'], ['get', 'render_height'], 16],
          'fill-extrusion-base': [
            'coalesce',
            ['get', 'min_height'],
            ['get', 'render_min_height'],
            0,
          ],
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
          'line-color': paint.line,
          'line-width': ['match', ['geometry-type'], 'LineString', 5, 'MultiLineString', 5, 2.5],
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
          'circle-radius': 8,
          'circle-color': paint.circle,
          'circle-opacity': 0.4,
          'circle-stroke-width': 1.5,
          'circle-stroke-color': paint.circleStroke,
        },
      },
      slot,
    );

    applyHoverTheme(map, theme);
    (map as MapboxMap & { __hgHoverTheme?: 'light' | 'dark' }).__hgHoverTheme = theme;
  } catch {
    /* style mid-swap */
  }
}

/**
 * Theme-colored hover paints only. Do NOT call setConfigProperty('basemap', …) —
 * that asynchronously rebuilds Standard and resets colors to construction defaults
 * (the "lime then forest" bug).
 */
export function applyHoverTheme(map: MapboxMap, theme: 'light' | 'dark') {
  if (!isMapStyleReady(map)) return;
  const paint = hoverColorsForAppTheme(theme);
  try {
    if (safeGetLayer(map, HOVER_FILL_LAYER)) {
      map.setPaintProperty(HOVER_FILL_LAYER, 'fill-color', paint.fill);
    }
    if (safeGetLayer(map, HOVER_EXTRUSION_LAYER)) {
      map.setPaintProperty(HOVER_EXTRUSION_LAYER, 'fill-extrusion-color', paint.highlight);
    }
    if (safeGetLayer(map, HOVER_LINE_LAYER)) {
      map.setPaintProperty(HOVER_LINE_LAYER, 'line-color', paint.line);
    }
    if (safeGetLayer(map, HOVER_CIRCLE_LAYER)) {
      map.setPaintProperty(HOVER_CIRCLE_LAYER, 'circle-color', paint.circle);
      map.setPaintProperty(HOVER_CIRCLE_LAYER, 'circle-stroke-color', paint.circleStroke);
    }
    // Satellite hit layer is invisible fill — no paint updates needed.
  } catch {
    /* style mid-swap */
  }
  // Stamp last — any concurrent ensure must read the chrome theme, not default light/forest.
  (map as MapboxMap & { __hgHoverTheme?: 'light' | 'dark' }).__hgHoverTheme = theme;
}

/**
 * Color-only stamp for Standard 3D building hover/select.
 * Light → forest `#174C3C`; dark → lime `#A8D96C`.
 * No gen/idle — safe to call from mousemove after satellite→standard (gray reset).
 */
export function stampBasemapBuildingHighlightColors(
  map: MapboxMap,
  theme: 'light' | 'dark',
) {
  if (!isMapStyleReady(map)) return;
  const building = buildingHoverColorForTheme(theme);
  const stamped = map as MapboxMap & {
    __hgHoverTheme?: 'light' | 'dark';
    __hgBuildingHighlightTheme?: 'light' | 'dark';
  };
  stamped.__hgHoverTheme = theme;
  try {
    map.setConfigProperty('basemap', 'colorBuildingHighlight', building);
    map.setConfigProperty('basemap', 'colorBuildingSelect', building);
    stamped.__hgBuildingHighlightTheme = theme;
  } catch {
    /* style mid-swap / non-Standard basemap */
  }
}

/**
 * Theme-colored 3D building highlight/select on Standard.
 * Color-only config — avoids the POI/label toggles that forced full rebuilds.
 *
 * After satellite → standard, Mapbox may briefly rebuild the basemap and snap
 * highlight back to the default gray — optionally restamp on the next idle(s).
 * Idle always re-reads `__hgHoverTheme` so a stale light restamp cannot wipe dark lime.
 */
export function applyBasemapBuildingHighlightColors(
  map: MapboxMap,
  theme: 'light' | 'dark',
  opts?: { restampOnIdle?: boolean },
) {
  if (!isMapStyleReady(map)) return;
  const stamped = map as MapboxMap & {
    __hgHoverTheme?: 'light' | 'dark';
    __hgBuildingHighlightTheme?: 'light' | 'dark';
    __hgBuildingHighlightGen?: number;
  };
  // Stamp first so any in-flight idle callback picks up the latest chrome theme.
  stamped.__hgHoverTheme = theme;
  const gen = (stamped.__hgBuildingHighlightGen ?? 0) + 1;
  stamped.__hgBuildingHighlightGen = gen;

  const apply = () => {
    if (!isMapStyleReady(map)) return;
    // Drop stale idle from a previous theme/style pass.
    if (stamped.__hgBuildingHighlightGen !== gen) return;
    const liveTheme = stamped.__hgHoverTheme ?? theme;
    stampBasemapBuildingHighlightColors(map, liveTheme);
    // Re-assert active hover so Standard picks up the new tint immediately.
    const hovered = (map as MapWithBuildingHover).__hgHoveredBuilding;
    if (hovered) {
      safeSetBuildingHighlight(map as MapWithBuildingHover, hovered, false);
      safeSetBuildingHighlight(map as MapWithBuildingHover, hovered, true);
    }
  };
  apply();
  if (opts?.restampOnIdle) {
    // Two idles: first after style.load, second after setConfigProperty rebuild.
    map.once('idle', () => {
      apply();
      map.once('idle', apply);
    });
  }
}

export function clearHoverFeature(map: MapboxMap) {
  const source = safeGetSource(map, HOVER_SOURCE) as GeoJSONSource | undefined;
  source?.setData({ type: 'FeatureCollection', features: [] });
  clearStandardBuildingHover(map);
}

function buildingHeightMeters(properties: Record<string, unknown> | null | undefined): number {
  const raw =
    properties?.height ?? properties?.render_height ?? properties?.['render_height'];
  const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : NaN;
  return Number.isFinite(n) && n > 0 ? n : 16;
}

function applyHoverPaintProps(
  map: MapboxMap,
  styleId: string,
  theme: 'light' | 'dark',
  opts: { satelliteBuilding?: boolean },
) {
  const paint = hoverColorsForAppTheme(theme);
  try {
    if (safeGetLayer(map, HOVER_FILL_LAYER)) {
      map.setPaintProperty(HOVER_FILL_LAYER, 'fill-color', paint.fill);
      map.setPaintProperty(
        HOVER_FILL_LAYER,
        'fill-opacity',
        opts.satelliteBuilding ? 0.45 : 0.28,
      );
    }
    if (safeGetLayer(map, HOVER_LINE_LAYER)) {
      map.setPaintProperty(HOVER_LINE_LAYER, 'line-color', paint.line);
      map.setPaintProperty(
        HOVER_LINE_LAYER,
        'line-width',
        opts.satelliteBuilding
          ? 3.5
          : ['match', ['geometry-type'], 'LineString', 5, 'MultiLineString', 5, 2.5],
      );
    }
    if (safeGetLayer(map, HOVER_EXTRUSION_LAYER)) {
      map.setPaintProperty(HOVER_EXTRUSION_LAYER, 'fill-extrusion-color', paint.highlight);
      map.setPaintProperty(
        HOVER_EXTRUSION_LAYER,
        'fill-extrusion-opacity',
        styleId === 'satellite' ? 0.72 : 0.55,
      );
    }
    if (safeGetLayer(map, HOVER_CIRCLE_LAYER)) {
      map.setPaintProperty(HOVER_CIRCLE_LAYER, 'circle-color', paint.circle);
      map.setPaintProperty(HOVER_CIRCLE_LAYER, 'circle-stroke-color', paint.circleStroke);
      map.setPaintProperty(
        HOVER_CIRCLE_LAYER,
        'circle-radius',
        styleId === 'satellite' ? 9 : 8,
      );
    }
  } catch {
    /* style mid-swap */
  }
}

/** Paint one or more hover features (building extrusion + POI circle can stack). */
function paintHoverFeatures(
  map: MapboxMap,
  features: HoverableFeature[],
  styleId: string,
  theme: 'light' | 'dark',
) {
  const source = safeGetSource(map, HOVER_SOURCE) as GeoJSONSource | undefined;
  if (!source) return;

  const collection: SimpleFeature[] = [];
  let hasSatelliteBuilding = false;

  for (const feature of features) {
    if (!feature.geometry) continue;
    const building = isBuildingHoverFeature(feature);
    const baseProps = { ...(feature.properties ?? {}) };
    if (building) {
      if (styleId === 'satellite') {
        // Flat fill+outline only — no 3D extrusion over imagery.
        hasSatelliteBuilding = true;
      } else {
        baseProps.__hgExtrude = true;
        baseProps.height = buildingHeightMeters(feature.properties);
      }
    }
    collection.push({
      type: 'Feature',
      properties: baseProps,
      geometry: feature.geometry,
    });
  }

  applyHoverPaintProps(map, styleId, theme, { satelliteBuilding: hasSatelliteBuilding });
  source.setData({ type: 'FeatureCollection', features: collection });
}

function paintHoverGeoJson(
  map: MapboxMap,
  feature: HoverableFeature,
  styleId: string,
  theme: 'light' | 'dark',
) {
  paintHoverFeatures(map, [feature], styleId, theme);
}

export function setHoverFeature(map: MapboxMap, feature: HoverableFeature, styleId = 'standard') {
  const theme =
    (map as MapboxMap & { __hgHoverTheme?: 'light' | 'dark' }).__hgHoverTheme ?? 'light';
  ensureHoverLayers(map, styleId, theme);
  applyHoverTheme(map, theme);

  const building = isBuildingHoverFeature(feature);
  if (building && styleNeedsHitOverlay(styleId)) {
    setStandardBuildingHighlight(map, feature as FeaturesetFeature, styleId);
  } else if (!building) {
    clearStandardBuildingHover(map);
  }

  const source = safeGetSource(map, HOVER_SOURCE) as GeoJSONSource | undefined;
  if (!source) return;

  // No footprint → featureset tint only (basemap colorBuildingHighlight).
  if (building && styleNeedsHitOverlay(styleId) && !feature.geometry) {
    source.setData({ type: 'FeatureCollection', features: [] });
    return;
  }

  // Our extrusion uses chrome theme paint (light forest / dark lime) so Standard
  // hover cannot get stuck on a stale basemap highlight color.
  paintHoverGeoJson(map, feature, styleId, theme);
}

/**
 * Hover at a map point.
 *
 * Priority by pointer target (not a blanket POI>building rule):
 * - Named POI under the cursor → POI circle (+ keep building tint if still over building)
 * - Else building under the cursor → building highlight/extrusion
 * - Else park/water area fill
 *
 * Classic styles (incl. satellite) stack building + POI in one GeoJSON collection
 * so selecting a shop does not erase the mall highlight.
 */
export function syncHoverAtPoint(
  map: MapboxMap,
  point: PointLike,
  styleId: string,
): string | null {
  if (!isMapStyleReady(map)) return null;
  const theme =
    (map as MapboxMap & { __hgHoverTheme?: 'light' | 'dark' }).__hgHoverTheme ?? 'light';
  // Hit overlays are installed on style.load — do not re-add here (race: "already exists").
  ensureHoverLayers(map, styleId, theme);
  applyHoverTheme(map, theme);

  // Satellite: ensure 3D building layer exists (style.load races / theme switch).
  if (styleId === 'satellite') {
    ensureSatelliteBuildingHoverLayer(map, styleId, theme);
  }

  const poi = pickPoiHoverFeature(map, point, styleId);
  const building = pickBuildingHoverFeature(map, point, styleId);
  const area = !poi && !building ? pickHoverFeature(map, point, styleId) : null;

  // Standard: featureset feature-state. Satellite: GeoJSON flat fill only (no always-on 3D).
  if (building && styleNeedsHitOverlay(styleId)) {
    setStandardBuildingHighlight(map, building as FeaturesetFeature, styleId);
  } else {
    clearStandardBuildingHover(map);
  }

  const source = safeGetSource(map, HOVER_SOURCE) as GeoJSONSource | undefined;
  if (!source) {
    return poi ? featureIdentity(poi) : building ? featureIdentity(building) : null;
  }

  const stacked: HoverableFeature[] = [];

  // Paint footprint when we have geometry — including Standard 3D (theme-colored extrusion).
  if (building?.geometry) {
    stacked.push(building);
  }

  if (poi?.geometry) {
    stacked.push(poi);
  }

  if (stacked.length > 0) {
    paintHoverFeatures(map, stacked, styleId, theme);
    return `poi:${poi ? featureIdentity(poi) : 'none'}+bldg:${building ? featureIdentity(building) : 'none'}`;
  }

  if (building && styleNeedsHitOverlay(styleId)) {
    // Featureset hit without geometry — basemap highlight only.
    source.setData({ type: 'FeatureCollection', features: [] });
    return featureIdentity(building);
  }

  if (area?.geometry) {
    paintHoverFeatures(map, [area], styleId, theme);
    return featureIdentity(area);
  }

  source.setData({ type: 'FeatureCollection', features: [] });
  return null;
}

function pickPoiHoverFeature(
  map: MapboxMap,
  point: PointLike,
  styleId?: string,
): HoverableFeature | null {
  // Tighter at high zoom so adjacent mall shops don't steal each other.
  const zoom = map.getZoom();
  const basePad = zoom >= 18 ? 16 : zoom >= 17 ? 20 : zoom >= 15.5 ? 26 : zoom >= 14 ? 32 : 38;
  const poiPad = pitchAwarePad(map, basePad);
  const box = pointHitBox(point, poiPad);
  const maxDistSq = poiMaxHitDistSq(map, styleId);

  if (!styleId || styleNeedsHitOverlay(styleId)) {
    let basemapPois = safeQueryRenderedFeatures(map, box, {
      target: { featuresetId: 'poi', importId: 'basemap' },
    }) as HoverableFeature[];
    if (basemapPois.length === 0) {
      basemapPois = safeQueryRenderedFeatures(map, box, {
        target: { featuresetId: 'poi' },
      }) as HoverableFeature[];
    }
    const fromBasemap = closestNamedFeature(basemapPois, point, map, maxDistSq);
    if (fromBasemap) return fromBasemap;
  }

  const overlayLayers = [`${HIT_LAYER_PREFIX}poi`, POI_LABEL_LAYER, DENSE_POI_LAYER].filter(
    (id) => Boolean(safeGetLayer(map, id)),
  );
  if (overlayLayers.length > 0) {
    const overlayPois = safeQueryRenderedFeatures(map, box, {
      layers: overlayLayers,
    }) as HoverableFeature[];
    const fromOverlay = closestNamedFeature(overlayPois, point, map, maxDistSq);
    if (fromOverlay) return fromOverlay;
  }

  // Classic styles (incl. satellite-streets): scan rendered POI/place labels.
  if (styleId && !styleNeedsHitOverlay(styleId)) {
    const rendered = safeQueryRenderedFeatures(map, box) as HoverableFeature[];
    const pois = rendered.filter((feature) => {
      const layerId = feature.layer?.id ?? '';
      if (isOwnMapLayer(layerId)) return false;
      const kind = `${feature.sourceLayer ?? ''} ${layerId}`.toLowerCase();
      return kind.includes('poi') || kind.includes('transit');
    });
    return closestNamedFeature(pois, point, map, maxDistSq);
  }

  return null;
}

function classicBuildingLayerIds(map: MapboxMap): string[] {
  try {
    const style = map.getStyle();
    if (!style?.layers) return [];
    return style.layers
      .filter((layer) => {
        if (layer.type !== 'fill' && layer.type !== 'fill-extrusion') return false;
        if (isOwnMapLayer(layer.id)) return false;
        return layer.id.toLowerCase().includes('building');
      })
      .map((layer) => layer.id);
  } catch {
    return [];
  }
}

function pickBuildingHoverFeature(
  map: MapboxMap,
  point: PointLike,
  styleId?: string,
): HoverableFeature | null {
  if (!styleId || styleNeedsHitOverlay(styleId)) {
    let buildings = safeQueryRenderedFeatures(map, point, {
      target: { featuresetId: 'buildings', importId: 'basemap' },
    }) as HoverableFeature[];
    if (buildings.length === 0) {
      buildings = safeQueryRenderedFeatures(map, point, {
        target: { featuresetId: 'buildings' },
      }) as HoverableFeature[];
    }
    if (buildings.length === 0) {
      buildings = safeQueryRenderedFeatures(map, pointHitBox(point, 8), {
        target: { featuresetId: 'buildings', importId: 'basemap' },
      }) as HoverableFeature[];
    }
    if (buildings[0]) return buildings[0];
  }

  // Satellite: query the dedicated 3D building layer (feature-state hover target).
  if (styleId === 'satellite' && safeGetLayer(map, SAT_BUILDING_LAYER)) {
    let hits = safeQueryRenderedFeatures(map, point, {
      layers: [SAT_BUILDING_LAYER],
    }) as HoverableFeature[];
    if (hits.length === 0) {
      hits = safeQueryRenderedFeatures(map, pointHitBox(point, pitchAwarePad(map, 14)), {
        layers: [SAT_BUILDING_LAYER],
      }) as HoverableFeature[];
    }
    if (hits[0]) return hits[0];
  }

  // Classic style building layers (outdoors/light/dark/satellite-streets).
  if (styleId && !styleNeedsHitOverlay(styleId)) {
    const layerIds = classicBuildingLayerIds(map);
    if (layerIds.length > 0) {
      let hits = safeQueryRenderedFeatures(map, point, { layers: layerIds }) as HoverableFeature[];
      if (hits.length === 0) {
        hits = safeQueryRenderedFeatures(map, pointHitBox(point, pitchAwarePad(map, 10)), {
          layers: layerIds,
        }) as HoverableFeature[];
      }
      const hit = hits.find((f) => Boolean(f.geometry)) ?? hits[0];
      if (hit?.geometry) return hit;
    }

    const all = safeQueryRenderedFeatures(map, point) as HoverableFeature[];
    const building = all.find((f) => isBuildingHoverFeature(f) && Boolean(f.geometry));
    if (building) return building;
    const padded = safeQueryRenderedFeatures(
      map,
      pointHitBox(point, pitchAwarePad(map, 10)),
    ) as HoverableFeature[];
    return padded.find((f) => isBuildingHoverFeature(f) && Boolean(f.geometry)) ?? null;
  }

  return null;
}

type FeaturesetFeature = {
  id?: string | number;
  namespace?: string;
  source?: string;
  sourceLayer?: string;
};

type MapWithBuildingHover = MapboxMap & {
  __hgBuildingHoverBound?: boolean;
  __hgBuildingHoverStyleId?: string;
  __hgHoveredBuilding?: FeaturesetFeature | null;
  __hgBuildingInteractionIds?: string[];
  addInteraction?: (
    id: string,
    spec: {
      type: string;
      target?: { featuresetId: string; importId?: string };
      handler: (event: { feature?: FeaturesetFeature }) => boolean | void;
    },
  ) => void;
  removeInteraction?: (id: string) => void;
};

function isBuildingHoverFeature(feature: HoverableFeature): boolean {
  const kind = sourceKind(feature);
  const layerId = feature.layer?.id ?? '';
  const group = feature.properties?.group;
  const groupText = typeof group === 'string' ? group.toLowerCase() : '';
  const type = feature.properties?.type;
  const typeText = typeof type === 'string' ? type.toLowerCase() : '';
  const hasHeight =
    feature.properties?.height != null ||
    feature.properties?.render_height != null ||
    feature.properties?.['render_height'] != null;
  return (
    kind.includes('building') ||
    layerId.includes('building') ||
    groupText.includes('building') ||
    typeText === 'building' ||
    // Extruded footprints from streets-v8 / featureset often only expose height.
    (hasHeight &&
      (feature.geometry?.type === 'Polygon' || feature.geometry?.type === 'MultiPolygon'))
  );
}

function buildingFeatureKey(feature: FeaturesetFeature | null | undefined): string | null {
  if (!feature) return null;
  if (feature.id != null) return String(feature.id);
  return null;
}

function safeSetBuildingHighlight(
  map: MapWithBuildingHover,
  feature: FeaturesetFeature | null | undefined,
  highlight: boolean,
) {
  if (!feature) return;
  try {
    map.setFeatureState(feature as Parameters<MapboxMap['setFeatureState']>[0], {
      highlight,
    });
  } catch {
    /* feature may be gone after style swap */
  }
}

/** Clear previous featureset building tint. */
export function clearStandardBuildingHover(map: MapboxMap) {
  const m = map as MapWithBuildingHover;
  if (m.__hgHoveredBuilding) {
    safeSetBuildingHighlight(m, m.__hgHoveredBuilding, false);
  }
  m.__hgHoveredBuilding = null;
}

/** Apply featureset `highlight` so Standard 3D buildings tint with theme colors. */
function setStandardBuildingHighlight(
  map: MapboxMap,
  feature: FeaturesetFeature,
  styleId: string,
) {
  // Standard featureset only.
  if (!styleNeedsHitOverlay(styleId)) return;
  const m = map as MapWithBuildingHover & {
    __hgHoverTheme?: 'light' | 'dark';
  };
  const liveTheme = m.__hgHoverTheme ?? 'light';
  // Color-only: Mapbox resets highlight to gray after satellite→standard even when
  // our theme stamp still "matches" — restamp brand green/lime on each hover.
  stampBasemapBuildingHighlightColors(map, liveTheme);
  const nextKey = buildingFeatureKey(feature);
  const prevKey = buildingFeatureKey(m.__hgHoveredBuilding);
  if (nextKey && nextKey === prevKey) {
    safeSetBuildingHighlight(m, feature, true);
    return;
  }
  if (m.__hgHoveredBuilding) {
    safeSetBuildingHighlight(m, m.__hgHoveredBuilding, false);
  }
  m.__hgHoveredBuilding = feature;
  safeSetBuildingHighlight(m, feature, true);
}

/**
 * Keep basemap building highlight colors + hover layers aligned with app chrome.
 * Actual hover tint is applied from mousemove via setFeatureState (POI can clear it).
 */
export function bindStandardBuildingHover(
  map: MapboxMap,
  styleId: string,
  theme: 'light' | 'dark' = 'light',
) {
  if (!isMapStyleReady(map)) return;
  ensureHoverLayers(map, styleId, theme);
  applyHoverTheme(map, theme);
  ensureSatelliteBuildingHoverLayer(map, styleId, theme);
  if (styleNeedsHitOverlay(styleId)) {
    // Restamp on idle so a post-satellite Standard rebuild cannot leave gray hover.
    applyBasemapBuildingHighlightColors(map, theme, { restampOnIdle: true });
  }
  const m = map as MapWithBuildingHover;
  m.__hgBuildingHoverBound = true;
  m.__hgBuildingHoverStyleId = styleId;
}

export function unbindStandardBuildingHover(map: MapboxMap) {
  const m = map as MapWithBuildingHover;
  clearStandardBuildingHover(map);
  const ids = m.__hgBuildingInteractionIds ?? [];
  if (typeof m.removeInteraction === 'function') {
    for (const id of ids) {
      try {
        m.removeInteraction(id);
      } catch {
        /* already gone */
      }
    }
  }
  m.__hgBuildingInteractionIds = [];
  m.__hgBuildingHoverBound = false;
  m.__hgBuildingHoverStyleId = undefined;
}

/**
 * Belt-and-suspenders: sync featureset highlight from the current pointer.
 */
export function syncStandardBuildingHoverAtPoint(
  map: MapboxMap,
  point: PointLike,
  styleId: string,
) {
  if (!styleNeedsHitOverlay(styleId)) {
    clearStandardBuildingHover(map);
    return;
  }
  if (!isMapStyleReady(map)) return;

  let hits = safeQueryRenderedFeatures(map, point, {
    target: { featuresetId: 'buildings', importId: 'basemap' },
  });
  if (hits.length === 0) {
    hits = safeQueryRenderedFeatures(map, point, {
      target: { featuresetId: 'buildings' },
    });
  }
  if (hits.length === 0) {
    hits = safeQueryRenderedFeatures(map, pointHitBox(point, 10), {
      target: { featuresetId: 'buildings', importId: 'basemap' },
    });
  }

  const next = (hits[0] as HoverableFeature | undefined) ?? null;
  if (next) {
    setStandardBuildingHighlight(map, next as FeaturesetFeature, styleId);
  } else {
    clearStandardBuildingHover(map);
  }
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
  if (
    type === 'Point' ||
    type === 'MultiPoint' ||
    type === 'LineString' ||
    type === 'MultiLineString'
  ) {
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
  SAT_BUILDING_LAYER,
  `${HIT_LAYER_PREFIX}building`,
  `${HIT_LAYER_PREFIX}building-fill`,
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

function featurePointDistanceSq(
  feature: HoverableFeature,
  point: PointLike,
  map: MapboxMap,
): number {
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
  /** Raw Mapbox / OSM properties for category icon mapping. */
  properties?: Record<string, unknown> | null;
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

/** Screen-space POI gate — looser on satellite / high pitch (labels sit offset). */
function poiMaxHitDistSq(map: MapboxMap, styleId?: string): number {
  let px = 52;
  if (styleId === 'satellite') px = 76;
  try {
    const pitch = map.getPitch();
    if (pitch > 45) px += 28;
    else if (pitch > 25) px += 16;
  } catch {
    /* map mid-destroy */
  }
  return px * px;
}

function closestNamedFeature(
  features: HoverableFeature[],
  point: PointLike,
  map: MapboxMap,
  maxDistSq = 52 * 52,
): HoverableFeature | null {
  let best: HoverableFeature | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  let namedFallback: HoverableFeature | null = null;
  for (const feature of features) {
    if (!extractMapFeatureName(feature.properties)) continue;
    const dist = featurePointDistanceSq(feature, point, map);
    // Featureset POIs sometimes omit projectable Point geometry — keep as last resort.
    if (!Number.isFinite(dist)) {
      if (!namedFallback) namedFallback = feature;
      continue;
    }
    if (dist > maxDistSq) continue;
    if (dist < bestDist) {
      bestDist = dist;
      best = feature;
    }
  }
  // Prefer a real near hit; only fall back to unprojectable featureset hits in-box.
  return best ?? namedFallback;
}

function clickFeatureFromHoverable(feature: HoverableFeature | null): ClickMapFeature | null {
  const name = extractMapFeatureName(feature?.properties);
  if (!name || !feature) return null;
  return {
    name,
    coordinates: coordinatesFromFeature(feature),
    properties: feature.properties ?? null,
  };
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
  const maxDistSq = poiMaxHitDistSq(map, styleId);

  if (!styleId || styleNeedsHitOverlay(styleId)) {
    let basemapPois = safeQueryRenderedFeatures(map, box, {
      target: { featuresetId: 'poi', importId: 'basemap' },
    }) as HoverableFeature[];
    if (basemapPois.length === 0) {
      basemapPois = safeQueryRenderedFeatures(map, box, {
        target: { featuresetId: 'poi' },
      }) as HoverableFeature[];
    }
    const fromBasemap = clickFeatureFromHoverable(
      closestNamedFeature(basemapPois, point, map, maxDistSq),
    );
    if (fromBasemap) return fromBasemap;
  }

  const overlayLayers = [`${HIT_LAYER_PREFIX}poi`, POI_LABEL_LAYER, DENSE_POI_LAYER].filter(
    (id) => Boolean(safeGetLayer(map, id)),
  );
  if (overlayLayers.length > 0) {
    const overlayPois = safeQueryRenderedFeatures(map, box, {
      layers: overlayLayers,
    }) as HoverableFeature[];
    const fromOverlay = clickFeatureFromHoverable(
      closestNamedFeature(overlayPois, point, map, maxDistSq),
    );
    if (fromOverlay) return fromOverlay;
  }

  // Classic styles: scan rendered POI/transit labels (satellite-streets, outdoors, …).
  if (styleId && !styleNeedsHitOverlay(styleId)) {
    const rendered = safeQueryRenderedFeatures(map, box) as HoverableFeature[];
    const pois = rendered.filter((feature) => {
      const layerId = feature.layer?.id ?? '';
      if (isOwnMapLayer(layerId)) return false;
      const kind = `${feature.sourceLayer ?? ''} ${layerId}`.toLowerCase();
      return kind.includes('poi') || kind.includes('transit');
    });
    return clickFeatureFromHoverable(closestNamedFeature(pois, point, map, maxDistSq));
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

  // Same POI picker as hover — closest named shop wins even on a tinted mall roof.
  const poi = pickPoiHoverFeature(map, point, styleId);
  const fromPoi = clickFeatureFromHoverable(poi);
  if (fromPoi) return fromPoi;

  const pad = pitchAwarePad(map, 36);
  const namedPoi = pickNamedPoiFeatureNear(map, point, pad, styleId);
  if (namedPoi) return namedPoi;

  const hover = pickHoverFeature(map, point, styleId);
  const hoverName = extractMapFeatureName(hover?.properties);
  if (hoverName && hover && !isBuildingHoverFeature(hover)) {
    return {
      name: hoverName,
      coordinates: coordinatesFromFeature(hover),
      properties: hover.properties ?? null,
    };
  }

  // Building footprint hit with no name — wider POI search (indoor labels offset).
  if (hover && isBuildingHoverFeature(hover)) {
    return pickNamedPoiFeatureNear(map, point, pad + 20, styleId);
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
export function mapLabelsMatch(
  a: string | null | undefined,
  b: string | null | undefined,
): boolean {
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
  const poiPad = pitchAwarePad(map, 34);
  const box = pointHitBox(point, poiPad);

  // 1) Named POIs first — never let a building swallow a shop/label.
  if (!styleId || styleNeedsHitOverlay(styleId)) {
    let basemapPois = safeQueryRenderedFeatures(map, box, {
      target: { featuresetId: 'poi', importId: 'basemap' },
    }) as HoverableFeature[];
    if (basemapPois.length === 0) {
      basemapPois = safeQueryRenderedFeatures(map, box, {
        target: { featuresetId: 'poi' },
      }) as HoverableFeature[];
    }
    const fromBasemap = closestNamedFeature(basemapPois, point, map);
    if (fromBasemap) return fromBasemap;
  }

  const overlayLayers = [`${HIT_LAYER_PREFIX}poi`, POI_LABEL_LAYER, DENSE_POI_LAYER].filter(
    (id) => Boolean(safeGetLayer(map, id)),
  );
  if (overlayLayers.length > 0) {
    const overlayPois = safeQueryRenderedFeatures(map, box, {
      layers: overlayLayers,
    }) as HoverableFeature[];
    const fromOverlay = closestNamedFeature(overlayPois, point, map);
    if (fromOverlay) return fromOverlay;
  }

  // 2) Buildings — satellite dedicated 3D layer first.
  if (styleId === 'satellite' && safeGetLayer(map, SAT_BUILDING_LAYER)) {
    let hitBuildings = safeQueryRenderedFeatures(map, point, {
      layers: [SAT_BUILDING_LAYER],
    }) as HoverableFeature[];
    if (hitBuildings.length === 0) {
      hitBuildings = safeQueryRenderedFeatures(map, pointHitBox(point, pitchAwarePad(map, 12)), {
        layers: [SAT_BUILDING_LAYER],
      }) as HoverableFeature[];
    }
    if (hitBuildings[0]) return hitBuildings[0];
  }

  if (!styleId || styleNeedsHitOverlay(styleId)) {
    let buildings = safeQueryRenderedFeatures(map, point, {
      target: { featuresetId: 'buildings', importId: 'basemap' },
    }) as HoverableFeature[];
    if (buildings.length === 0) {
      buildings = safeQueryRenderedFeatures(map, point, {
        target: { featuresetId: 'buildings' },
      }) as HoverableFeature[];
    }
    if (buildings.length === 0) {
      buildings = safeQueryRenderedFeatures(map, pointHitBox(point, 8), {
        target: { featuresetId: 'buildings', importId: 'basemap' },
      }) as HoverableFeature[];
    }
    // Featureset hits often lack polygon geometry — still return for setFeatureState tint.
    if (buildings[0]) return buildings[0];
  }

  // 3) Parks / water / remaining hit overlays / classic style scan.
  const queryGeometry =
    preferHitOnly && hitLayers.length > 0 ? pointHitBox(point, pitchAwarePad(map, 10)) : point;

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
    throw new LocateUserError('unknown', error instanceof Error ? error.message : 'Locate failed');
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
    accuracyMeters: Number.isFinite(position.coords.accuracy) ? position.coords.accuracy : null,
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
    (mapCenter.longitude - user.longitude) * 111_320 * Math.cos((user.latitude * Math.PI) / 180);
  const meters = Math.sqrt(dlat * dlat + dlng * dlng);
  return meters < 80;
}
