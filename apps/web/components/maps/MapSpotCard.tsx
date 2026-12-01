'use client';

import { useTranslation } from 'react-i18next';
import { MapPin, Plus, X } from 'lucide-react';
import type { Coordinates } from '@hiddengems/types';
import { Button } from '@/components/ui/button';
import { iconLabelClass } from '@/components/ui/icon-label';
import { MapAnchorPopover, type ScreenPoint } from '@/components/maps/MapAnchorPopover';
import { cn } from '@/lib/utils';

export type MapSpotInfo = {
  coordinates: Coordinates;
  featureName?: string | null;
  address?: string | null;
  locality?: string | null;
  region?: string | null;
  countryCode?: string | null;
  loading?: boolean;
};

type MapSpotCardProps = {
  spot: MapSpotInfo;
  anchor: ScreenPoint | null;
  onClose: () => void;
  onAddPlace: () => void;
};

export function MapSpotCard({ spot, anchor, onClose, onAddPlace }: MapSpotCardProps) {
  const { t } = useTranslation(['places', 'navigation', 'common']);

  const title =
    spot.featureName?.trim() ||
    spot.address?.split(',')[0]?.trim() ||
    null;
  const addressLine =
    spot.address?.trim() ||
    [spot.locality, spot.region, spot.countryCode].filter(Boolean).join(', ');
  const titlePending = !title && Boolean(spot.loading);

  return (
    <MapAnchorPopover
      anchor={anchor}
      aria-label={t('places:spotPreview')}
      className="p-4 sm:p-5"
    >
      <div className="mb-3.5 flex items-start justify-between gap-3">
        <div className="min-w-0 pr-1">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-muted)] uppercase">
            {t('places:spotPreview')}
          </p>
          {titlePending ? (
            <div
              className="mt-1.5 h-5 w-44 max-w-full animate-pulse rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)]"
              aria-busy
              aria-label={t('common:loading')}
            />
          ) : (
            <h2 className="mt-1.5 text-base leading-snug font-semibold text-[var(--color-ink)]">
              {title || t('places:unnamedArea')}
            </h2>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('common:close')}
          onClick={onClose}
          className="h-8 w-8 min-h-8 shrink-0"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="mb-3.5 flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-primary)]">
          <MapPin className="h-4 w-4" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          {spot.loading && !addressLine ? (
            <div
              className="h-3.5 w-48 max-w-full animate-pulse rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)]"
              aria-busy
              aria-label={t('common:loading')}
            />
          ) : (
            <p
              className={cn(
                'text-xs leading-relaxed text-[var(--color-body)]',
                !addressLine && 'text-[var(--color-muted)]',
              )}
            >
              {addressLine || t('places:unnamedArea')}
            </p>
          )}
          <p className="mt-1 font-mono text-[11px] leading-none text-[var(--color-muted)]">
            {spot.coordinates.latitude.toFixed(5)}, {spot.coordinates.longitude.toFixed(5)}
          </p>
        </div>
      </div>

      <p className="mb-3.5 text-xs leading-relaxed text-[var(--color-muted)]">
        {t('places:spotEmptyHint')}
      </p>

      <Button className={cn(iconLabelClass, 'h-11 w-full text-[12px]')} onClick={onAddPlace}>
        <Plus aria-hidden strokeWidth={2.25} />
        <span>{t('navigation:addPlace')}</span>
      </Button>
    </MapAnchorPopover>
  );
}
