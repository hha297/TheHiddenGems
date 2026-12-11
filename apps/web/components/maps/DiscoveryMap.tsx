'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type {
  GeoJSONSource,
  Map as MapboxMap,
  MapLayerMouseEvent,
  MapMouseEvent,
} from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import {
  createMapProviderConfig,
  WORLD_CAMERA,
  type CollectionRouteSegment,
} from '@hiddengems/api/mapbox';
import type { Coordinates, MapMarker, MapStyleId, MapViewport } from '@hiddengems/types';
import {
  applyBasemapBuildingHighlightColors,
  applyHoverTheme,
  bindStandardBuildingHover,
  clearHoverFeature,
  configureStandardBasemapPois,
  ensureHoverLayers,
  ensureInteractionHitLayers,
  hoverColorsForAppTheme,
  getCurrentPositionOnce,
  isAlreadyNearLocation,
  isMapStyleReady,
  LocateUserError,
  MAP_MAX_ZOOM,
  mapLabelsMatch,
  pickClickFeature,
  queryGeolocationPermission,
  readLastUserLocation,
  resolveUserLocation,
  routeColorsForAppTheme,
  safeGetSource,
  safeQueryRenderedFeatures,
  styleNeedsHitOverlay,
  syncDensePoiLabels,
  syncHoverAtPoint,
  syncUserLocation,
  unbindStandardBuildingHover,
  writeLastUserLocation,
  writeLocationOptIn,
  zoomForAccuracy,
  type UserLocationState,
} from '@/lib/map-interactions';
import {
  categoryIconImageExpression,
  COMMUNITY_MARKER_HIT_RADIUS_PX,
  ensureCategoryMarkerImages,
  ensureCommunityMarkerImage,
  isCommunityMarkerImageId,
} from '@/lib/map-category-markers';
import { markersToGeoJSON } from '@/lib/map-places-geojson';
import {
  boundsForCoordinates,
  type CameraOwner,
  shouldAllowAutomaticGpsCamera,
} from '@/lib/map-camera';
import { useAppChrome } from '@/components/providers/AppProviders';

const PLACES_SOURCE = 'community-places';
const PLACES_LAYER = 'community-places-circles';
const PLACES_SELECTED_LAYER = 'community-places-selected';
/** Legacy overlay layer — removed once baked verified markers are registered. */
const PLACES_VERIFIED_LAYER = 'community-places-verified';
const TEMP_SOURCE = 'temp-pin';
const TEMP_LAYER = 'temp-pin-layer';
const ROUTE_SOURCE = 'collection-routes';
/** Legacy solid underlay — removed so walking dashes stay visible. */
const ROUTE_ALL_LAYER = 'collection-routes-all';
const ROUTE_CASING_LAYER = 'collection-routes-casing';
const ROUTE_DRIVING_CASING_LAYER = 'collection-routes-driving-casing';
const ROUTE_WALKING_CASING_LAYER = 'collection-routes-walking-casing';
const ROUTE_DRIVING_LAYER = 'collection-routes-driving';
const ROUTE_WALKING_LAYER = 'collection-routes-walking';
/**
 * Walking stroke: short rounded dashes (not chunky bars, not hairlines).
 * Pair with `line-cap: round` so each segment reads as a soft capsule.
 */
const WALKING_DASH: [number, number] = [1.35, 1.55];
const WALKING_WIDTH = 3.25;
const WALKING_OPACITY = 0.9;
const WALKING_CASING_WIDTH = 5;
const WALKING_CASING_OPACITY = 0.28;

export type MapFlyToOptions = {
  zoom?: number;
  duration?: number;
  /** Mapbox camera padding so popovers/controls don’t cover the pin. */
  padding?: {
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
  };
};

export type DiscoveryMapHandle = {
  flyTo: (center: Coordinates, zoomOrOptions?: number | MapFlyToOptions) => void;
  /** Resolves on the next `moveend` (or timeout). Useful after `flyTo`. */
  onceMoveEnd: (timeoutMs?: number) => Promise<boolean>;
  /** True when the places GeoJSON source currently includes this place id. */
  hasMarker: (placeId: string) => boolean;
  fitWorld: () => void;
  /** Fit camera to one or more coordinates (collection filter / multi-pin). */
  fitBounds: (
    points: Coordinates[],
    options?: { padding?: MapFlyToOptions['padding']; maxZoom?: number; duration?: number },
  ) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetNorth: () => void;
  locateUser: () => Promise<void>;
  getCenter: () => Coordinates | null;
  getZoom: () => number | null;
  getUserLocation: () => UserLocationState | null;
  /** True once the Mapbox map exists and its style is loaded. */
  isReady: () => boolean;
  /** Project lng/lat to CSS pixels relative to the map container. */
  projectToScreen: (coordinates: Coordinates) => { x: number; y: number } | null;
  /**
   * Force route GeoJSON + layers to render.
   * Pass segments to stamp immediately (before React re-renders the prop).
   */
  syncRoutes: (segments?: CollectionRouteSegment[]) => void;
};

export type MapProjectionMode = 'globe' | 'mercator';

type DiscoveryMapProps = {
  accessToken: string;
  styleId: MapStyleId;
  /** 3D globe vs flat map — user-toggleable. */
  projection?: MapProjectionMode;
  markers?: MapMarker[];
  selectedMarkerId?: string | null;
  /** Emphasize a marker (e.g. collection list hover) without selecting it. */
  highlightedMarkerId?: string | null;
  temporaryPin?: Coordinates | null;
  /** Ordered collection path segments (driving solid / walking dashed). */
  routeSegments?: CollectionRouteSegment[];
  /** When true, skip clustering so every collection pin stays individual. */
  disableClustering?: boolean;
  className?: string;
  onViewportChange?: (viewport: MapViewport) => void;
  onBackgroundClick?: (payload: {
    coordinates: Coordinates;
    featureName?: string | null;
    properties?: Record<string, unknown> | null;
  }) => void;
  /** Debounced empty-map hover — used to warm reverse-geocode before click. */
  onSpotHover?: (payload: {
    coordinates: Coordinates;
    featureName?: string | null;
    properties?: Record<string, unknown> | null;
  } | null) => void;
  onMarkerClick?: (markerId: string) => void;
  /** Community place marker hover — `null` when the pointer leaves markers. */
  onMarkerHover?: (markerId: string | null) => void;
  /** Fires continuously while the camera moves (pan/zoom/rotate). */
  onCameraMove?: () => void;
};

function emitMapViewport(
  map: MapboxMap,
  onViewportChange?: (viewport: MapViewport) => void,
): void {
  if (!onViewportChange) return;
  const bounds = map.getBounds();
  const center = map.getCenter();
  if (!bounds) return;
  onViewportChange({
    center: { latitude: center.lat, longitude: center.lng },
    zoom: map.getZoom(),
    bearing: map.getBearing(),
    pitch: map.getPitch(),
    bounds: {
      southWest: {
        latitude: bounds.getSouthWest().lat,
        longitude: bounds.getSouthWest().lng,
      },
      northEast: {
        latitude: bounds.getNorthEast().lat,
        longitude: bounds.getNorthEast().lng,
      },
    },
  });
}

function applyPlacesData(
  map: MapboxMap,
  markers: MapMarker[],
  selectedMarkerId: string | null,
  highlightedMarkerId: string | null = null,
  disableClustering = false,
  styleId: MapStyleId = 'standard',
): void {
  ensurePlacesLayers(map, disableClustering, styleId);
  const emphasisId = selectedMarkerId || highlightedMarkerId || '';
  const source = safeGetSource(map, PLACES_SOURCE) as GeoJSONSource | undefined;
  source?.setData(
    markersToGeoJSON(
      markers.map((marker) => ({
        ...marker,
        selected: marker.id === selectedMarkerId || marker.id === highlightedMarkerId,
      })),
    ),
  );
  if (map.getLayer(PLACES_LAYER)) {
    map.setFilter(PLACES_LAYER, [
      'all',
      ['!', ['has', 'point_count']],
      ['!=', ['get', 'id'], emphasisId],
    ]);
    try {
      map.setLayoutProperty(PLACES_LAYER, 'icon-size', [
        'case',
        ['==', ['get', 'id'], highlightedMarkerId ?? ''],
        1.35,
        1.2,
      ]);
    } catch {
      /* style mid-swap */
    }
  }
  if (map.getLayer(PLACES_SELECTED_LAYER)) {
    map.setFilter(PLACES_SELECTED_LAYER, [
      'all',
      ['!', ['has', 'point_count']],
      [
        'any',
        ['==', ['get', 'id'], selectedMarkerId ?? ''],
        ['==', ['get', 'id'], highlightedMarkerId ?? ''],
      ],
    ]);
    try {
      map.setLayoutProperty(PLACES_SELECTED_LAYER, 'icon-size', [
        'case',
        ['==', ['get', 'id'], selectedMarkerId ?? ''],
        1.45,
        ['==', ['get', 'id'], highlightedMarkerId ?? ''],
        1.35,
        1.3,
      ]);
    } catch {
      /* style mid-swap */
    }
  }
}

