'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type {
  GeoJSONSource,
  Map as MapboxMap,
  MapLayerMouseEvent,
  MapMouseEvent,
} from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { createMapProviderConfig, WORLD_CAMERA } from '@hiddengems/api/mapbox';
import type { Coordinates, MapMarker, MapStyleId, MapViewport } from '@hiddengems/types';
import {
  clearHoverFeature,
  ensureHoverLayers,
  ensureInteractionHitLayers,
  featureIdentity,
  getCurrentPositionOnce,
  isAlreadyNearLocation,
  isOwnMapLayer,
  LocateUserError,
  pickHoverFeature,
  queryGeolocationPermission,
  readLocationOptIn,
  setHoverFeature,
  syncUserLocation,
  writeLocationOptIn,
  zoomForAccuracy,
  type UserLocationState,
} from '@/lib/map-interactions';

const PLACES_SOURCE = 'community-places';
const PLACES_LAYER = 'community-places-circles';
const PLACES_SELECTED_LAYER = 'community-places-selected';
const TEMP_SOURCE = 'temp-pin';
const TEMP_LAYER = 'temp-pin-layer';

export type DiscoveryMapHandle = {
  flyTo: (center: Coordinates, zoom?: number) => void;
  fitWorld: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetNorth: () => void;
  locateUser: () => Promise<void>;
  getCenter: () => Coordinates | null;
  getZoom: () => number | null;
  getUserLocation: () => UserLocationState | null;
};

type DiscoveryMapProps = {
  accessToken: string;
  styleId: MapStyleId;
  markers?: MapMarker[];
  selectedMarkerId?: string | null;
  temporaryPin?: Coordinates | null;
  className?: string;
  onViewportChange?: (viewport: MapViewport) => void;
  onBackgroundClick?: (payload: {
    coordinates: Coordinates;
    featureName?: string | null;
  }) => void;
  onMarkerClick?: (markerId: string) => void;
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
      },
      geometry: {
        type: 'Point' as const,
        coordinates: [marker.coordinates.longitude, marker.coordinates.latitude],
      },
    })),
  };
}

