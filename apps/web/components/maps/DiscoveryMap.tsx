'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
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
  clearHoverFeature,
  configureStandardBasemapPois,
  ensureHoverLayers,
  ensureInteractionHitLayers,
  featureIdentity,
  getCurrentPositionOnce,
  isAlreadyNearLocation,
  isMapStyleReady,
  LocateUserError,
  MAP_MAX_ZOOM,
  mapLabelsMatch,
  pickClickFeature,
  pickHoverFeature,
  queryGeolocationPermission,
  readLastUserLocation,
  resolveUserLocation,
  safeGetSource,
  safeQueryRenderedFeatures,
  setHoverFeature,
  styleNeedsHitOverlay,
  syncUserLocation,
  writeLastUserLocation,
  writeLocationOptIn,
  zoomForAccuracy,
  type UserLocationState,
} from '@/lib/map-interactions';
import {
  categoryIconImageExpression,
  ensureCategoryMarkerImages,
} from '@/lib/map-category-markers';

const PLACES_SOURCE = 'community-places';
const PLACES_LAYER = 'community-places-circles';
const PLACES_SELECTED_LAYER = 'community-places-selected';
const TEMP_SOURCE = 'temp-pin';
const TEMP_LAYER = 'temp-pin-layer';
const ROUTE_SOURCE = 'collection-routes';
const ROUTE_CASING_LAYER = 'collection-routes-casing';
const ROUTE_DRIVING_LAYER = 'collection-routes-driving';
const ROUTE_WALKING_LAYER = 'collection-routes-walking';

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
};

export type MapProjectionMode = 'globe' | 'mercator';

type DiscoveryMapProps = {
  accessToken: string;
  styleId: MapStyleId;
  /** 3D globe vs flat map — user-toggleable. */
  projection?: MapProjectionMode;
  markers?: MapMarker[];
  selectedMarkerId?: string | null;
  temporaryPin?: Coordinates | null;
  /** Ordered collection path segments (driving solid / walking dashed). */
  routeSegments?: CollectionRouteSegment[];
  className?: string;
  onViewportChange?: (viewport: MapViewport) => void;
  onBackgroundClick?: (payload: {
    coordinates: Coordinates;
    featureName?: string | null;
  }) => void;
  /** Debounced empty-map hover — used to warm reverse-geocode before click. */
  onSpotHover?: (payload: {
    coordinates: Coordinates;
    featureName?: string | null;
  } | null) => void;
  onMarkerClick?: (markerId: string) => void;
  /** Community place marker hover — `null` when the pointer leaves markers. */
  onMarkerHover?: (markerId: string | null) => void;
  /** Fires continuously while the camera moves (pan/zoom/rotate). */
  onCameraMove?: () => void;
};

function markersToGeoJSON(markers: MapMarker[]) {
  return {
    type: 'FeatureCollection' as const,
    features: markers.map((marker) => ({
      type: 'Feature' as const,
      id: marker.id,
      properties: {
        id: marker.id,
        selected: Boolean(marker.selected),
        label: marker.label ?? '',
        categorySlug: marker.categorySlug ?? '',
        draft: marker.status === 'draft' ? 1 : 0,
      },
      geometry: {
        type: 'Point' as const,
        coordinates: [marker.coordinates.longitude, marker.coordinates.latitude],
      },
    })),
  };
}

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
): void {
  ensurePlacesLayers(map);
  const source = safeGetSource(map, PLACES_SOURCE) as GeoJSONSource | undefined;
  source?.setData(
    markersToGeoJSON(
      markers.map((marker) => ({
        ...marker,
        selected: marker.id === selectedMarkerId,
      })),
    ),
  );
  if (map.getLayer(PLACES_LAYER)) {
    map.setFilter(PLACES_LAYER, [
      'all',
      ['!', ['has', 'point_count']],
      ['!=', ['get', 'id'], selectedMarkerId ?? ''],
    ]);
  }
  if (map.getLayer(PLACES_SELECTED_LAYER)) {
    map.setFilter(PLACES_SELECTED_LAYER, [
      'all',
      ['!', ['has', 'point_count']],
      ['==', ['get', 'id'], selectedMarkerId ?? ''],
    ]);
  }
}