export const DiscoveryMap = forwardRef<DiscoveryMapHandle, DiscoveryMapProps>(function DiscoveryMap(
  {
    accessToken,
    styleId,
    projection = 'globe',
    markers = [],
    selectedMarkerId = null,
    highlightedMarkerId = null,
    temporaryPin = null,
    routeSegments = [],
    disableClustering = false,
    className,
    onViewportChange,
    onBackgroundClick,
    onSpotHover,
    onMarkerClick,
    onMarkerHover,
    onCameraMove,
  },
  ref,
) {
  const { t } = useTranslation('map');
  const { theme } = useAppChrome();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const dragMovedRef = useRef(false);
  /**
   * Camera ownership — blocks late GPS from yanking after collection/focus framing.
   * See `CameraOwner` in `@/lib/map-camera`.
   */
  const cameraOwnerRef = useRef<CameraOwner>('free');
  const onViewportChangeRef = useRef(onViewportChange);
  const onBackgroundClickRef = useRef(onBackgroundClick);
  const onSpotHoverRef = useRef(onSpotHover);
  const onMarkerClickRef = useRef(onMarkerClick);
  const onMarkerHoverRef = useRef(onMarkerHover);
  const onCameraMoveRef = useRef(onCameraMove);
  const userLocationRef = useRef<UserLocationState | null>(null);
  const pendingLocationRef = useRef<UserLocationState | null>(null);
  const hoverIdRef = useRef<string | null>(null);
  const placeHoverIdRef = useRef<string | null>(null);
  const hoverRafRef = useRef<number | null>(null);
  const spotHoverTimerRef = useRef<number | null>(null);
  const markersRef = useRef(markers);
  const selectedMarkerIdRef = useRef(selectedMarkerId);
  const highlightedMarkerIdRef = useRef(highlightedMarkerId);
  const disableClusteringRef = useRef(disableClustering);
  const temporaryPinRef = useRef(temporaryPin);
  const routeSegmentsRef = useRef(routeSegments);
  const styleIdRef = useRef(styleId);
  const themeRef = useRef(theme);
  const projectionRef = useRef(projection);
  /** Drops stale syncPlaces completions when markers change mid-flight. */
  const placesSyncGenRef = useRef(0);
  const [ready, setReady] = useState(false);
  /** Increments each time a Mapbox Map instance is constructed (incl. Fast Refresh). */
  const [mapEpoch, setMapEpoch] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onViewportChangeRef.current = onViewportChange;
    onBackgroundClickRef.current = onBackgroundClick;
    onSpotHoverRef.current = onSpotHover;
    onMarkerClickRef.current = onMarkerClick;
    onMarkerHoverRef.current = onMarkerHover;
    onCameraMoveRef.current = onCameraMove;
  }, [
    onViewportChange,
    onBackgroundClick,
    onSpotHover,
    onMarkerClick,
    onMarkerHover,
    onCameraMove,
  ]);

  function emitPlaceHover(markerId: string | null) {
    if (placeHoverIdRef.current === markerId) return;
    placeHoverIdRef.current = markerId;
    onMarkerHoverRef.current?.(markerId);
  }

  function clearSpotHoverTimer() {
    if (spotHoverTimerRef.current != null) {
      window.clearTimeout(spotHoverTimerRef.current);
      spotHoverTimerRef.current = null;
    }
  }

  function scheduleSpotHover(payload: {
    coordinates: Coordinates;
    featureName?: string | null;
  }) {
    clearSpotHoverTimer();
    spotHoverTimerRef.current = window.setTimeout(() => {
      spotHoverTimerRef.current = null;
      onSpotHoverRef.current?.(payload);
    }, 280);
  }

  // Keep refs aligned during render so imperative syncRoutes / places.finally
  // never read a stale empty route list after React has already committed segments.
  markersRef.current = markers;
  selectedMarkerIdRef.current = selectedMarkerId;
  highlightedMarkerIdRef.current = highlightedMarkerId;
  disableClusteringRef.current = disableClustering;
  temporaryPinRef.current = temporaryPin;
  routeSegmentsRef.current = routeSegments;
  styleIdRef.current = styleId;
  themeRef.current = theme;
  projectionRef.current = projection;

  useImperativeHandle(ref, () => ({
    flyTo: (center, zoomOrOptions = 12) => {
      const map = mapRef.current;
      if (!map) return;
      // App-driven framing (collection / focus / search) claims ownership so late GPS cannot yank.
      cameraOwnerRef.current = 'app';
      const options: MapFlyToOptions =
        typeof zoomOrOptions === 'number' ? { zoom: zoomOrOptions } : zoomOrOptions;
      map.flyTo({
        center: [center.longitude, center.latitude],
        zoom: options.zoom ?? 12,
        duration: options.duration ?? 1100,
        padding: options.padding,
        essential: true,
      });
    },
    onceMoveEnd: (timeoutMs = 2500) =>
      new Promise((resolve) => {
        const map = mapRef.current;
        if (!map) {
          resolve(false);
          return;
        }
        let settled = false;
        const finish = (ok: boolean) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          map.off('moveend', onEnd);
          resolve(ok);
        };
        const onEnd = () => finish(true);
        const timer = window.setTimeout(() => finish(false), timeoutMs);
        map.once('moveend', onEnd);
      }),
    hasMarker: (placeId) => {
      if (!placeId) return false;
      // markersRef tracks the latest props committed into this map instance.
      return markersRef.current.some((marker) => marker.id === placeId);
    },
    fitWorld: () => {
      cameraOwnerRef.current = 'app';
      mapRef.current?.flyTo({
        center: [WORLD_CAMERA.center.longitude, WORLD_CAMERA.center.latitude],
        zoom: WORLD_CAMERA.zoom,
        essential: true,
      });
    },
    fitBounds: (points, options) => {
      const map = mapRef.current;
      if (!map || points.length === 0) return;
      cameraOwnerRef.current = 'app';
      if (points.length === 1) {
        const only = points[0]!;
        map.flyTo({
          center: [only.longitude, only.latitude],
          zoom: Math.min(options?.maxZoom ?? 14, 15),
          duration: options?.duration ?? 1000,
          padding: options?.padding,
          essential: true,
        });
        return;
      }
      const bounds = boundsForCoordinates(points);
      if (!bounds) return;
      map.fitBounds(bounds, {
        padding: options?.padding ?? { top: 80, bottom: 80, left: 48, right: 48 },
        maxZoom: options?.maxZoom ?? 14,
        duration: options?.duration ?? 1100,
        essential: true,
      });
    },
    zoomIn: () => mapRef.current?.zoomIn(),
    zoomOut: () => mapRef.current?.zoomOut(),
    resetNorth: () => {
      const map = mapRef.current;
      if (!map) return;
      // Prefer Mapbox's dedicated helper — more reliable than bare easeTo.
      if (typeof map.resetNorthPitch === 'function') {
        map.resetNorthPitch({ duration: 600, essential: true });
        return;
      }
      map.easeTo({ bearing: 0, pitch: 0, duration: 600, essential: true });
    },
    isReady: () => {
      const map = mapRef.current;
      return Boolean(map && map.isStyleLoaded());
    },
    locateUser: async () => {
      try {
        const next = await resolveUserLocation();

        userLocationRef.current = next;
        writeLocationOptIn(true);
        writeLastUserLocation(next);

        const map = mapRef.current;
        if (!map || !map.isStyleLoaded()) {
          // Explicit locate still wins once the style is ready.
          cameraOwnerRef.current = 'user';
          pendingLocationRef.current = next;
          return;
        }

        syncUserLocation(map, next, styleIdRef.current);
        cameraOwnerRef.current = 'user';

        const center = map.getCenter();
        const currentZoom = map.getZoom();
        const alreadyNear = isAlreadyNearLocation(
          { latitude: center.lat, longitude: center.lng },
          next.coordinates,
          currentZoom,
        );

        // Explicit locate should always re-center unless already tightly framed.
        map.flyTo({
          center: [next.coordinates.longitude, next.coordinates.latitude],
          zoom: alreadyNear
            ? Math.max(currentZoom, zoomForAccuracy(next.accuracyMeters, currentZoom))
            : zoomForAccuracy(next.accuracyMeters, currentZoom),
          essential: true,
          duration: alreadyNear ? 450 : 1200,
        });
      } catch (err) {
        if (err instanceof LocateUserError) {
          if (err.code === 'denied') writeLocationOptIn(false);
          throw err;
        }
        throw new LocateUserError('unknown', err instanceof Error ? err.message : 'Locate failed');
      }
    },
    getCenter: () => {
      const center = mapRef.current?.getCenter();
      return center ? { latitude: center.lat, longitude: center.lng } : null;
    },
    getZoom: () => mapRef.current?.getZoom() ?? null,
    getUserLocation: () => userLocationRef.current,
    projectToScreen: (coordinates) => {
      const map = mapRef.current;
      if (!map) return null;
      try {
        const point = map.project([coordinates.longitude, coordinates.latitude]);
        if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
        return { x: point.x, y: point.y };
      } catch {
        return null;
      }
    },
    syncRoutes: (segments) => {
      // Always stamp the ref first so a not-ready map still picks up geometry later.
      if (segments !== undefined) {
        routeSegmentsRef.current = segments;
      }
      const map = mapRef.current;
      if (!map) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn('[DiscoveryMap] syncRoutes: map missing', {
            segments: routeSegmentsRef.current.length,
          });
        }
        return;
      }
      if (!isMapStyleReady(map)) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn('[DiscoveryMap] syncRoutes: style not ready', {
            segments: routeSegmentsRef.current.length,
            styleLoaded: map.isStyleLoaded(),
          });
        }
        // Retry once the current style finishes loading.
        map.once('idle', () => {
          if (!mapRef.current || !isMapStyleReady(mapRef.current)) return;
          syncRouteSegments(
            mapRef.current,
            routeSegmentsRef.current,
            styleIdRef.current,
            themeRef.current,
          );
        });
        return;
      }
      syncRouteSegments(
        map,
        routeSegmentsRef.current,
        styleIdRef.current,
        themeRef.current,
      );
    },
  }));

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;
    let resizeMap: (() => void) | null = null;

    async function init() {
      try {
        const mapboxgl = (await import('mapbox-gl')).default;
        if (cancelled || !containerRef.current) return;

        mapboxgl.workerUrl = '/mapbox-gl-csp-worker.js';
        const config = createMapProviderConfig(accessToken);
        mapboxgl.accessToken = config.accessToken;

        cameraOwnerRef.current = 'free';

        // Prefer last known location so reload opens locally instead of the world globe.
        const cachedLocation = readLastUserLocation();
        if (cachedLocation) {
          userLocationRef.current = cachedLocation;
        }
        const initialCenter = cachedLocation?.coordinates ?? WORLD_CAMERA.center;
        const initialZoom = cachedLocation
          ? zoomForAccuracy(cachedLocation.accuracyMeters, 14)
          : WORLD_CAMERA.zoom;

        const buildingPaint = hoverColorsForAppTheme(themeRef.current);
        const map = new mapboxgl.Map({
          container: containerRef.current,
          style: config.styles[styleId].styleUri,
          center: [initialCenter.longitude, initialCenter.latitude],
          zoom: initialZoom,
          // Match mobile — no artificial zoom ceiling below Mapbox's tile max.
          maxZoom: MAP_MAX_ZOOM,
          minZoom: 0,
          attributionControl: true,
          projection: projectionRef.current,
          // Theme building highlight at init (light forest / dark lime). Color-only —
          // do not toggle POI/label configs here (those force full basemap rebuilds).
          config: {
            basemap: {
              show3dLandmarks: false,
              colorBuildingHighlight: buildingPaint.highlight,
              colorBuildingSelect: buildingPaint.select,
            },
          },
        });

        if (process.env.NODE_ENV !== 'production') {
          (window as Window & { __hgDiscoveryMap?: MapboxMap }).__hgDiscoveryMap = map;
        }

        resizeMap = () => {
          try {
            map.resize();
          } catch {
            /* map may be removing */
          }
        };
        resizeMap();
        requestAnimationFrame(resizeMap);

        if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
          resizeObserver = new ResizeObserver(() => resizeMap?.());
          resizeObserver.observe(containerRef.current);
        }
        window.addEventListener('resize', resizeMap);

        const reinstallOverlayLayers = () => {
          // Hit overlays (Standard/Satellite) → hover → markers → user location.
          configureStandardBasemapPois(map, styleIdRef.current);
          ensureInteractionHitLayers(map, styleIdRef.current);
          ensureHoverLayers(map, styleIdRef.current, themeRef.current);
          // Full 3D building tint via Standard buildings featureset.
          unbindStandardBuildingHover(map);
          bindStandardBuildingHover(map, styleIdRef.current, themeRef.current);
          clearHoverFeature(map);
          hoverIdRef.current = null;
          // Synchronous source/layer ensure — do not wait on icon registration.
          applyPlacesData(
            map,
            markersRef.current,
            selectedMarkerIdRef.current,
            highlightedMarkerIdRef.current,
            disableClusteringRef.current,
            styleIdRef.current,
          );
          const gen = ++placesSyncGenRef.current;
          void syncPlaces(
            map,
            markersRef.current,
            selectedMarkerIdRef.current,
            highlightedMarkerIdRef.current,
            disableClusteringRef.current,
            styleIdRef.current,
            () => gen === placesSyncGenRef.current,
          );
          syncTempPin(map, temporaryPinRef.current, themeRef.current);
          syncRouteSegments(map, routeSegmentsRef.current, styleIdRef.current, themeRef.current);
          syncUserLocation(map, userLocationRef.current, styleIdRef.current);
          syncDensePoiLabels(map, styleIdRef.current);
          if (styleIdRef.current === 'outdoors' && config.styles.outdoors.terrainExaggeration) {
            if (!safeGetSource(map, 'mapbox-dem')) {
              map.addSource('mapbox-dem', {
                type: 'raster-dem',
                url: 'mapbox://mapbox.mapbox-terrain-dem-v1',
                tileSize: 512,
                maxzoom: 14,
              });
            }
            map.setTerrain({
              source: 'mapbox-dem',
              exaggeration: config.styles.outdoors.terrainExaggeration,
            });
          } else if (map.getTerrain()) {
            map.setTerrain(null);
          }
        };

        let readyMarked = false;
        const markReady = () => {
          if (cancelled || readyMarked) return;
          readyMarked = true;
          resizeMap?.();
          reinstallOverlayLayers();
          // Also re-stamp on idle (covers the common case where markers arrive
          // right after first paint, without requiring user pan/zoom).
          map.once('idle', () => {
            if (cancelled) return;
            reinstallOverlayLayers();
            emitMapViewport(map, onViewportChangeRef.current);
          });
          // Apply any location captured before the map finished loading.
          if (pendingLocationRef.current) {
            const pending = pendingLocationRef.current;
            syncUserLocation(map, pending, styleIdRef.current);
            userLocationRef.current = pending;
            pendingLocationRef.current = null;
            // Explicit Locate Me queued before style ready — honor it.
            // Otherwise only auto-center when nothing higher owns the camera.
            if (cameraOwnerRef.current === 'user') {
              map.flyTo({
                center: [pending.coordinates.longitude, pending.coordinates.latitude],
                zoom: zoomForAccuracy(pending.accuracyMeters, map.getZoom()),
                essential: true,
              });
            } else if (shouldAllowAutomaticGpsCamera(cameraOwnerRef.current)) {
              cameraOwnerRef.current = 'gps';
              map.flyTo({
                center: [pending.coordinates.longitude, pending.coordinates.latitude],
                zoom: zoomForAccuracy(pending.accuracyMeters, map.getZoom()),
                essential: true,
              });
            }
          }
          // Do not wait for moveend — start viewport fetch as soon as style is ready.
          emitMapViewport(map, onViewportChangeRef.current);
          setReady(true);
        };
        map.once('load', markReady);
        // Standard styles sometimes emit style.load after load — still only mark once.
        map.once('style.load', markReady);
        if (map.loaded()) markReady();

        // Symbol layers can request icons before registration finishes; fill gaps live.
        map.on('styleimagemissing', (event: { id?: string }) => {
          const imageId = event.id;
          if (!imageId || !isCommunityMarkerImageId(imageId)) return;
          void ensureCommunityMarkerImage(map, imageId).then((ok) => {
            if (ok) {
              try {
                map.triggerRepaint();
              } catch {
                /* map removed */
              }
            }
          });
        });

        map.on('error', (event) => {
          const message = event.error?.message ?? t('loadFailed');
          // Layer-missing / style-swap worker noise must not blank the whole map UI.
          if (
            /does not exist in the map's style/i.test(message) ||
            /sendCancelable/i.test(message) ||
            /style is not done loading/i.test(message)
          ) {
            if (process.env.NODE_ENV !== 'production') {
              console.warn('[DiscoveryMap]', message);
            }
            return;
          }
          if (!cancelled) {
            setError(message);
          }
        });

        const noteUserCameraMove = (event?: { originalEvent?: Event }) => {
          if (event?.originalEvent) cameraOwnerRef.current = 'user';
        };
        map.on('dragstart', (event) => {
          dragMovedRef.current = false;
          noteUserCameraMove(event);
        });
        map.on('drag', () => {
          dragMovedRef.current = true;
        });
        map.on('zoomstart', noteUserCameraMove);
        map.on('rotatestart', noteUserCameraMove);
        map.on('pitchstart', noteUserCameraMove);

        map.on('move', () => {
          onCameraMoveRef.current?.();
        });

        let lastDensePoiKey = '';
        const refreshDensePois = () => {
          const center = map.getCenter();
          const key = `${styleIdRef.current}|${map.getZoom().toFixed(2)}|${center.lng.toFixed(4)}|${center.lat.toFixed(4)}`;
          if (key === lastDensePoiKey) return;
          lastDensePoiKey = key;
          syncDensePoiLabels(map, styleIdRef.current);
        };

        map.on('moveend', () => {
          emitMapViewport(map, onViewportChangeRef.current);
          refreshDensePois();
        });
        map.on('zoomend', refreshDensePois);
        // Top-down vs pitched packs mall POIs differently — resync spacing.
        map.on('pitchend', refreshDensePois);
        // Tiles often finish after zoomend — one more pass when the map goes idle.
        map.on('idle', refreshDensePois);

        map.on('mousemove', (event: MapMouseEvent) => {
          if (hoverRafRef.current != null) cancelAnimationFrame(hoverRafRef.current);
          hoverRafRef.current = requestAnimationFrame(() => {
            hoverRafRef.current = null;
            if (!map.isStyleLoaded()) return;

            const placeHits = safeQueryRenderedFeatures(map, event.point, {
              layers: [PLACES_LAYER, PLACES_SELECTED_LAYER, 'community-places-clusters'],
            }) as Array<{
              properties?: Record<string, unknown>;
              layer?: { id?: string };
              geometry?: { type?: string; coordinates?: [number, number] };
            }>;
            if (placeHits.length > 0) {
              const hit = placeHits[0];
              const isCluster =
                hit?.layer?.id === 'community-places-clusters' ||
                hit?.properties?.point_count != null;
              const placeId = !isCluster ? (hit?.properties?.id as string | undefined) : undefined;
              const placeLabel =
                typeof hit?.properties?.label === 'string' ? hit.properties.label : '';

              let onPlaceIcon = isCluster;
              if (!isCluster && hit?.geometry?.type === 'Point' && hit.geometry.coordinates) {
                try {
                  const projected = map.project(hit.geometry.coordinates);
                  const dx = projected.x - event.point.x;
                  const dy = projected.y - event.point.y;
                  onPlaceIcon =
                    dx * dx + dy * dy <=
                    COMMUNITY_MARKER_HIT_RADIUS_PX * COMMUNITY_MARKER_HIT_RADIUS_PX;
                } catch {
                  onPlaceIcon = false;
                }
              }

              const hoverPoi = !isCluster
                ? pickClickFeature(map, event.point, styleIdRef.current)
                : null;
              // Distinct basemap shop under the pointer beats a nearby community icon.
              const poiConflicts =
                Boolean(hoverPoi?.name) && !mapLabelsMatch(hoverPoi?.name, placeLabel);

              if (placeId && onPlaceIcon && !poiConflicts) {
                clearSpotHoverTimer();
                onSpotHoverRef.current?.(null);
                if (hoverIdRef.current) {
                  clearHoverFeature(map);
                  hoverIdRef.current = null;
                }
                map.getCanvas().style.cursor = 'pointer';
                emitPlaceHover(placeId);
                return;
              }

              if (isCluster) {
                clearSpotHoverTimer();
                onSpotHoverRef.current?.(null);
                if (hoverIdRef.current) {
                  clearHoverFeature(map);
                  hoverIdRef.current = null;
                }
                map.getCanvas().style.cursor = 'pointer';
                emitPlaceHover(null);
                return;
              }
              // Distinct basemap POI under the pointer — fall through to POI hover.
            }

            // Touch / coarse pointers: never emit hover-clear (would dismiss pinned previews).
            if (window.matchMedia('(hover: none)').matches) {
              map.getCanvas().style.cursor = '';
              return;
            }

            emitPlaceHover(null);

            const tempHits = safeQueryRenderedFeatures(map, event.point, {
              layers: [TEMP_LAYER],
            });
            if (tempHits.length > 0) {
              clearSpotHoverTimer();
              onSpotHoverRef.current?.(null);
              if (hoverIdRef.current) {
                clearHoverFeature(map);
                hoverIdRef.current = null;
              }
              map.getCanvas().style.cursor = 'pointer';
              return;
            }

            scheduleSpotHover({
              coordinates: {
                latitude: event.lngLat.lat,
                longitude: event.lngLat.lng,
              },
            });

            // POI circle + building tint can stack — shops inside a mall stay clickable
            // without clearing the green building hover.
            const styleId = styleIdRef.current;
            // Chrome theme wins — never let a stale map stamp keep dark hover on forest.
            (
              map as MapboxMap & { __hgHoverTheme?: 'light' | 'dark' }
            ).__hgHoverTheme = themeRef.current;
            const identity = syncHoverAtPoint(map, event.point, styleId);
            if (!identity) {
              if (hoverIdRef.current) {
                clearHoverFeature(map);
                hoverIdRef.current = null;
              }
              map.getCanvas().style.cursor = '';
              return;
            }
            hoverIdRef.current = identity;
            map.getCanvas().style.cursor = 'pointer';
          });
        });

        map.on('mouseout', () => {
          clearSpotHoverTimer();
          onSpotHoverRef.current?.(null);
          if (hoverIdRef.current) {
            clearHoverFeature(map);
            hoverIdRef.current = null;
          }
          if (!window.matchMedia('(hover: none)').matches) {
            emitPlaceHover(null);
          }
          map.getCanvas().style.cursor = '';
        });

        map.on('click', (event: MapMouseEvent) => {
          if (dragMovedRef.current) {
            dragMovedRef.current = false;
            return;
          }

          const placeHits = safeQueryRenderedFeatures(map, event.point, {
            layers: [PLACES_LAYER, PLACES_SELECTED_LAYER],
          }) as Array<{
            properties?: Record<string, unknown>;
            geometry?: { type?: string; coordinates?: [number, number] };
          }>;
          const placeHit = placeHits[0];
          const placeId = placeHit?.properties?.id as string | undefined;
          const placeLabel =
            typeof placeHit?.properties?.label === 'string' ? placeHit.properties.label : '';

          // Basemap POI under the pointer (K-Citymarket next to an added Fazer, etc.).
          const clickFeature = pickClickFeature(map, event.point, styleIdRef.current);

          let placeScreenDist = Number.POSITIVE_INFINITY;
          if (
            placeHit?.geometry?.type === 'Point' &&
            placeHit.geometry.coordinates
          ) {
            try {
              const projected = map.project(placeHit.geometry.coordinates);
              const dx = projected.x - event.point.x;
              const dy = projected.y - event.point.y;
              placeScreenDist = dx * dx + dy * dy;
            } catch {
              placeScreenDist = Number.POSITIVE_INFINITY;
            }
          }

          const onPlaceIcon =
            placeScreenDist <=
            COMMUNITY_MARKER_HIT_RADIUS_PX * COMMUNITY_MARKER_HIT_RADIUS_PX;
          const poiMatchesPlace =
            Boolean(clickFeature?.name) && mapLabelsMatch(clickFeature?.name, placeLabel);

          // Community marker wins only when the click is on the icon, and there isn't a
          // different named basemap POI under the same pointer (mall shop density).
          if (placeId && onPlaceIcon && (!clickFeature?.name || poiMatchesPlace)) {
            onMarkerClickRef.current?.(placeId);
            return;
          }

          const coords = clickFeature?.coordinates ?? {
            latitude: event.lngLat.lat,
            longitude: event.lngLat.lng,
          };

          onBackgroundClickRef.current?.({
            coordinates: coords,
            featureName: clickFeature?.name ?? null,
            properties: clickFeature?.properties ?? null,
          });
        });

        mapRef.current = map;
        // Bump after the instance is assigned so route/marker effects re-bind when
        // Fast Refresh remounts the GL map while React `ready` state is preserved.
        setMapEpoch((value) => value + 1);

        // On reload: if the site already has location Allow, refresh GPS and open locally.
        // Do not auto-prompt when permission is still "prompt" (needs a user gesture).
        void (async () => {
          const permission = await queryGeolocationPermission();
          if (permission === 'denied' || permission === 'prompt') {
            // Keep cached camera/dot if we already painted from last location.
            if (userLocationRef.current && mapRef.current?.isStyleLoaded()) {
              syncUserLocation(mapRef.current, userLocationRef.current, styleIdRef.current);
            } else if (userLocationRef.current) {
              pendingLocationRef.current = userLocationRef.current;
            }
            return;
          }
          try {
            const position = await getCurrentPositionOnce();
            if (cancelled || !mapRef.current) return;
            const next: UserLocationState = {
              coordinates: {
                latitude: position.coords.latitude,
                longitude: position.coords.longitude,
              },
              accuracyMeters: Number.isFinite(position.coords.accuracy)
                ? position.coords.accuracy
                : null,
              updatedAt: Date.now(),
            };
            userLocationRef.current = next;
            writeLocationOptIn(true);
            writeLastUserLocation(next);
            if (!mapRef.current.isStyleLoaded()) {
              pendingLocationRef.current = next;
              return;
            }
            syncUserLocation(mapRef.current, next, styleIdRef.current);
            // Late GPS after reload must not override collection framing / focus / user pan.
            if (shouldAllowAutomaticGpsCamera(cameraOwnerRef.current)) {
              cameraOwnerRef.current = 'gps';
              mapRef.current.jumpTo({
                center: [next.coordinates.longitude, next.coordinates.latitude],
                zoom: zoomForAccuracy(next.accuracyMeters, mapRef.current.getZoom()),
              });
            }
          } catch {
            if (userLocationRef.current && mapRef.current?.isStyleLoaded()) {
              syncUserLocation(mapRef.current, userLocationRef.current, styleIdRef.current);
            } else if (userLocationRef.current) {
              pendingLocationRef.current = userLocationRef.current;
            }
          }
        })();
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : t('initFailed'));
        }
      }
    }

    void init();
    return () => {
      cancelled = true;
      if (hoverRafRef.current != null) cancelAnimationFrame(hoverRafRef.current);
      if (spotHoverTimerRef.current != null) window.clearTimeout(spotHoverTimerRef.current);
      if (resizeMap) window.removeEventListener('resize', resizeMap);
      resizeObserver?.disconnect();
      if (process.env.NODE_ENV !== 'production') {
        const win = window as Window & { __hgDiscoveryMap?: MapboxMap };
        if (win.__hgDiscoveryMap === mapRef.current) delete win.__hgDiscoveryMap;
      }
      if (mapRef.current) {
        unbindStandardBuildingHover(mapRef.current);
        mapRef.current.remove();
      }
      mapRef.current = null;
    };
    // styleId changes are handled in a dedicated effect to preserve camera
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    map.setProjection(projection);
  }, [projection, ready]);

  // Keep building/feature hover colors aligned with app chrome primary (light/dark).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const apply = () => {
      applyHoverTheme(map, theme);
      applyBasemapBuildingHighlightColors(map, theme, {
        restampOnIdle: styleIdRef.current === 'standard',
      });
      bindStandardBuildingHover(map, styleIdRef.current, theme);
    };
    if (isMapStyleReady(map)) apply();
    else map.once('style.load', apply);
  }, [theme, ready, mapEpoch, styleId]);

  const appliedStyleIdRef = useRef<MapStyleId | null>(null);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    // Map init already loads `styleId` — only call setStyle on real style changes.
    if (appliedStyleIdRef.current == null) {
      appliedStyleIdRef.current = styleId;
      return;
    }
    if (appliedStyleIdRef.current === styleId) return;
    appliedStyleIdRef.current = styleId;

    const config = createMapProviderConfig(accessToken);
    const center = map.getCenter();
    const zoom = map.getZoom();
    const bearing = map.getBearing();
    const pitch = map.getPitch();
    let cancelled = false;
    let restored = false;

    const reinstallPlaces = () => {
      if (cancelled || !isMapStyleReady(map)) return;
      applyPlacesData(
        map,
        markersRef.current,
        selectedMarkerIdRef.current,
        highlightedMarkerIdRef.current,
        disableClusteringRef.current,
        styleId,
      );
      const gen = ++placesSyncGenRef.current;
      void syncPlaces(
        map,
        markersRef.current,
        selectedMarkerIdRef.current,
        highlightedMarkerIdRef.current,
        disableClusteringRef.current,
        styleId,
        () => gen === placesSyncGenRef.current,
      );
    };

    const restoreOverlays = () => {
      if (cancelled || restored || !isMapStyleReady(map)) return;
      restored = true;
      map.jumpTo({ center, zoom, bearing, pitch });
      map.setMaxZoom(MAP_MAX_ZOOM);
      map.setProjection(projectionRef.current);

      // setStyle() drops runtime sources/images and leaves stale slot flags on the
      // map instance — clear so ensurePlacesLayers recreates for the new style.
      const mapFlag = map as MapboxMap & {
        __hgPlacesCluster?: 'on' | 'off';
        __hgPlacesSlot?: string;
      };
      mapFlag.__hgPlacesCluster = undefined;
      mapFlag.__hgPlacesSlot = undefined;

      // Hit overlays may call configureStandardBasemapPois (once per styleId), which
      // can asynchronously rebuild Standard and drop custom sources — stamp Places
      // immediately, then again on the next idle without requiring user interaction.
      ensureInteractionHitLayers(map, styleId);
      ensureHoverLayers(map, styleId, themeRef.current);
      unbindStandardBuildingHover(map);
      bindStandardBuildingHover(map, styleId, themeRef.current);
      // Color-only: stamp brand hover tint as soon as Standard is back (avoids gray).
      if (styleId === 'standard') {
        applyBasemapBuildingHighlightColors(map, themeRef.current, {
          restampOnIdle: true,
        });
      }
      clearHoverFeature(map);
      hoverIdRef.current = null;

      reinstallPlaces();
      syncTempPin(map, temporaryPinRef.current, themeRef.current);
      syncRouteSegments(map, routeSegmentsRef.current, styleId, themeRef.current);
      syncUserLocation(map, userLocationRef.current, styleId);
      syncDensePoiLabels(map, styleId);

      if (styleId === 'outdoors' && config.styles.outdoors.terrainExaggeration) {
        if (!safeGetSource(map, 'mapbox-dem')) {
          map.addSource('mapbox-dem', {
            type: 'raster-dem',
            url: 'mapbox://mapbox.mapbox-terrain-dem-v1',
            tileSize: 512,
            maxzoom: 14,
          });
        }
        map.setTerrain({
          source: 'mapbox-dem',
          exaggeration: config.styles.outdoors.terrainExaggeration,
        });
      } else if (map.getTerrain()) {
        map.setTerrain(null);
      }

      map.once('idle', () => {
        if (cancelled || !isMapStyleReady(map)) return;
        ensureInteractionHitLayers(map, styleId);
        ensureHoverLayers(map, styleId, themeRef.current);
        applyHoverTheme(map, themeRef.current);
        unbindStandardBuildingHover(map);
        bindStandardBuildingHover(map, styleId, themeRef.current);
        // Color-only: force brand green/lime after satellite→standard (avoids gray default).
        applyBasemapBuildingHighlightColors(map, themeRef.current, { restampOnIdle: true });
        reinstallPlaces();
        syncRouteSegments(map, routeSegmentsRef.current, styleId, themeRef.current);
        syncTempPin(map, temporaryPinRef.current, themeRef.current);
        syncUserLocation(map, userLocationRef.current, styleId);
        setMapEpoch((value) => value + 1);
      });
    };

    // Register before setStyle so a fast/cached load cannot outrun the listener.
    map.once('style.load', restoreOverlays);
    map.setStyle(config.styles[styleId].styleUri);

    return () => {
      cancelled = true;
      map.off('style.load', restoreOverlays);
    };
  }, [styleId, accessToken, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const generation = ++placesSyncGenRef.current;
    const isCurrent = () => generation === placesSyncGenRef.current;
    let settled = false;

    const featureCount = () => {
      const source = safeGetSource(map, PLACES_SOURCE) as GeoJSONSource | undefined;
      if (!source) return -1;
      const serialized = source.serialize() as { data?: { features?: unknown[] } } | undefined;
      return Array.isArray(serialized?.data?.features) ? serialized.data.features.length : -1;
    };

    const apply = () => {
      if (!isCurrent() || settled) return;
      if (!isMapStyleReady(map)) return;

      // Sync ensure first so the source exists even if the async image path is cancelled.
      applyPlacesData(
        map,
        markers,
        selectedMarkerId,
        highlightedMarkerId,
        disableClustering,
        styleIdRef.current,
      );
      void syncPlaces(
        map,
        markers,
        selectedMarkerId,
        highlightedMarkerId,
        disableClustering,
        styleIdRef.current,
        isCurrent,
      ).then((ok) => {
        if (!ok || !isCurrent()) return;
        const segments = routeSegmentsRef.current;
        if (segments.length > 0) {
          syncRouteSegments(
            map,
            segments,
            styleIdRef.current,
            themeRef.current,
          );
        }
      });

      // Empty marker sets settle immediately; non-empty must actually land in the source.
      if (markers.length === 0 || featureCount() > 0) {
        settled = true;
        map.off('idle', apply);
        map.off('style.load', apply);
      }
    };

    // IMPORTANT: use `on` (not `once`). If markers arrive after the map is already
    // idle / style-loaded, `once` waits for the next user-driven idle (pan/zoom) —
    // which is exactly the "invisible until interaction" bug.
    map.on('idle', apply);
    map.on('style.load', apply);
    apply();

    return () => {
      settled = true;
      map.off('idle', apply);
      map.off('style.load', apply);
    };
  }, [markers, selectedMarkerId, highlightedMarkerId, disableClustering, ready, mapEpoch, styleId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const apply = () => syncTempPin(map, temporaryPin, themeRef.current);
    if (isMapStyleReady(map)) apply();
    else map.once('style.load', apply);
  }, [temporaryPin, ready, mapEpoch, theme]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;

    // Capture this effect's segments so a stale idle/rAF from an older run
    // (e.g. the empty clear at collection start) cannot wipe newer geometry.
    let cancelled = false;
    const segmentsSnapshot = routeSegments;
    const apply = () => {
      if (cancelled) return;
      routeSegmentsRef.current = segmentsSnapshot;
      syncRouteSegments(map, segmentsSnapshot, styleIdRef.current, themeRef.current);
    };

    if (isMapStyleReady(map)) apply();
    else map.once('style.load', apply);

    // Re-apply after paint + after places/cluster rebuilds settle.
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(apply);
    });
    const onIdle = () => apply();
    map.once('idle', onIdle);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      map.off('idle', onIdle);
      map.off('style.load', apply);
    };
  }, [routeSegments, styleId, theme, ready, mapEpoch]);

  return (
    <div className={className ?? 'relative h-full w-full'}>
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full"
        role="application"
        aria-label={t('ariaLabel')}
      />
      {!ready && !error ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[var(--color-surface-soft)] text-sm text-[var(--color-muted)]">
          {t('loading')}
        </div>
      ) : null}
      {error ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[var(--color-danger-soft)] px-4 text-center text-sm text-[var(--color-danger)]">
          {error}
        </div>
      ) : null}
    </div>
  );
});