export const DiscoveryMap = forwardRef<DiscoveryMapHandle, DiscoveryMapProps>(function DiscoveryMap(
  {
    accessToken,
    styleId,
    markers = [],
    selectedMarkerId = null,
    temporaryPin = null,
    className,
    onViewportChange,
    onBackgroundClick,
    onMarkerClick,
  },
  ref,
) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const dragMovedRef = useRef(false);
  const onViewportChangeRef = useRef(onViewportChange);
  const onBackgroundClickRef = useRef(onBackgroundClick);
  const onMarkerClickRef = useRef(onMarkerClick);
  const userLocationRef = useRef<UserLocationState | null>(null);
  const hoverIdRef = useRef<string | null>(null);
  const hoverRafRef = useRef<number | null>(null);
  const markersRef = useRef(markers);
  const selectedMarkerIdRef = useRef(selectedMarkerId);
  const temporaryPinRef = useRef(temporaryPin);
  const styleIdRef = useRef(styleId);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onViewportChangeRef.current = onViewportChange;
    onBackgroundClickRef.current = onBackgroundClick;
    onMarkerClickRef.current = onMarkerClick;
  }, [onViewportChange, onBackgroundClick, onMarkerClick]);

  useEffect(() => {
    markersRef.current = markers;
    selectedMarkerIdRef.current = selectedMarkerId;
    temporaryPinRef.current = temporaryPin;
    styleIdRef.current = styleId;
  }, [markers, selectedMarkerId, temporaryPin, styleId]);

  useImperativeHandle(ref, () => ({
    flyTo: (center, zoom = 12) => {
      mapRef.current?.flyTo({
        center: [center.longitude, center.latitude],
        zoom,
        essential: true,
      });
    },
    fitWorld: () => {
      mapRef.current?.flyTo({
        center: [WORLD_CAMERA.center.longitude, WORLD_CAMERA.center.latitude],
        zoom: WORLD_CAMERA.zoom,
        essential: true,
      });
    },
    zoomIn: () => mapRef.current?.zoomIn(),
    zoomOut: () => mapRef.current?.zoomOut(),
    resetNorth: () => mapRef.current?.easeTo({ bearing: 0, pitch: 0 }),
    locateUser: async () => {
      const map = mapRef.current;
      if (!map) throw new LocateUserError('unavailable', 'Map not ready');

      try {
        const position = await getCurrentPositionOnce();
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
        syncUserLocation(map, next);

        const center = map.getCenter();
        const currentZoom = map.getZoom();
        const alreadyNear = isAlreadyNearLocation(
          { latitude: center.lat, longitude: center.lng },
          next.coordinates,
          currentZoom,
        );

        if (!alreadyNear) {
          map.flyTo({
            center: [next.coordinates.longitude, next.coordinates.latitude],
            zoom: zoomForAccuracy(next.accuracyMeters, currentZoom),
            essential: true,
          });
        }
      } catch (err) {
        if (err instanceof LocateUserError) throw err;
        throw new LocateUserError('unknown', err instanceof Error ? err.message : 'Locate failed');
      }
    },
    getCenter: () => {
      const center = mapRef.current?.getCenter();
      return center ? { latitude: center.lat, longitude: center.lng } : null;
    },
    getZoom: () => mapRef.current?.getZoom() ?? null,
    getUserLocation: () => userLocationRef.current,
  }));

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let cancelled = false;

    async function init() {
      try {
        const mapboxgl = (await import('mapbox-gl')).default;
        if (cancelled || !containerRef.current) return;

        mapboxgl.workerUrl = '/mapbox-gl-csp-worker.js';
        const config = createMapProviderConfig(accessToken);
        mapboxgl.accessToken = config.accessToken;

        const map = new mapboxgl.Map({
          container: containerRef.current,
          style: config.styles[styleId].styleUri,
          center: [WORLD_CAMERA.center.longitude, WORLD_CAMERA.center.latitude],
          zoom: WORLD_CAMERA.zoom,
          attributionControl: true,
        });

        const reinstallOverlayLayers = () => {
          // Hit overlays (Standard/Satellite) → hover → markers → user location.
          ensureInteractionHitLayers(map, styleIdRef.current);
          ensureHoverLayers(map);
          clearHoverFeature(map);
          hoverIdRef.current = null;
          syncPlaces(map, markersRef.current, selectedMarkerIdRef.current);
          syncTempPin(map, temporaryPinRef.current);
          syncUserLocation(map, userLocationRef.current);
          if (styleIdRef.current === 'outdoors' && config.styles.outdoors.terrainExaggeration) {
            if (!map.getSource('mapbox-dem')) {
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
            reinstallOverlayLayers();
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

        map.on('dragstart', () => {
          dragMovedRef.current = false;
        });
        map.on('drag', () => {
          dragMovedRef.current = true;
        });

        map.on('moveend', () => {
          const bounds = map.getBounds();
          const center = map.getCenter();
          if (!bounds || !onViewportChangeRef.current) return;
          onViewportChangeRef.current({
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
        });

        map.on('mousemove', (event: MapMouseEvent) => {
          if (hoverRafRef.current != null) cancelAnimationFrame(hoverRafRef.current);
          hoverRafRef.current = requestAnimationFrame(() => {
            hoverRafRef.current = null;
            if (!map.isStyleLoaded()) return;

            const placeHits = map.queryRenderedFeatures(event.point, {
              layers: [PLACES_LAYER, PLACES_SELECTED_LAYER, 'community-places-clusters'].filter(
                (layer) => map.getLayer(layer),
              ),
            });
            if (placeHits.length > 0) {
              if (hoverIdRef.current) {
                clearHoverFeature(map);
                hoverIdRef.current = null;
              }
              map.getCanvas().style.cursor = 'pointer';
              return;
            }

            const tempHits = map.getLayer(TEMP_LAYER)
              ? map.queryRenderedFeatures(event.point, { layers: [TEMP_LAYER] })
              : [];
            if (tempHits.length > 0) {
              if (hoverIdRef.current) {
                clearHoverFeature(map);
                hoverIdRef.current = null;
              }
              map.getCanvas().style.cursor = 'pointer';
              return;
            }

            // Touch / coarse pointers: skip continuous hover simulation.
            if (window.matchMedia('(hover: none)').matches) {
              map.getCanvas().style.cursor = '';
              return;
            }

            const feature = pickHoverFeature(map, event.point);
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
              setHoverFeature(map, feature);
              hoverIdRef.current = identity;
            }
            map.getCanvas().style.cursor = 'pointer';
          });
        });

        map.on('mouseout', () => {
          if (hoverIdRef.current) {
            clearHoverFeature(map);
            hoverIdRef.current = null;
          }
          map.getCanvas().style.cursor = '';
        });

        map.on('click', (event: MapMouseEvent) => {
          if (dragMovedRef.current) {
            dragMovedRef.current = false;
            return;
          }

          const features = map.queryRenderedFeatures(event.point, {
            layers: [PLACES_LAYER, PLACES_SELECTED_LAYER].filter((layer) => map.getLayer(layer)),
          }) as Array<{ properties?: Record<string, unknown> }>;
          const placeId = features[0]?.properties?.id as string | undefined;
          if (placeId) {
            onMarkerClickRef.current?.(placeId);
            return;
          }

          const named = (
            map.queryRenderedFeatures(event.point) as Array<{
              layer?: { id?: string };
              properties?: Record<string, unknown>;
            }>
          ).find((feature) => {
            if (isOwnMapLayer(feature.layer?.id)) return false;
            const name = feature.properties?.name ?? feature.properties?.Name;
            return typeof name === 'string' && name.length > 0;
          });

          const featureNameValue = named?.properties?.name ?? named?.properties?.Name;

          onBackgroundClickRef.current?.({
            coordinates: {
              latitude: event.lngLat.lat,
              longitude: event.lngLat.lng,
            },
            featureName: typeof featureNameValue === 'string' ? featureNameValue : null,
          });
        });

        mapRef.current = map;

        // Restore location indicator only if user previously opted in and permission is granted.
        void (async () => {
          if (!readLocationOptIn()) return;
          const permission = await queryGeolocationPermission();
          if (permission === 'denied') return;
          if (permission === 'prompt') return;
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
            syncUserLocation(mapRef.current, next);
          } catch {
            /* silent restore failure — user can tap Locate Me again */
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
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // styleId changes are handled in a dedicated effect to preserve camera
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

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
      ensureInteractionHitLayers(map, styleId);
      ensureHoverLayers(map);
      clearHoverFeature(map);
      hoverIdRef.current = null;
      syncPlaces(map, markersRef.current, selectedMarkerIdRef.current);
      syncTempPin(map, temporaryPinRef.current);
      syncUserLocation(map, userLocationRef.current);

      if (styleId === 'outdoors' && config.styles.outdoors.terrainExaggeration) {
        if (!map.getSource('mapbox-dem')) {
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
    const apply = () => syncPlaces(map, markers, selectedMarkerId);
    if (map.isStyleLoaded()) apply();
    else map.once('style.load', apply);
  }, [markers, selectedMarkerId, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const apply = () => syncTempPin(map, temporaryPin);
    if (map.isStyleLoaded()) apply();
    else map.once('style.load', apply);
  }, [temporaryPin, ready]);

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
  if (!map.getSource(PLACES_SOURCE)) {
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

  if (!map.getLayer(PLACES_LAYER)) {
    map.addLayer({
      id: PLACES_LAYER,
      type: 'circle',
      source: PLACES_SOURCE,
      filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-color': '#242820',
        'circle-radius': 7,
        'circle-stroke-width': 2,
        'circle-stroke-color': '#FFFFFF',
      },
    });
  }

  if (!map.getLayer(PLACES_SELECTED_LAYER)) {
    map.addLayer({
      id: PLACES_SELECTED_LAYER,
      type: 'circle',
      source: PLACES_SOURCE,
      filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'id'], '']],
      paint: {
        'circle-color': '#174C3C',
        'circle-radius': 10,
        'circle-stroke-width': 3,
        'circle-stroke-color': '#A8D96C',
      },
    });
  }

  const mapWithFlag = map as MapboxMap & { __hgClusterClickBound?: boolean };
  if (!mapWithFlag.__hgClusterClickBound) {
    mapWithFlag.__hgClusterClickBound = true;
    map.on('click', 'community-places-clusters', (event: MapLayerMouseEvent) => {
      const features = map.queryRenderedFeatures(event.point, {
        layers: ['community-places-clusters'],
      }) as Array<{
        properties?: Record<string, unknown>;
        geometry?: { type?: string; coordinates?: [number, number] };
      }>;
      const clusterId = features[0]?.properties?.cluster_id;
      const source = map.getSource(PLACES_SOURCE) as GeoJSONSource | undefined;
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
}

function syncPlaces(map: MapboxMap, markers: MapMarker[], selectedMarkerId: string | null) {
  ensurePlacesLayers(map);
  const source = map.getSource(PLACES_SOURCE) as GeoJSONSource | undefined;
  source?.setData(
    markersToGeoJSON(
      markers.map((marker) => ({
        ...marker,
        selected: marker.id === selectedMarkerId,
      })),
    ),
  );
  if (map.getLayer(PLACES_SELECTED_LAYER)) {
    map.setFilter(PLACES_SELECTED_LAYER, [
      'all',
      ['!', ['has', 'point_count']],
      ['==', ['get', 'id'], selectedMarkerId ?? ''],
    ]);
  }
}

function syncTempPin(map: MapboxMap, temporaryPin: Coordinates | null) {
  if (!map.getSource(TEMP_SOURCE)) {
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

  const source = map.getSource(TEMP_SOURCE) as GeoJSONSource | undefined;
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
}
