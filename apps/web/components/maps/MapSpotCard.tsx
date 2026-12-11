'use client';

import { useTranslation } from 'react-i18next';
import { MapPinned, Plus, X } from 'lucide-react';
import type { Coordinates, MapStyleId } from '@hiddengems/types';
import { Button } from '@/components/ui/button';
import { iconLabelClass } from '@/components/ui/icon-label';
import { MapAnchorPopover, type ScreenPoint } from '@/components/maps/MapAnchorPopover';
import { MapboxMakiIcon, resolveMakiSlug } from '@/components/maps/MapboxMakiIcon';
import {
  getMapboxPoiCategoryKey,
  getMapboxPoiCategoryLabel,
  getMapboxPoiChipColors,
  getMapboxPoiIcon,
} from '@/lib/mapbox-poi-icons';
import { cn } from '@/lib/utils';

export type MapSpotInfo = {
  coordinates: Coordinates;
  featureName?: string | null;
  address?: string | null;
  locality?: string | null;
  region?: string | null;
  countryCode?: string | null;
  loading?: boolean;
  /** Mapbox / OSM properties for category icon + label. */
  properties?: Record<string, unknown> | null;
};

type MapSpotCardProps = {
  spot: MapSpotInfo;
  anchor: ScreenPoint | null;
  onClose: () => void;
  onAddPlace: () => void;
  /** Active basemap — chip colors follow style palette. */
  styleId?: MapStyleId;
};

function SpotPoiGlyph({
  properties,
  featureName,
  styleId = 'standard',
  size = 20,
}: {
  properties?: Record<string, unknown> | null;
  featureName?: string | null;
  styleId?: MapStyleId;
  size?: number;
}) {
  const hitClass = typeof properties?.class === 'string' ? properties.class : null;
  const hitMaki = typeof properties?.maki === 'string' ? properties.maki : null;
  const hitMode = typeof properties?.mode === 'string' ? properties.mode : null;
  const hitType = typeof properties?.type === 'string' ? properties.type : null;
  const poiInput = {
    maki: hitMaki,
    class: hitClass,
    type: hitType,
    properties,
  };
  const chip = getMapboxPoiChipColors(poiInput, styleId);
  const makiSlug = resolveMakiSlug(hitMaki, hitMode, hitClass, hitType);
  const FallbackIcon = getMapboxPoiIcon(poiInput);
  const showPoi = Boolean(
    properties && (makiSlug || featureName || hitClass || hitMode || hitType),
  );
  const iconBg = chip?.background ?? 'var(--color-primary-soft)';
  const iconFg = chip?.foreground ?? 'var(--color-primary)';
  const iconBorder = chip?.border;

  if (!showPoi && !makiSlug) {
    return (
      <span
        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
        style={{
          backgroundColor: iconBg,
          color: iconFg,
          ...(iconBorder ? { boxShadow: `inset 0 0 0 1px ${iconBorder}` } : {}),
        }}
        aria-hidden
      >
        <MapPinned className="h-5 w-5" />
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
        !chip && 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]',
      )}
      style={
        chip
          ? {
              backgroundColor: iconBg,
              color: iconFg,
              ...(iconBorder ? { boxShadow: `inset 0 0 0 1px ${iconBorder}` } : {}),
            }
          : undefined
      }
      aria-hidden
    >
      {makiSlug ? (
        <MapboxMakiIcon name={makiSlug} color={iconFg} size={size} />
      ) : (
        <FallbackIcon className="h-5 w-5" style={{ color: iconFg }} />
      )}
    </span>
  );
}