function placeLayerSlot(styleId: MapStyleId): string | undefined {
  // Same stack as routes / hit overlays — unslotted custom layers can disappear
  // under Standard basemap content after source rebuilds (collection uncluster).
  return styleNeedsHitOverlay(styleId) ? 'top' : undefined;
}

function ensurePlacesLayers(
  map: MapboxMap,
  disableClustering = false,
  styleId: MapStyleId = 'standard',
) {
  if (!isMapStyleReady(map)) return;

  try {
    const mapFlag = map as MapboxMap & {
      __hgPlacesCluster?: 'on' | 'off';
      __hgPlacesSlot?: string;
    };
    const clusterMode: 'on' | 'off' = disableClustering ? 'off' : 'on';
    const desiredSlot = placeLayerSlot(styleId) ?? 'none';
    const existing = safeGetSource(map, PLACES_SOURCE);
    const slotChanged =
      mapFlag.__hgPlacesSlot != null && mapFlag.__hgPlacesSlot !== desiredSlot;
    if (
      (existing && mapFlag.__hgPlacesCluster && mapFlag.__hgPlacesCluster !== clusterMode) ||
      slotChanged
    ) {
      for (const layerId of [
        'community-places-cluster-count',
        'community-places-clusters',
        PLACES_VERIFIED_LAYER,
        PLACES_SELECTED_LAYER,
        PLACES_LAYER,
      ]) {
        if (map.getLayer(layerId)) map.removeLayer(layerId);
      }
      if (safeGetSource(map, PLACES_SOURCE)) map.removeSource(PLACES_SOURCE);
      mapFlag.__hgPlacesCluster = undefined;
    }

    if (!safeGetSource(map, PLACES_SOURCE)) {
      map.addSource(PLACES_SOURCE, {
        type: 'geojson',
        data: markersToGeoJSON([]),
        ...(disableClustering
          ? { cluster: false }
          : { cluster: true, clusterMaxZoom: 12, clusterRadius: 42 }),
      });
      mapFlag.__hgPlacesCluster = clusterMode;
    } else if (!mapFlag.__hgPlacesCluster) {
      mapFlag.__hgPlacesCluster = clusterMode;
    }

    const slot = placeLayerSlot(styleId);

    if (!disableClustering && !map.getLayer('community-places-clusters')) {
      map.addLayer({
        id: 'community-places-clusters',
        type: 'circle',
        source: PLACES_SOURCE,
        ...(slot ? { slot } : {}),
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#174C3C',
          'circle-radius': ['step', ['get', 'point_count'], 18, 10, 22, 50, 28],
          'circle-stroke-width': 3,
          'circle-stroke-color': '#FFFFFF',
        },
      });
      // Cluster labels are optional — a missing font on Standard must not block
      // community place symbol layers below.
      try {
        map.addLayer({
          id: 'community-places-cluster-count',
          type: 'symbol',
          source: PLACES_SOURCE,
          ...(slot ? { slot } : {}),
          filter: ['has', 'point_count'],
          layout: {
            'text-field': ['get', 'point_count_abbreviated'],
            'text-size': 12,
            'text-font': ['DIN Pro Medium', 'Arial Unicode MS Bold'],
          },
          paint: {
            'text-color': '#FFFFFF',
          },
        });
      } catch (error) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn('[DiscoveryMap] cluster count layer skipped', error);
        }
      }
    }
    if (disableClustering) {
      for (const layerId of ['community-places-cluster-count', 'community-places-clusters']) {
        if (!map.getLayer(layerId)) continue;
        try {
          map.removeLayer(layerId);
        } catch {
          /* already gone */
        }
      }
    }

    // Migrate older circle markers → category icon symbols.
    const existingPlaces = map.getLayer(PLACES_LAYER) as { type?: string } | undefined;
    const existingSelected = map.getLayer(PLACES_SELECTED_LAYER) as { type?: string } | undefined;
    if (existingPlaces?.type === 'circle') map.removeLayer(PLACES_LAYER);
    if (existingSelected?.type === 'circle') map.removeLayer(PLACES_SELECTED_LAYER);

    const draftOpacity = ['case', ['==', ['get', 'draft'], 1], 0.55, 1] as never;

    if (!map.getLayer(PLACES_LAYER)) {
      map.addLayer({
        id: PLACES_LAYER,
        type: 'symbol',
        source: PLACES_SOURCE,
        ...(slot ? { slot } : {}),
        filter: ['!', ['has', 'point_count']],
        layout: {
          'icon-image': categoryIconImageExpression(false) as never,
          'icon-size': 1.2,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: {
          'icon-opacity': draftOpacity,
          // Extra white halo separates HG pins from lookalike Mapbox POIs.
          'icon-halo-color': '#FFFFFF',
          'icon-halo-width': 1.25,
          'icon-halo-blur': 0,
        },
      });
    } else {
      try {
        map.setLayoutProperty(
          PLACES_LAYER,
          'icon-image',
          categoryIconImageExpression(false) as never,
        );
        map.setPaintProperty(PLACES_LAYER, 'icon-opacity', draftOpacity);
        map.setPaintProperty(PLACES_LAYER, 'icon-halo-color', '#FFFFFF');
        map.setPaintProperty(PLACES_LAYER, 'icon-halo-width', 1.25);
        map.setPaintProperty(PLACES_LAYER, 'icon-halo-blur', 0);
      } catch {
        /* style mid-swap */
      }
    }

    if (!map.getLayer(PLACES_SELECTED_LAYER)) {
      map.addLayer({
        id: PLACES_SELECTED_LAYER,
        type: 'symbol',
        source: PLACES_SOURCE,
        ...(slot ? { slot } : {}),
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'id'], '']],
        layout: {
          'icon-image': categoryIconImageExpression(true) as never,
          'icon-size': 1.35,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: {
          'icon-opacity': draftOpacity,
          'icon-halo-color': '#A8D96C',
          'icon-halo-width': 2,
          'icon-halo-blur': 0.25,
        },
      });
    } else {
      try {
        map.setLayoutProperty(
          PLACES_SELECTED_LAYER,
          'icon-image',
          categoryIconImageExpression(true) as never,
        );
        map.setPaintProperty(PLACES_SELECTED_LAYER, 'icon-opacity', draftOpacity);
        map.setPaintProperty(PLACES_SELECTED_LAYER, 'icon-halo-color', '#A8D96C');
        map.setPaintProperty(PLACES_SELECTED_LAYER, 'icon-halo-width', 2);
        map.setPaintProperty(PLACES_SELECTED_LAYER, 'icon-halo-blur', 0.25);
      } catch {
        /* style mid-swap */
      }
    }

    // Drop the old floating overlay — verified check is baked into the pin bitmap.
    if (map.getLayer(PLACES_VERIFIED_LAYER)) {
      try {
        map.removeLayer(PLACES_VERIFIED_LAYER);
      } catch {
        /* already gone */
      }
    }

    mapFlag.__hgPlacesSlot = desiredSlot;

    const mapWithFlag = map as MapboxMap & { __hgClusterClickBound?: boolean };
    if (!mapWithFlag.__hgClusterClickBound && map.getLayer('community-places-clusters')) {
      mapWithFlag.__hgClusterClickBound = true;
      map.on('click', 'community-places-clusters', (event: MapLayerMouseEvent) => {
        const features = safeQueryRenderedFeatures(map, event.point, {
          layers: ['community-places-clusters'],
        }) as Array<{
          properties?: Record<string, unknown>;
          geometry?: { type?: string; coordinates?: [number, number] };
        }>;
        const clusterId = features[0]?.properties?.cluster_id;
        const source = safeGetSource(map, PLACES_SOURCE) as GeoJSONSource | undefined;
        if (clusterId == null || !source) return;
        source.getClusterExpansionZoom(Number(clusterId), (err, zoom) => {
          const geometry = features[0]?.geometry;
          if (err || !geometry || geometry.type !== 'Point' || !geometry.coordinates) return;
          map.easeTo({
            center: geometry.coordinates,
            zoom: zoom ?? map.getZoom() + 2,
          });
        });
      });
    }
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[DiscoveryMap] ensurePlacesLayers failed', error);
    }
  }
}

