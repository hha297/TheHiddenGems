'use client';

import { useTranslation } from 'react-i18next';
import { MapPin, Plus, X } from 'lucide-react';
import type { Coordinates } from '@hiddengems/types';
import { Button } from '@/components/ui/button';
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
    t('places:unnamedArea');
  const addressLine =
    spot.address?.trim() ||
    [spot.locality, spot.region, spot.countryCode].filter(Boolean).join(', ');

  return (
    <MapAnchorPopover anchor={anchor} aria-label={t('places:spotPreview')}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0 pr-1">
          <p className="text-xs font-semibold tracking-wide text-[var(--color-muted)]">
            {t('places:spotPreview')}
          </p>
          <h2 className="mt-1.5 text-lg leading-snug font-semibold text-[var(--color-ink)]">
            {title}
          </h2>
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

      <div className="mb-4 flex items-start gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3.5 py-3.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-primary)]">
          <MapPin className="h-4 w-4" aria-hidden />
        </div>
        <div className="min-w-0 flex-1 pt-0.5">
          <p
            className={cn(
              'text-sm leading-relaxed',
              addressLine || spot.loading ? 'text-[var(--color-body)]' : 'text-[var(--color-muted)]',
            )}
          >
            {spot.loading ? t('common:loading') : addressLine || t('places:unnamedArea')}
          </p>
          <p className="mt-2 text-xs leading-none text-[var(--color-muted)]">
            {spot.coordinates.latitude.toFixed(5)}, {spot.coordinates.longitude.toFixed(5)}
          </p>
        </div>
      </div>

      <p className="mb-4 text-sm leading-relaxed text-[var(--color-muted)]">
        {t('places:spotEmptyHint')}
      </p>

      <Button className="w-full" onClick={onAddPlace}>
        <Plus aria-hidden />
        <span>{t('navigation:addPlace')}</span>
      </Button>
    </MapAnchorPopover>
  );
}
