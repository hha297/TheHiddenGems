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
import type { Map as MapboxMap, Marker as MapboxMarker } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { createMapProviderConfig, DEFAULT_MAPBOX_STYLES } from '@hiddengems/api/mapbox';
import type { Coordinates, MapStyleId } from '@hiddengems/types';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Matches the old static Mapbox pin (`pin-s+174C3C`). */
const PIN_COLOR = '#174C3C';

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

/**
 * Interactive place-detail map: pan, zoom, and switch Mapbox styles.
 * Uses a DOM Mapbox Marker (classic pin) so it survives style/layer swaps.
 */
export function PlaceDetailMap({
  accessToken,
  coordinates,
  placeName,
  className,
}: PlaceDetailMapProps) {
  const { t } = useTranslation('map');
  const { t: tPlaces } = useTranslation('places');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const markerRef = useRef<MapboxMarker | null>(null);
  const styleIdRef = useRef<MapStyleId>('outdoors');
  const coordsRef = useRef(coordinates);

  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [styleId, setStyleId] = useState<MapStyleId>('outdoors');
  const [layersOpen, setLayersOpen] = useState(false);

  coordsRef.current = coordinates;
  styleIdRef.current = styleId;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let cancelled = false;
    let resizeObserver: ResizeObserver | null = null;

    async function init() {
      try {
        const mapboxgl = (await import('mapbox-gl')).default;
        if (cancelled || !containerRef.current) return;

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
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // Intentionally mount once — coordinate/style updates handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  useEffect(() => {
    markerRef.current?.setLngLat([coordinates.longitude, coordinates.latitude]);
  }, [coordinates.latitude, coordinates.longitude]);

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
        className="aspect-[21/9] min-h-[220px] w-full sm:min-h-[280px]"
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