async function syncPlaces(
  map: MapboxMap,
  markers: MapMarker[],
  selectedMarkerId: string | null,
  highlightedMarkerId: string | null = null,
  disableClustering = false,
  styleId: MapStyleId = 'standard',
  isCurrent: () => boolean = () => true,
): Promise<boolean> {
  if (!isMapStyleReady(map) || !isCurrent()) return false;

  // CRITICAL: paint source/layers synchronously BEFORE awaiting images.
  // Awaiting first let overlapping generations cancel each other so that
  // `community-places` was never created until a later camera interaction.
  applyPlacesData(
    map,
    markers,
    selectedMarkerId,
    highlightedMarkerId,
    disableClustering,
    styleId,
  );

  try {
    await ensureCategoryMarkerImages(map);
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[DiscoveryMap] ensureCategoryMarkerImages failed', error);
    }
  }

  // A newer sync already owns the map — keep its GeoJSON; styleimagemissing
  // will still fill any icons this run registered.
  if (!isMapStyleReady(map) || !isCurrent()) return true;

  applyPlacesData(
    map,
    markers,
    selectedMarkerId,
    highlightedMarkerId,
    disableClustering,
    styleId,
  );

  try {
    map.triggerRepaint();
  } catch {
    /* map removed */
  }
  return true;
}

