'use client';

import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import type { Map as MapboxMap, Marker as MapboxMarker } from 'mapbox-gl';
import { DEFAULT_MAPBOX_STYLES } from '@hiddengems/api/mapbox';
import { colors } from '@hiddengems/design-tokens';
import { cn } from '@/lib/utils';

type Props = {
  accessToken?: string | null;
  latitude: number | null;
  longitude: number | null;
  onChange: (coords: { latitude: number; longitude: number }) => void;
  className?: string;
};

/**
 * Compact click-to-set map for location corrections.
 * Falls back to lat/lng inputs when Mapbox token is unavailable.
 */
export function VerifyLocationPicker({
  accessToken,
  latitude,
  longitude,
  onChange,
  className,
}: Props) {
  const { t } = useTranslation(['places']);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const markerRef = useRef<MapboxMarker | null>(null);

  useEffect(() => {
    if (!accessToken || !containerRef.current) return;
    let cancelled = false;

    void (async () => {
      const mapboxgl = (await import('mapbox-gl')).default;
      if (cancelled || !containerRef.current) return;

      mapboxgl.accessToken = accessToken;
      const center: [number, number] = [
        longitude ?? 24.9384,
        latitude ?? 60.1699,
      ];

      const map = new mapboxgl.Map({
        container: containerRef.current,
        style: DEFAULT_MAPBOX_STYLES.light.styleUri,
        center,
        zoom: latitude != null && longitude != null ? 14 : 10,
        attributionControl: false,
      });
      map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'top-right');

      const marker = new mapboxgl.Marker({ color: colors.primary, draggable: true })
        .setLngLat(center)
        .addTo(map);

      marker.on('dragend', () => {
        const lngLat = marker.getLngLat();
        onChange({ latitude: lngLat.lat, longitude: lngLat.lng });
      });

      map.on('click', (e) => {
        marker.setLngLat(e.lngLat);
        onChange({ latitude: e.lngLat.lat, longitude: e.lngLat.lng });
      });

      mapRef.current = map;
      markerRef.current = marker;
    })();

    return () => {
      cancelled = true;
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // Intentionally mount once per token; position updates handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  useEffect(() => {
    if (latitude == null || longitude == null) return;
    markerRef.current?.setLngLat([longitude, latitude]);
  }, [latitude, longitude]);

  const latStr = latitude != null ? latitude.toFixed(5) : '';
  const lngStr = longitude != null ? longitude.toFixed(5) : '';

  return (
    <div className={cn('space-y-2', className)}>
      {accessToken ? (
        <div
          ref={containerRef}
          className="h-44 w-full overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)]"
          aria-label={t('places:verifyLocationPickerLabel')}
        />
      ) : null}
      <p className="text-xs text-[var(--color-muted)]">
        {accessToken
          ? t('places:verifyLocationPickerHint')
          : t('places:verifyLocationManualHint')}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <label className="block text-xs font-medium text-[var(--color-ink)]">
          {t('places:verifyLatitude')}
          <input
            inputMode="decimal"
            value={latStr}
            onChange={(e) => {
              const lat = Number(e.target.value);
              const lng = longitude ?? 0;
              if (Number.isFinite(lat)) onChange({ latitude: lat, longitude: lng });
            }}
            placeholder="60.16990"
            className="mt-1 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-sm outline-none focus:border-[var(--color-border-strong)]"
          />
        </label>
        <label className="block text-xs font-medium text-[var(--color-ink)]">
          {t('places:verifyLongitude')}
          <input
            inputMode="decimal"
            value={lngStr}
            onChange={(e) => {
              const lng = Number(e.target.value);
              const lat = latitude ?? 0;
              if (Number.isFinite(lng)) onChange({ latitude: lat, longitude: lng });
            }}
            placeholder="24.93840"
            className="mt-1 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-2.5 py-1.5 text-sm outline-none focus:border-[var(--color-border-strong)]"
          />
        </label>
      </div>
    </div>
  );
}