export const DiscoveryMap = forwardRef<DiscoveryMapHandle, DiscoveryMapProps>(function DiscoveryMap(
  {
    accessToken,
    styleId,
    projection = 'globe',
    markers = [],
    selectedMarkerId = null,
    temporaryPin = null,
    routeSegments = [],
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
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const dragMovedRef = useRef(false);
  /** True after the user pans/zooms — blocks late GPS auto-recenter on reload. */
  const userMovedCameraRef = useRef(false);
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
  const temporaryPinRef = useRef(temporaryPin);
  const routeSegmentsRef = useRef(routeSegments);
  const styleIdRef = useRef(styleId);
  const projectionRef = useRef(projection);
  const [ready, setReady] = useState(false);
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

  useEffect(() => {
    markersRef.current = markers;
    selectedMarkerIdRef.current = selectedMarkerId;
    temporaryPinRef.current = temporaryPin;
    routeSegmentsRef.current = routeSegments;
    styleIdRef.current = styleId;
    projectionRef.current = projection;
  }, [markers, selectedMarkerId, temporaryPin, routeSegments, styleId, projection]);

  useImperativeHandle(ref, () => ({
    flyTo: (center, zoomOrOptions = 12) => {
      const map = mapRef.current;
      if (!map) return;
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
      mapRef.current?.flyTo({
        center: [WORLD_CAMERA.center.longitude, WORLD_CAMERA.center.latitude],
        zoom: WORLD_CAMERA.zoom,
        essential: true,
      });
    },
    fitBounds: (points, options) => {
      const map = mapRef.current;
      const first = points[0];
      if (!map || !first) return;
      if (points.length === 1) {
        map.flyTo({
          center: [first.longitude, first.latitude],
          zoom: Math.min(options?.maxZoom ?? 14, 15),
          duration: options?.duration ?? 1000,
          padding: options?.padding,
          essential: true,
        });
        return;
      }
      let minLng = first.longitude;
      let maxLng = first.longitude;
      let minLat = first.latitude;
      let maxLat = first.latitude;
      for (const point of points) {
        minLng = Math.min(minLng, point.longitude);
        maxLng = Math.max(maxLng, point.longitude);
        minLat = Math.min(minLat, point.latitude);
        maxLat = Math.max(maxLat, point.latitude);
      }
      map.fitBounds(
        [
          [minLng, minLat],
          [maxLng, maxLat],
        ],
        {
          padding: options?.padding ?? { top: 80, bottom: 80, left: 48, right: 48 },
          maxZoom: options?.maxZoom ?? 14,
          duration: options?.duration ?? 1100,
          essential: true,
        },
      );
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
          pendingLocationRef.current = next;
          return;
        }

        syncUserLocation(map, next, styleIdRef.current);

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

        userMovedCameraRef.current = false;

        // Prefer last known location so reload opens locally instead of the world globe.
        const cachedLocation = readLastUserLocation();
        if (cachedLocation) {
          userLocationRef.current = cachedLocation;
        }
        const initialCenter = cachedLocation?.coordinates ?? WORLD_CAMERA.center;
        const initialZoom = cachedLocation
          ? zoomForAccuracy(cachedLocation.accuracyMeters, 14)
          : WORLD_CAMERA.zoom;

        const map = new mapboxgl.Map({
          container: containerRef.current,
          style: config.styles[styleId].styleUri,
          center: [initialCenter.longitude, initialCenter.latitude],
          zoom: initialZoom,
          maxZoom: MAP_MAX_ZOOM,
          attributionControl: true,
          projection: projectionRef.current,
        });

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
          ensureHoverLayers(map, styleIdRef.current);
          clearHoverFeature(map);
          hoverIdRef.current = null;
          void syncPlaces(map, markersRef.current, selectedMarkerIdRef.current);
          syncTempPin(map, temporaryPinRef.current);
          syncRouteSegments(map, routeSegmentsRef.current, styleIdRef.current);
          syncUserLocation(map, userLocationRef.current, styleIdRef.current);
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

        const markReady = () => {
          if (!cancelled) {
            resizeMap?.();
            reinstallOverlayLayers();
            // Apply any location captured before the map finished loading.
            if (pendingLocationRef.current) {
              const pending = pendingLocationRef.current;
              syncUserLocation(map, pending, styleIdRef.current);
              userLocationRef.current = pending;
              pendingLocationRef.current = null;
              // If the user already dragged away, only update the blue dot — never yank the camera.
              if (!userMovedCameraRef.current) {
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
          }
        };
        map.once('load', markReady);
        map.once('style.load', markReady);
        map.once('idle', markReady);
        if (map.loaded()) markReady();

        map.on('error', (event) => {
          if (!cancelled) {
            setError(event.error?.message ?? 'Map failed to load');
          }
        });

        const noteUserCameraMove = (event?: { originalEvent?: Event }) => {
          if (event?.originalEvent) userMovedCameraRef.current = true;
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

        map.on('moveend', () => {
          emitMapViewport(map, onViewportChangeRef.current);
        });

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
                  onPlaceIcon = dx * dx + dy * dy <= 22 * 22;
                } catch {
                  onPlaceIcon = false;
                }
              }

              const hoverPoi = !isCluster
                ? pickClickFeature(map, event.point, styleIdRef.current)
                : null;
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

            const feature = pickHoverFeature(map, event.point, styleIdRef.current);
            if (!feature) {
              if (hoverIdRef.current) {
                clearHoverFeature(map);
                hoverIdRef.current = null;
              }
              map.getCanvas().style.cursor = '';
              return;
            }

            const identity = featureIdentity(feature);
            if (identity !== hoverIdRef.current) {
              setHoverFeature(map, feature, styleIdRef.current);
              hoverIdRef.current = identity;
            }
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

          const PLACE_ICON_HIT_PX = 22;
          const onPlaceIcon = placeScreenDist <= PLACE_ICON_HIT_PX * PLACE_ICON_HIT_PX;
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
          });
        });

        mapRef.current = map;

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
            // Late GPS after reload must not override a camera the user already chose.
            if (!userMovedCameraRef.current) {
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
          setError(err instanceof Error ? err.message : 'Failed to initialize map');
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
      mapRef.current?.remove();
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

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const config = createMapProviderConfig(accessToken);
    const center = map.getCenter();
    const zoom = map.getZoom();
    const bearing = map.getBearing();
    const pitch = map.getPitch();

    map.setStyle(config.styles[styleId].styleUri);
    map.once('style.load', () => {
      map.jumpTo({ center, zoom, bearing, pitch });
      map.setProjection(projectionRef.current);
      ensureInteractionHitLayers(map, styleId);
      ensureHoverLayers(map, styleId);
      // Satellite/Standard sometimes finish slot wiring after the first style.load —
      // re-ensure hit layers once the map goes idle so POI/building picks work.
      map.once('idle', () => {
        ensureInteractionHitLayers(map, styleId);
        ensureHoverLayers(map, styleId);
      });
      clearHoverFeature(map);
      hoverIdRef.current = null;
      void syncPlaces(map, markersRef.current, selectedMarkerIdRef.current);
      syncTempPin(map, temporaryPinRef.current);
      syncRouteSegments(map, routeSegmentsRef.current, styleId);
      syncUserLocation(map, userLocationRef.current, styleId);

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
    });
  }, [styleId, accessToken, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const apply = () => {
      void syncPlaces(map, markers, selectedMarkerId);
    };
    if (isMapStyleReady(map)) apply();
    else map.once('style.load', apply);
  }, [markers, selectedMarkerId, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const apply = () => syncTempPin(map, temporaryPin);
    if (isMapStyleReady(map)) apply();
    else map.once('style.load', apply);
  }, [temporaryPin, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const apply = () => syncRouteSegments(map, routeSegments, styleId);
    if (isMapStyleReady(map)) apply();
    else map.once('style.load', apply);
  }, [routeSegments, styleId, ready]);

  return (
    <div className={className ?? 'relative h-full w-full'}>
      <div
        ref={containerRef}
        className="absolute inset-0 h-full w-full"
        role="application"
        aria-label="Map"
      />
      {!ready && !error ? (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[var(--color-surface-soft)] text-sm text-[var(--color-muted)]">
          Loading map…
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

function ensurePlacesLayers(map: MapboxMap) {
  if (!isMapStyleReady(map)) return;

  try {
    if (!safeGetSource(map, PLACES_SOURCE)) {
      map.addSource(PLACES_SOURCE, {
        type: 'geojson',
        data: markersToGeoJSON([]),
        cluster: true,
        clusterMaxZoom: 12,
        clusterRadius: 42,
      });
    }

    if (!map.getLayer('community-places-clusters')) {
      map.addLayer({
        id: 'community-places-clusters',
        type: 'circle',
        source: PLACES_SOURCE,
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#174C3C',
          'circle-radius': ['step', ['get', 'point_count'], 16, 10, 20, 50, 26],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#FFFFFF',
        },
      });
      map.addLayer({
        id: 'community-places-cluster-count',
        type: 'symbol',
        source: PLACES_SOURCE,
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
        filter: ['!', ['has', 'point_count']],
        layout: {
          'icon-image': categoryIconImageExpression(false) as never,
          'icon-size': 0.9,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: {
          'icon-opacity': draftOpacity,
        },
      });
    } else {
      try {
        map.setPaintProperty(PLACES_LAYER, 'icon-opacity', draftOpacity);
      } catch {
        /* style mid-swap */
      }
    }

    if (!map.getLayer(PLACES_SELECTED_LAYER)) {
      map.addLayer({
        id: PLACES_SELECTED_LAYER,
        type: 'symbol',
        source: PLACES_SOURCE,
        filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'id'], '']],
        layout: {
          'icon-image': categoryIconImageExpression(true) as never,
          'icon-size': 1.1,
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        },
        paint: {
          'icon-opacity': draftOpacity,
        },
      });
    } else {
      try {
        map.setPaintProperty(PLACES_SELECTED_LAYER, 'icon-opacity', draftOpacity);
      } catch {
        /* style mid-swap */
      }
    }

    const mapWithFlag = map as MapboxMap & { __hgClusterClickBound?: boolean };
    if (!mapWithFlag.__hgClusterClickBound) {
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
  } catch {
    /* style mid-swap */
  }
}

async function syncPlaces(map: MapboxMap, markers: MapMarker[], selectedMarkerId: string | null) {
  if (!isMapStyleReady(map)) return;
  // Paint GeoJSON immediately so cached markers are not blocked on SVG→Image registration.
  applyPlacesData(map, markers, selectedMarkerId);
  try {
    await ensureCategoryMarkerImages(map);
  } catch {
    /* icons optional — symbols appear once images register */
  }
  if (!isMapStyleReady(map)) return;
  // Re-apply in case style swapped while images were loading.
  applyPlacesData(map, markers, selectedMarkerId);
}

function routesToGeoJSON(segments: CollectionRouteSegment[]) {
  return {
    type: 'FeatureCollection' as const,
    features: segments.map((segment, index) => ({
      type: 'Feature' as const,
      id: index,
      properties: { mode: segment.mode },
      geometry: {
        type: 'LineString' as const,
        coordinates: segment.coordinates,
      },
    })),
  };
}

function ensureRouteLayers(map: MapboxMap, styleId: MapStyleId) {
  if (!isMapStyleReady(map)) return;
  try {
    if (!safeGetSource(map, ROUTE_SOURCE)) {
      map.addSource(ROUTE_SOURCE, {
        type: 'geojson',
        data: routesToGeoJSON([]),
      });
    }

    // Mapbox Standard requires a slot; beforeId breaks addLayer there.
    const slot = styleNeedsHitOverlay(styleId) ? 'middle' : undefined;
    const beforeId =
      !slot && map.getLayer(PLACES_LAYER) ? PLACES_LAYER : undefined;

    const addRouteLayer = (definition: Record<string, unknown> & { id: string }) => {
      if (map.getLayer(definition.id)) return;
      const withSlot = slot ? { ...definition, slot } : definition;
      if (beforeId) {
        map.addLayer(withSlot as Parameters<MapboxMap['addLayer']>[0], beforeId);
      } else {
        map.addLayer(withSlot as Parameters<MapboxMap['addLayer']>[0]);
      }
    };

    addRouteLayer({
      id: ROUTE_CASING_LAYER,
      type: 'line',
      source: ROUTE_SOURCE,
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#0f2f26',
        'line-width': 7,
        'line-opacity': 0.55,
      },
    });

    addRouteLayer({
      id: ROUTE_DRIVING_LAYER,
      type: 'line',
      source: ROUTE_SOURCE,
      filter: ['==', ['get', 'mode'], 'driving'],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#A8D96C',
        'line-width': 4.5,
        'line-opacity': 0.95,
      },
    });

    addRouteLayer({
      id: ROUTE_WALKING_LAYER,
      type: 'line',
      source: ROUTE_SOURCE,
      filter: ['==', ['get', 'mode'], 'walking'],
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#A8D96C',
        'line-width': 4.5,
        'line-opacity': 0.95,
        'line-dasharray': [1.4, 1.8],
      },
    });
  } catch {
    /* style mid-swap */
  }
}

function syncRouteSegments(
  map: MapboxMap,
  segments: CollectionRouteSegment[],
  styleId: MapStyleId,
) {
  if (!isMapStyleReady(map)) return;
  ensureRouteLayers(map, styleId);
  const source = safeGetSource(map, ROUTE_SOURCE) as GeoJSONSource | undefined;
  source?.setData(routesToGeoJSON(segments));
}

function syncTempPin(map: MapboxMap, temporaryPin: Coordinates | null) {
  if (!isMapStyleReady(map)) return;
  try {
    if (!safeGetSource(map, TEMP_SOURCE)) {
      map.addSource(TEMP_SOURCE, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }
    if (!map.getLayer(TEMP_LAYER)) {
      map.addLayer({
        id: TEMP_LAYER,
        type: 'circle',
        source: TEMP_SOURCE,
        paint: {
          'circle-color': '#A8D96C',
          'circle-radius': 9,
          'circle-stroke-width': 3,
          'circle-stroke-color': '#174C3C',
        },
      });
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