function routesToGeoJSON(segments: CollectionRouteSegment[]) {
  return {
    type: 'FeatureCollection' as const,
    features: segments
      .filter((segment) => {
        if (!segment.coordinates || segment.coordinates.length < 2) return false;
        return segment.coordinates.every(
          (coord) =>
            Array.isArray(coord) &&
            coord.length >= 2 &&
            Number.isFinite(coord[0]) &&
            Number.isFinite(coord[1]),
        );
      })
      .map((segment, index) => ({
        type: 'Feature' as const,
        id: `route-${index}`,
        properties: { mode: segment.mode },
        geometry: {
          type: 'LineString' as const,
          coordinates: segment.coordinates,
        },
      })),
  };
}

/**
 * Mapbox Standard + globe/terrain drape `line` layers under symbols/basemap fills,
 * so GeoJSON routes can `setData` successfully and still paint zero pixels.
 *
 * Raise lines with `line-z-offset` (requires `line-elevation-reference`) and place
 * them in the same `top` slot as place markers when the style uses slots.
 * Keep routes under place symbols via `beforeId` within that slot.
 *
 * @see https://docs.mapbox.com/help/troubleshooting/layer-rendering-order/
 */
function routeLayerSlot(styleId: MapStyleId): string | undefined {
  return styleNeedsHitOverlay(styleId) ? 'top' : undefined;
}