export function MapSpotCard({
  spot,
  anchor,
  onClose,
  onAddPlace,
  styleId = 'standard',
}: MapSpotCardProps) {
  const { t } = useTranslation(['places', 'navigation', 'common', 'map']);

  const title =
    spot.featureName?.trim() ||
    spot.address?.split(',')[0]?.trim() ||
    null;
  const addressLine =
    spot.address?.trim() ||
    [spot.locality, spot.region, spot.countryCode].filter(Boolean).join(', ');
  const titlePending = !title && Boolean(spot.loading);

  const categoryKey = getMapboxPoiCategoryKey({ properties: spot.properties });
  // Hide generic "Address" type label — keep the actual address value below.
  const categoryLabel =
    categoryKey && categoryKey !== 'address'
      ? t(`map:poi.${categoryKey}`, {
          defaultValue: getMapboxPoiCategoryLabel({ properties: spot.properties }) ?? categoryKey,
        })
      : null;

  return (
    <MapAnchorPopover
      anchor={anchor}
      aria-label={t('places:spotPreview')}
      className="w-[min(calc(100%-1rem),28rem)] p-0 sm:w-[min(calc(100%-2rem),34rem)]"
    >
      <div className="max-h-[min(70dvh,40rem)] overflow-y-auto overscroll-contain rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-high)] sm:max-h-[min(82dvh,40rem)] sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0 pr-1">
            {titlePending ? (
              <div
                className="h-6 w-52 max-w-full animate-pulse rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)]"
                aria-busy
                aria-label={t('common:loading')}
              />
            ) : (
              <div className="flex items-center gap-3">
                <SpotPoiGlyph
                  properties={spot.properties}
                  featureName={spot.featureName}
                  styleId={styleId}
                  size={20}
                />
                <div className="min-w-0">
                  <h2 className="text-lg leading-snug font-semibold text-[var(--color-ink)] sm:text-xl">
                    {title || t('places:unnamedArea')}
                  </h2>
                  {categoryLabel ? (
                    <p className="mt-0.5 text-sm font-medium leading-snug text-[var(--color-primary)]">
                      {categoryLabel}
                    </p>
                  ) : null}
                </div>
              </div>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('common:close')}
            onPointerDown={(event) => {
              // Stop map from receiving the same gesture (re-opens inspect / keeps pin).
              event.preventDefault();
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onClose();
            }}
            className="h-9 w-9 min-h-9 shrink-0"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <section className="mb-4 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3.5 py-3.5">
          <div className="flex items-center gap-3">
            <SpotPoiGlyph
              properties={spot.properties}
              featureName={spot.featureName}
              styleId={styleId}
              size={20}
            />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold tracking-[0.06em] text-[var(--color-muted)] uppercase">
                {t('places:mapProviderInfo')}
              </p>
              {spot.loading && !addressLine ? (
                <div
                  className="mt-2 h-3.5 w-48 max-w-full animate-pulse rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)]"
                  aria-busy
                  aria-label={t('common:loading')}
                />
              ) : (
                <p
                  className={cn(
                    'mt-1.5 text-sm leading-relaxed text-[var(--color-body)]',
                    !addressLine && 'text-[var(--color-muted)]',
                  )}
                >
                  {addressLine || t('places:unnamedArea')}
                </p>
              )}
              <p className="mt-2 font-mono text-[11px] leading-none text-[var(--color-muted)]">
                {spot.coordinates.latitude.toFixed(5)}, {spot.coordinates.longitude.toFixed(5)}
              </p>
            </div>
          </div>
        </section>

        <section className="mb-5 rounded-[var(--radius-md)] border border-dashed border-[var(--color-primary)]/35 bg-[var(--color-primary-soft)]/35 px-3.5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface)] text-[var(--color-primary)] shadow-[var(--shadow-low)]">
              <MapPinned className="h-5 w-5" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--color-ink)]">
                {t('places:spotEmptyTitle')}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[var(--color-body)]">
                {t('places:spotEmptyHint')}
              </p>
            </div>
          </div>
        </section>

        <Button className={cn(iconLabelClass, 'h-12 w-full text-[13px]')} onClick={onAddPlace}>
          <Plus aria-hidden strokeWidth={2.25} />
          <span>{t('places:spotEmptyCta')}</span>
        </Button>
      </div>
    </MapAnchorPopover>
  );
}
