'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as Popover from '@radix-ui/react-popover';
import {
  Crosshair,
  Layers,
  Map as MapIcon,
  Minus,
  Moon,
  Mountain,
  Plus,
  Satellite,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import type mapboxgl from 'mapbox-gl';
import type {
  GeoJSONSource,
  LngLatBoundsLike,
  Map as MapboxMap,
  Marker as MapboxMarker,
} from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import {
  createMapProviderConfig,
  DEFAULT_MAPBOX_STYLES,
  type RouteTravelMode,
} from '@hiddengems/api/mapbox';
import { colors } from '@hiddengems/design-tokens';
import type { Coordinates, MapStyleId } from '@hiddengems/types';
import { Button } from '@/components/ui/button';
import { useAppChrome } from '@/components/providers/AppProviders';
import { routeColorsForAppTheme } from '@/lib/map-interactions';
import {
  readMapStylePreference,
  writeMapStylePreference,
} from '@/lib/map-preferences';
import { cn } from '@/lib/utils';

/** Matches the old static Mapbox pin (`pin-s+174C3C`). */
const PIN_COLOR = colors.primary;
const ROUTE_SOURCE = 'place-detail-route';
const ROUTE_CASING = 'place-detail-route-casing';
const ROUTE_LINE = 'place-detail-route-line';
const WALKING_DASH: [number, number] = [1.35, 1.55];
const WALKING_WIDTH = 3.25;
const WALKING_OPACITY = 0.9;
const WALKING_CASING_WIDTH = 5;
const WALKING_CASING_OPACITY = 0.28;

const STYLE_PREVIEWS: Record<
  MapStyleId,
  { icon: LucideIcon; tileClass: string; iconClass: string }
> = {
  standard: {
    icon: MapIcon,
    tileClass: 'bg-[linear-gradient(145deg,#d7e6d4_0%,#9fbf9a_48%,#6f8f7a_100%)]',
    iconClass: 'text-[#1f3b2d]',
  },
  satellite: {
    icon: Satellite,
    tileClass: 'bg-[linear-gradient(145deg,#1b2a38_0%,#3d5a40_42%,#8a7a4a_100%)]',
    iconClass: 'text-white',
  },
  outdoors: {
    icon: Mountain,
    tileClass: 'bg-[linear-gradient(145deg,#cfe8c4_0%,#7fae6e_45%,#4f7a4a_100%)]',
    iconClass: 'text-[#243d24]',
  },
  light: {
    icon: Sun,
    tileClass: 'bg-[linear-gradient(145deg,#f7f4ef_0%,#e7e2d8_55%,#d5d0c6_100%)]',
    iconClass: 'text-[#5c574e]',
  },
  dark: {
    icon: Moon,
    tileClass: 'bg-[linear-gradient(145deg,#2a2e33_0%,#1a1d21_55%,#0f1114_100%)]',
    iconClass: 'text-[#d7dde5]',
  },
};

type PlaceDetailMapProps = {
  accessToken: string;
  coordinates: Coordinates;
  placeName: string;
  className?: string;
  /** Route polyline while directions are active. */
  routeCoordinates?: Array<[number, number]> | null;
  routeMode?: RouteTravelMode;
  userLocation?: Coordinates | null;
  /** Keep camera locked on the live user position. */
  followUser?: boolean;
  navigating?: boolean;
};

function createClassicPinElement(placeName: string): HTMLDivElement {
  const root = document.createElement('div');
  root.setAttribute('aria-label', placeName);
  root.style.cssText =
    'width:28px;height:36px;cursor:default;filter:drop-shadow(0 2px 4px rgba(0,0,0,.35));';
  root.innerHTML = `
    <svg width="28" height="36" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M14 0C6.268 0 0 6.268 0 14c0 9.625 12.25 21.438 12.77 21.93a1.75 1.75 0 0 0 2.46 0C15.75 35.438 28 23.625 28 14 28 6.268 21.732 0 14 0Z" fill="${PIN_COLOR}"/>
      <circle cx="14" cy="14" r="5.5" fill="#FFFFFF"/>
    </svg>
  `;
  return root;
}

function createUserDotElement(): HTMLDivElement {
  const root = document.createElement('div');
  root.setAttribute('aria-hidden', 'true');
  root.style.cssText =
    'width:18px;height:18px;border-radius:999px;background:#2B6CB0;border:3px solid #fff;box-shadow:0 0 0 6px rgba(43,108,176,.25),0 2px 6px rgba(0,0,0,.35);';
  return root;
}

function routeGeoJSON(coordinates: Array<[number, number]> | null | undefined) {
  return {
    type: 'FeatureCollection' as const,
    features:
      coordinates && coordinates.length >= 2
        ? [
            {
              type: 'Feature' as const,
              properties: {},
              geometry: {
                type: 'LineString' as const,
                coordinates,
              },
            },
          ]
        : [],
  };
}

function syncRouteLayers(
  map: MapboxMap,
  styleId: MapStyleId,
  theme: 'light' | 'dark',
  coordinates: Array<[number, number]> | null | undefined,
  mode: RouteTravelMode,
) {
  try {
    if (!map.getSource(ROUTE_SOURCE)) {
      map.addSource(ROUTE_SOURCE, {
        type: 'geojson',
        data: routeGeoJSON(null),
      });
    }

    // Globe/Standard drapes line layers under basemap unless elevated via z-offset.
    // Prefer `top` slot on Standard/Satellite so strokes sit with other overlays.
    const slot = styleId === 'standard' || styleId === 'satellite' ? 'top' : undefined;
    const add = (definition: Record<string, unknown> & { id: string }) => {
      if (map.getLayer(definition.id)) return;
      map.addLayer(definition as Parameters<MapboxMap['addLayer']>[0]);
    };

    const { line: lineColor, casing: casingColor } = routeColorsForAppTheme(theme);
    const walking = mode === 'walking';
    const dash = walking ? WALKING_DASH : ([1, 0] as [number, number]);
    const layout = {
      'line-cap': 'round' as const,
      'line-join': 'round' as const,
      'line-elevation-reference': 'ground' as const,
      'line-z-offset': 5,
    };
    const slotProp = slot ? { slot } : {};

    add({
      id: ROUTE_CASING,
      type: 'line',
      source: ROUTE_SOURCE,
      ...slotProp,
      layout,
      paint: {
        'line-color': casingColor,
        'line-width': walking ? WALKING_CASING_WIDTH : 7,
        'line-opacity': walking ? WALKING_CASING_OPACITY : 0.35,
        'line-emissive-strength': 0.6,
        ...(walking ? { 'line-dasharray': WALKING_DASH } : {}),
      },
    });

    add({
      id: ROUTE_LINE,
      type: 'line',
      source: ROUTE_SOURCE,
      ...slotProp,
      layout,
      paint: {
        'line-color': lineColor,
        'line-width': walking ? WALKING_WIDTH : 4,
        'line-opacity': walking ? WALKING_OPACITY : 0.92,
        'line-emissive-strength': 0.8,
        ...(walking ? { 'line-dasharray': WALKING_DASH } : {}),
      },
    });

    if (map.getLayer(ROUTE_LINE)) {
      map.setPaintProperty(ROUTE_LINE, 'line-color', lineColor);
      map.setPaintProperty(ROUTE_LINE, 'line-width', walking ? WALKING_WIDTH : 4);
      map.setPaintProperty(ROUTE_LINE, 'line-opacity', walking ? WALKING_OPACITY : 0.92);
      map.setPaintProperty(ROUTE_LINE, 'line-dasharray', dash);
      map.setLayoutProperty(ROUTE_LINE, 'line-cap', 'round');
    }
    if (map.getLayer(ROUTE_CASING)) {
      map.setPaintProperty(ROUTE_CASING, 'line-color', casingColor);
      map.setPaintProperty(ROUTE_CASING, 'line-width', walking ? WALKING_CASING_WIDTH : 7);
      map.setPaintProperty(ROUTE_CASING, 'line-opacity', walking ? WALKING_CASING_OPACITY : 0.35);
      map.setPaintProperty(ROUTE_CASING, 'line-dasharray', dash);
      map.setLayoutProperty(ROUTE_CASING, 'line-cap', 'round');
    }

    const source = map.getSource(ROUTE_SOURCE) as GeoJSONSource | undefined;
    source?.setData(routeGeoJSON(coordinates));
  } catch {
    /* style mid-swap */
  }
}

/**
 * Interactive place-detail map: pan, zoom, style switch, and in-app directions overlay.
 */
export function PlaceDetailMap({
  accessToken,
  coordinates,
  placeName,
  className,
  routeCoordinates = null,
  routeMode = 'driving',
  userLocation = null,
  followUser = false,
  navigating = false,
}: PlaceDetailMapProps) {
  const { t } = useTranslation('map');
  const { t: tPlaces } = useTranslation('places');
  const { theme } = useAppChrome();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const markerRef = useRef<MapboxMarker | null>(null);
  const userMarkerRef = useRef<MapboxMarker | null>(null);
  const mapboxglRef = useRef<typeof mapboxgl | null>(null);
  const styleIdRef = useRef<MapStyleId>(readMapStylePreference('outdoors'));
  const themeRef = useRef(theme);
  const coordsRef = useRef(coordinates);
  const routeRef = useRef(routeCoordinates);
  const routeModeRef = useRef(routeMode);

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [styleId, setStyleId] = useState<MapStyleId>(() => readMapStylePreference('outdoors'));
  const [layersOpen, setLayersOpen] = useState(false);

  coordsRef.current = coordinates;
  styleIdRef.current = styleId;
  themeRef.current = theme;
  routeRef.current = routeCoordinates;
  routeModeRef.current = routeMode;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;

    async function init() {
      try {
        const mapboxgl = (await import('mapbox-gl')).default;
        if (cancelled || !containerRef.current) return;
        mapboxglRef.current = mapboxgl;

        mapboxgl.workerUrl = '/mapbox-gl-csp-worker.js';
        const config = createMapProviderConfig(accessToken);
        mapboxgl.accessToken = config.accessToken;

        const map = new mapboxgl.Map({
          container: containerRef.current,
          style: config.styles[styleIdRef.current].styleUri,
          center: [coordinates.longitude, coordinates.latitude],
          zoom: 14.5,
          attributionControl: true,
          cooperativeGestures: true,
        });

        const marker = new mapboxgl.Marker({
          element: createClassicPinElement(placeName),
          anchor: 'bottom',
        })
          .setLngLat([coordinates.longitude, coordinates.latitude])
          .addTo(map);

        markerRef.current = marker;

        const resize = () => {
          try {
            map.resize();
          } catch {
            /* removing */
          }
        };
        resize();
        requestAnimationFrame(resize);

        if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
          resizeObserver = new ResizeObserver(() => resize());
          resizeObserver.observe(containerRef.current);
        }

        const markReady = () => {
          if (cancelled) return;
          resize();
          syncRouteLayers(
            map,
            styleIdRef.current,
            themeRef.current,
            routeRef.current,
            routeModeRef.current,
          );
          setReady(true);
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

        mapRef.current = map;
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to initialize map');
        }
      }
    }

    void init();

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      markerRef.current?.remove();
      markerRef.current = null;
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // Intentionally mount once — coordinate/style updates handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  useEffect(() => {
    markerRef.current?.setLngLat([coordinates.longitude, coordinates.latitude]);
  }, [coordinates.latitude, coordinates.longitude]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    syncRouteLayers(map, styleId, theme, routeCoordinates, routeMode);

    if (routeCoordinates && routeCoordinates.length >= 2 && !followUser) {
      const bounds = routeCoordinates.reduce(
        (acc, [lng, lat]) => {
          acc[0] = Math.min(acc[0], lng);
          acc[1] = Math.min(acc[1], lat);
          acc[2] = Math.max(acc[2], lng);
          acc[3] = Math.max(acc[3], lat);
          return acc;
        },
        [Infinity, Infinity, -Infinity, -Infinity] as [number, number, number, number],
      );
      try {
        map.fitBounds(bounds as LngLatBoundsLike, {
          padding: { top: 56, bottom: 56, left: 48, right: 72 },
          maxZoom: 16,
          duration: 900,
        });
      } catch {
        /* empty */
      }
    }
  }, [routeCoordinates, routeMode, styleId, theme, ready, followUser]);

  useEffect(() => {
    const map = mapRef.current;
    const mapboxgl = mapboxglRef.current;
    if (!map || !ready || !mapboxgl) return;

    if (!userLocation) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }

    if (!userMarkerRef.current) {
      userMarkerRef.current = new mapboxgl.Marker({
        element: createUserDotElement(),
        anchor: 'center',
      })
        .setLngLat([userLocation.longitude, userLocation.latitude])
        .addTo(map);
    } else {
      userMarkerRef.current.setLngLat([userLocation.longitude, userLocation.latitude]);
    }

    if (followUser) {
      map.easeTo({
        center: [userLocation.longitude, userLocation.latitude],
        zoom: Math.max(map.getZoom(), 16),
        duration: 600,
        essential: true,
      });
    }
  }, [userLocation, followUser, ready]);

  const styleBootstrappedRef = useRef(false);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    // Initial map already loads with the default style — only react to user changes.
    if (!styleBootstrappedRef.current) {
      styleBootstrappedRef.current = true;
      return;
    }

    const config = createMapProviderConfig(accessToken);
    map.setStyle(config.styles[styleId].styleUri);

    // DOM Marker survives setStyle; re-assert lng/lat after style settles.
    map.once('style.load', () => {
      markerRef.current?.setLngLat([
        coordsRef.current.longitude,
        coordsRef.current.latitude,
      ]);
      syncRouteLayers(map, styleId, themeRef.current, routeRef.current, routeModeRef.current);
      map.once('idle', () => {
        syncRouteLayers(map, styleId, themeRef.current, routeRef.current, routeModeRef.current);
      });

      if (styleId === 'outdoors' && config.styles.outdoors.terrainExaggeration) {
        try {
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
        } catch {
          /* style mid-swap */
        }
      } else if (map.getTerrain()) {
        map.setTerrain(null);
      }
    });
  }, [styleId, accessToken, ready]);

  function recenter() {
    const map = mapRef.current;
    if (!map) return;
    if (followUser && userLocation) {
      map.flyTo({
        center: [userLocation.longitude, userLocation.latitude],
        zoom: Math.max(map.getZoom(), 16),
        duration: 700,
        essential: true,
      });
      return;
    }
    map.flyTo({
      center: [coordinates.longitude, coordinates.latitude],
      zoom: Math.max(map.getZoom(), 14.5),
      duration: 700,
      essential: true,
    });
  }

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-[var(--radius-xl)] bg-[var(--color-surface)] shadow-[var(--shadow-low)] ring-1 ring-[var(--color-border)]/60',
        className,
      )}
    >
      <div
        ref={containerRef}
        className={cn(
          'w-full',
          navigating
            ? 'aspect-[16/11] min-h-[280px] sm:min-h-[360px]'
            : 'aspect-[21/9] min-h-[220px] sm:min-h-[280px]',
        )}
        role="application"
        aria-label={placeName}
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

      <div className="pointer-events-none absolute top-3 right-3 z-20 flex flex-col items-end gap-2">
        <div className="pointer-events-auto flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('zoomIn')}
            className="cursor-pointer"
            onClick={() => mapRef.current?.zoomIn({ duration: 280 })}
          >
            <Plus className="h-4 w-4" />
          </Button>
          <div className="h-px bg-[var(--color-border)]" />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('zoomOut')}
            className="cursor-pointer"
            onClick={() => mapRef.current?.zoomOut({ duration: 280 })}
          >
            <Minus className="h-4 w-4" />
          </Button>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="icon"
          className="pointer-events-auto cursor-pointer border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]"
          aria-label={tPlaces('recenterMap')}
          title={tPlaces('recenterMap')}
          onClick={recenter}
        >
          <Crosshair className="h-4 w-4" />
        </Button>

        <Popover.Root open={layersOpen} onOpenChange={setLayersOpen}>
          <Popover.Trigger asChild>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className="pointer-events-auto cursor-pointer border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]"
              aria-label={t('layers')}
            >
              <Layers className="h-4 w-4" />
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              side="left"
              align="start"
              sideOffset={10}
              className="z-[60] w-[17rem] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-[var(--shadow-medium)]"
            >
              <p className="px-2 pt-1 pb-2 text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
                {t('layers')}
              </p>
              <div className="flex flex-col gap-1">
                {(Object.keys(DEFAULT_MAPBOX_STYLES) as MapStyleId[]).map((id) => {
                  const style = DEFAULT_MAPBOX_STYLES[id];
                  const preview = STYLE_PREVIEWS[id];
                  const PreviewIcon = preview.icon;
                  const active = id === styleId;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        writeMapStylePreference(id);
                        setStyleId(id);
                        setLayersOpen(false);
                      }}
                      className={cn(
                        'flex cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] px-2 py-2 text-left transition',
                        active
                          ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                          : 'hover:bg-[var(--color-surface-soft)]',
                      )}
                    >
                      <span
                        className={cn(
                          'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[0.7rem] p-[2px]',
                          active ? 'bg-[var(--color-primary)]' : 'bg-black/15',
                        )}
                        aria-hidden
                      >
                        <span
                          className={cn(
                            'inline-flex h-full w-full items-center justify-center rounded-[0.55rem]',
                            preview.tileClass,
                          )}
                        >
                          <PreviewIcon className={cn('h-4 w-4', preview.iconClass)} strokeWidth={2.1} />
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{t(style.labelKey)}</span>
                        <span className="mt-0.5 block text-xs leading-snug text-[var(--color-muted)]">
                          {t(style.descriptionKey)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
    </div>
  );
}