/** Layout that prevents globe/terrain draping from burying route strokes. */
function routeLineLayout(): Record<string, unknown> {
  return {
    'line-cap': 'round',
    'line-join': 'round',
    'line-elevation-reference': 'ground',
    // Meters above ground — Mapbox docs use ~5 to escape draped basemap batching.
    'line-z-offset': 5,
  };
}

function addRouteLayer(
  map: MapboxMap,
  definition: Record<string, unknown> & { id: string },
  _styleId: MapStyleId,
  beforeId?: string,
): boolean {
  if (map.getLayer(definition.id)) return true;

  const attempts: Array<{ layer: Record<string, unknown>; before?: string }> = [];
  if (beforeId && map.getLayer(beforeId)) {
    attempts.push({ layer: definition, before: beforeId });
  }
  attempts.push({ layer: definition });

  const errors: string[] = [];
  for (const attempt of attempts) {
    try {
      if (attempt.before) {
        map.addLayer(
          attempt.layer as Parameters<MapboxMap['addLayer']>[0],
          attempt.before,
        );
      } else {
        map.addLayer(attempt.layer as Parameters<MapboxMap['addLayer']>[0]);
      }
      return true;
    } catch (error) {
      errors.push(
        `${definition.id}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    console.warn('[DiscoveryMap] route layer failed to add', definition.id, errors);
  }
  return false;
}

const ROUTE_LAYER_IDS = [
  ROUTE_ALL_LAYER,
  ROUTE_CASING_LAYER,
  ROUTE_DRIVING_CASING_LAYER,
  ROUTE_WALKING_CASING_LAYER,
  ROUTE_DRIVING_LAYER,
  ROUTE_WALKING_LAYER,
] as const;

function ensureRouteLayers(
  map: MapboxMap,
  styleId: MapStyleId,
  theme: 'light' | 'dark',
) {
  if (!isMapStyleReady(map)) return;
  try {
    if (!safeGetSource(map, ROUTE_SOURCE)) {
      map.addSource(ROUTE_SOURCE, {
        type: 'geojson',
        data: routesToGeoJSON([]),
      });
    }

    const mapFlag = map as MapboxMap & { __hgRouteSlot?: string };
    const slot = routeLayerSlot(styleId);
    // Include elevation key so older buried (no z-offset) layers are recreated.
    const desiredSlot = `${slot ?? 'none'}+z5`;
    if (mapFlag.__hgRouteSlot !== desiredSlot) {
      for (const layerId of ROUTE_LAYER_IDS) {
        if (!map.getLayer(layerId)) continue;
        try {
          map.removeLayer(layerId);
        } catch {
          /* already gone */
        }
      }
    }

    const { line: lineColor, casing: casingColor } = routeColorsForAppTheme(theme);
    const layout = routeLineLayout();
    const slotProp = slot ? { slot } : {};

    // Keep route strokes under place markers when the markers layer exists.
    const beforeId = map.getLayer(PLACES_LAYER) ? PLACES_LAYER : undefined;

    const drivingCasingOk = addRouteLayer(
      map,
      {
        id: ROUTE_DRIVING_CASING_LAYER,
        type: 'line',
        source: ROUTE_SOURCE,
        ...slotProp,
        filter: ['==', ['get', 'mode'], 'driving'],
        layout,
        paint: {
          'line-color': casingColor,
          'line-width': 7,
          'line-opacity': 0.35,
          'line-emissive-strength': 0.6,
        },
      },
      styleId,
      beforeId,
    );

    const walkingCasingOk = addRouteLayer(
      map,
      {
        id: ROUTE_WALKING_CASING_LAYER,
        type: 'line',
        source: ROUTE_SOURCE,
        ...slotProp,
        filter: ['==', ['get', 'mode'], 'walking'],
        layout,
        paint: {
          'line-color': casingColor,
          'line-width': WALKING_CASING_WIDTH,
          'line-opacity': WALKING_CASING_OPACITY,
          'line-dasharray': WALKING_DASH,
          'line-emissive-strength': 0.6,
        },
      },
      styleId,
      beforeId,
    );

    const drivingOk = addRouteLayer(
      map,
      {
        id: ROUTE_DRIVING_LAYER,
        type: 'line',
        source: ROUTE_SOURCE,
        ...slotProp,
        filter: ['==', ['get', 'mode'], 'driving'],
        layout,
        paint: {
          'line-color': lineColor,
          'line-width': 4,
          'line-opacity': 0.92,
          'line-emissive-strength': 0.8,
        },
      },
      styleId,
      beforeId,
    );

    const walkingOk = addRouteLayer(
      map,
      {
        id: ROUTE_WALKING_LAYER,
        type: 'line',
        source: ROUTE_SOURCE,
        ...slotProp,
        filter: ['==', ['get', 'mode'], 'walking'],
        layout,
        paint: {
          'line-color': lineColor,
          'line-width': WALKING_WIDTH,
          'line-opacity': WALKING_OPACITY,
          'line-dasharray': WALKING_DASH,
          'line-emissive-strength': 0.8,
        },
      },
      styleId,
      beforeId,
    );

    mapFlag.__hgRouteSlot = desiredSlot;

    // Theme paint (layers just created or surviving a mid-swap).
    for (const layerId of [
      ROUTE_DRIVING_CASING_LAYER,
      ROUTE_WALKING_CASING_LAYER,
      ROUTE_DRIVING_LAYER,
      ROUTE_WALKING_LAYER,
    ] as const) {
      if (!map.getLayer(layerId)) continue;
      try {
        map.setLayoutProperty(layerId, 'line-cap', 'round');
        map.setLayoutProperty(layerId, 'line-join', 'round');
        map.setLayoutProperty(layerId, 'line-elevation-reference', 'ground');
        map.setLayoutProperty(layerId, 'line-z-offset', 5);
      } catch {
        /* older GL builds may reject elevation props */
      }
    }
    if (map.getLayer(ROUTE_DRIVING_CASING_LAYER)) {
      map.setPaintProperty(ROUTE_DRIVING_CASING_LAYER, 'line-color', casingColor);
      map.setPaintProperty(ROUTE_DRIVING_CASING_LAYER, 'line-width', 7);
      map.setPaintProperty(ROUTE_DRIVING_CASING_LAYER, 'line-opacity', 0.35);
      try {
        map.setPaintProperty(ROUTE_DRIVING_CASING_LAYER, 'line-emissive-strength', 0.6);
      } catch {
        /* optional */
      }
    }
    if (map.getLayer(ROUTE_WALKING_CASING_LAYER)) {
      map.setPaintProperty(ROUTE_WALKING_CASING_LAYER, 'line-color', casingColor);
      map.setPaintProperty(ROUTE_WALKING_CASING_LAYER, 'line-width', WALKING_CASING_WIDTH);
      map.setPaintProperty(ROUTE_WALKING_CASING_LAYER, 'line-opacity', WALKING_CASING_OPACITY);
      map.setPaintProperty(ROUTE_WALKING_CASING_LAYER, 'line-dasharray', WALKING_DASH);
      try {
        map.setPaintProperty(ROUTE_WALKING_CASING_LAYER, 'line-emissive-strength', 0.6);
      } catch {
        /* optional */
      }
    }
    if (map.getLayer(ROUTE_DRIVING_LAYER)) {
      map.setPaintProperty(ROUTE_DRIVING_LAYER, 'line-color', lineColor);
      map.setPaintProperty(ROUTE_DRIVING_LAYER, 'line-width', 4);
      map.setPaintProperty(ROUTE_DRIVING_LAYER, 'line-opacity', 0.92);
      map.setPaintProperty(ROUTE_DRIVING_LAYER, 'line-dasharray', [1, 0]);
      try {
        map.setPaintProperty(ROUTE_DRIVING_LAYER, 'line-emissive-strength', 0.8);
      } catch {
        /* optional */
      }
    }
    if (map.getLayer(ROUTE_WALKING_LAYER)) {
      map.setPaintProperty(ROUTE_WALKING_LAYER, 'line-color', lineColor);
      map.setPaintProperty(ROUTE_WALKING_LAYER, 'line-width', WALKING_WIDTH);
      map.setPaintProperty(ROUTE_WALKING_LAYER, 'line-opacity', WALKING_OPACITY);
      map.setPaintProperty(ROUTE_WALKING_LAYER, 'line-dasharray', WALKING_DASH);
      try {
        map.setPaintProperty(ROUTE_WALKING_LAYER, 'line-emissive-strength', 0.8);
      } catch {
        /* optional */
      }
    }

    // Classic styles: keep under place markers.
    for (const layerId of [
      ROUTE_DRIVING_CASING_LAYER,
      ROUTE_WALKING_CASING_LAYER,
      ROUTE_DRIVING_LAYER,
      ROUTE_WALKING_LAYER,
    ] as const) {
      if (!map.getLayer(layerId)) continue;
      try {
        if (beforeId && map.getLayer(beforeId)) map.moveLayer(layerId, beforeId);
      } catch {
        /* cross-slot move is optional */
      }
    }

    if (
      process.env.NODE_ENV !== 'production' &&
      !drivingCasingOk &&
      !walkingCasingOk &&
      !drivingOk &&
      !walkingOk
    ) {
      console.warn('[DiscoveryMap] no route layers were created');
    }
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[DiscoveryMap] ensureRouteLayers failed', error);
    }
  }
}

function syncRouteSegments(
  map: MapboxMap,
  segments: CollectionRouteSegment[],
  styleId: MapStyleId,
  theme: 'light' | 'dark',
) {
  if (!isMapStyleReady(map)) return;
  try {
    if (process.env.NODE_ENV !== 'production') {
      (window as Window & { __hgDiscoveryMap?: MapboxMap }).__hgDiscoveryMap = map;
    }
    ensureRouteLayers(map, styleId, theme);
    const source = safeGetSource(map, ROUTE_SOURCE) as GeoJSONSource | undefined;
    if (!source) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[DiscoveryMap] route source missing after ensureRouteLayers');
      }
      return;
    }
    const data = routesToGeoJSON(segments);
    source.setData(data);
    if (process.env.NODE_ENV !== 'production' && segments.length > 0) {
      const layers = [
        ROUTE_DRIVING_LAYER,
        ROUTE_WALKING_LAYER,
        ROUTE_DRIVING_CASING_LAYER,
        ROUTE_WALKING_CASING_LAYER,
      ].filter((id) => Boolean(map.getLayer(id)));
      console.debug('[DiscoveryMap] route sync', {
        segments: segments.length,
        features: data.features.length,
        layers,
        styleId,
        slot: routeLayerSlot(styleId) ?? 'none',
      });
    }
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[DiscoveryMap] syncRouteSegments failed', error);
    }
  }
}

const TEMP_PIN_ICON = 'hg-temp-teardrop';
const TEMP_PIN_LAYER_VERSION = 3;

function tempPinColors(theme: 'light' | 'dark') {
  // Brand forest / lime — light: forest pin + lime accent; dark: lime pin + forest edge.
  if (theme === 'dark') {
    return { fill: '#A8D96C', stroke: '#FFFFFF', dot: '#174C3C' };
  }
  return { fill: '#174C3C', stroke: '#FFFFFF', dot: '#A8D96C' };
}

/**
 * Classic map pin: round head + pointed tip (same language as mobile TeardropTempPin).
 */
function ensureTempPinTeardropImage(map: MapboxMap, theme: 'light' | 'dark') {
  const imageId = `${TEMP_PIN_ICON}-v3-${theme}`;
  if (map.hasImage(imageId)) return imageId;

  // 2× retina bitmap; icon-size 1 → ~40×52 CSS px on the map.
  const dpr = 2;
  const w = 40 * dpr;
  const h = 52 * dpr;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const { fill, stroke, dot } = tempPinColors(theme);
  const cx = w / 2;
  const headR = 15 * dpr;
  const headCy = 15 * dpr;
  const tipY = h - 2 * dpr;
  const tipHalf = 10 * dpr;
  const border = 2.5 * dpr;

  // Soft ground shadow
  ctx.beginPath();
  ctx.ellipse(cx, h - 3 * dpr, 5 * dpr, 2 * dpr, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fill();

  // Tip (triangle under the head)
  ctx.beginPath();
  ctx.moveTo(cx - tipHalf, headCy + headR * 0.55);
  ctx.lineTo(cx + tipHalf, headCy + headR * 0.55);
  ctx.lineTo(cx, tipY);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();

  // Head disc
  ctx.beginPath();
  ctx.arc(cx, headCy, headR, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = border;
  ctx.strokeStyle = stroke;
  ctx.stroke();

  // Inner accent dot
  ctx.beginPath();
  ctx.arc(cx, headCy, 4 * dpr, 0, Math.PI * 2);
  ctx.fillStyle = dot;
  ctx.fill();

  const imageData = ctx.getImageData(0, 0, w, h);
  map.addImage(imageId, imageData, { pixelRatio: dpr });
  return imageId;
}

function syncTempPin(
  map: MapboxMap,
  temporaryPin: Coordinates | null,
  theme: 'light' | 'dark' = 'light',
) {
  if (!isMapStyleReady(map)) return;
  try {
    if (!safeGetSource(map, TEMP_SOURCE)) {
      map.addSource(TEMP_SOURCE, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }

    const imageId = ensureTempPinTeardropImage(map, theme);
    const mapFlag = map as MapboxMap & { __hgTempPinLayerVersion?: number };
    const existing = map.getLayer(TEMP_LAYER) as { type?: string } | undefined;
    if (
      existing &&
      (existing.type !== 'symbol' || mapFlag.__hgTempPinLayerVersion !== TEMP_PIN_LAYER_VERSION)
    ) {
      try {
        map.removeLayer(TEMP_LAYER);
      } catch {
        /* style mid-swap */
      }
    }

    if (!map.getLayer(TEMP_LAYER) && imageId) {
      map.addLayer({
        id: TEMP_LAYER,
        type: 'symbol',
        source: TEMP_SOURCE,
        layout: {
          'icon-image': imageId,
          'icon-size': 1,
          'icon-anchor': 'bottom',
          'icon-offset': [0, 2],
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
      });
      mapFlag.__hgTempPinLayerVersion = TEMP_PIN_LAYER_VERSION;
    } else if (map.getLayer(TEMP_LAYER) && imageId) {
      try {
        map.setLayoutProperty(TEMP_LAYER, 'icon-image', imageId);
        map.setLayoutProperty(TEMP_LAYER, 'icon-anchor', 'bottom');
        map.setLayoutProperty(TEMP_LAYER, 'icon-offset', [0, 2]);
      } catch {
        /* style mid-swap */
      }
    }

    const source = safeGetSource(map, TEMP_SOURCE) as GeoJSONSource | undefined;
    source?.setData({
      type: 'FeatureCollection',
      features: temporaryPin
        ? [
            {
              type: 'Feature',
              properties: {},
              geometry: {
                type: 'Point',
                coordinates: [temporaryPin.longitude, temporaryPin.latitude],
              },
            },
          ]
        : [],
    });
  } catch {
    /* style mid-swap */
  }
}
