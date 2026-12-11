'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Map as MapboxMap, MapMouseEvent } from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import {
  createMapProviderConfig,
  type MapProviderEvents,
} from '@hiddengems/api/mapbox';
import type { MapStyleId } from '@hiddengems/types';

type MapCanvasProps = {
  accessToken: string;
  styleId?: MapStyleId;
  className?: string;
  initialCenter?: [number, number];
  initialZoom?: number;
} & MapProviderEvents;

/**
 * Web Mapbox GL JS foundation.
 * Loads mapbox-gl only in the browser and pins the CSP worker URL so Turbopack
 * does not break the Web Worker (common cause of infinite "Loading map…").
 */
export function MapCanvas({
  accessToken,
  styleId = 'standard',
  className,
  initialCenter = [24.9384, 60.1699],
  initialZoom = 11,
  onViewportChange,
  onPress,
}: MapCanvasProps) {
  const { t } = useTranslation('map');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const onViewportChangeRef = useRef(onViewportChange);
  const onPressRef = useRef(onPress);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onViewportChangeRef.current = onViewportChange;
    onPressRef.current = onPress;
  }, [onViewportChange, onPress]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let cancelled = false;

    async function initMap() {
      try {
        const mapboxgl = (await import('mapbox-gl')).default;
        if (cancelled || !containerRef.current) return;

        // Turbopack breaks the default bundled worker; serve a local copy from /public.
        mapboxgl.workerUrl = '/mapbox-gl-csp-worker.js';

        const config = createMapProviderConfig(accessToken);
        mapboxgl.accessToken = config.accessToken;

        const map = new mapboxgl.Map({
          container: containerRef.current,
          style: config.styles[styleId].styleUri,
          center: initialCenter,
          zoom: initialZoom,
          attributionControl: true,
        });

        map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), 'top-right');

        const markReady = () => {
          if (!cancelled) setReady(true);
        };

        // Standard style + React Strict Mode can miss a single `load` listener.
        map.once('load', markReady);
        map.once('style.load', markReady);
        map.once('idle', markReady);
        if (map.loaded()) markReady();

        map.on('error', (event) => {
          const message = event.error?.message ?? t('loadFailed');
          if (!cancelled) setError(message);
        });

        map.on('moveend', () => {
          const handler = onViewportChangeRef.current;
          const bounds = map.getBounds();
          if (!bounds || !handler) return;
          const center = map.getCenter();
          handler({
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

        map.on('click', (event: MapMouseEvent) => {
          onPressRef.current?.({
            latitude: event.lngLat.lat,
            longitude: event.lngLat.lng,
          });
        });

        mapRef.current = map;
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : t('initFailed'));
        }
      }
    }

    void initMap();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [accessToken, initialCenter, initialZoom, styleId, t]);

  return (
    <div className={className ?? 'relative h-full w-full overflow-hidden rounded-[var(--radius-lg)]'}>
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
}
