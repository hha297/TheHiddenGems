'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as Popover from '@radix-ui/react-popover';
import { Globe2, Layers, LocateFixed, Map as MapIcon, Minus, Navigation2, Plus } from 'lucide-react';
import { DEFAULT_MAPBOX_STYLES } from '@hiddengems/api/mapbox';
import type { MapStyleId } from '@hiddengems/types';
import type { MapProjectionMode } from '@/components/maps/DiscoveryMap';
import { ViewModeToggle } from '@/components/maps/ViewModeToggle';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type MapControlsProps = {
  styleId: MapStyleId;
  onStyleChange: (styleId: MapStyleId) => void;
  projection: MapProjectionMode;
  onProjectionChange: (projection: MapProjectionMode) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetNorth: () => void;
  onLocate: () => void;
  viewMode: 'map' | 'list';
  onViewModeChange: (mode: 'map' | 'list') => void;
};

export function MapControls({
  styleId,
  onStyleChange,
  projection,
  onProjectionChange,
  onZoomIn,
  onZoomOut,
  onResetNorth,
  onLocate,
  viewMode,
  onViewModeChange,
}: MapControlsProps) {
  const { t } = useTranslation('map');
  const [open, setOpen] = useState(false);
  const isGlobe = projection === 'globe';

  return (
    <div className="pointer-events-none absolute top-3 right-3 z-[28] flex flex-col items-end gap-2 md:top-4 md:right-4">
      <ViewModeToggle viewMode={viewMode} onViewModeChange={onViewModeChange} />

      <div className="pointer-events-auto flex flex-col overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]">
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('zoomIn')}
          onClick={onZoomIn}
          className="cursor-pointer"
        >
          <Plus className="h-4 w-4" />
        </Button>
        <div className="h-px bg-[var(--color-border)]" />
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('zoomOut')}
          onClick={onZoomOut}
          className="cursor-pointer"
        >
          <Minus className="h-4 w-4" />
        </Button>
      </div>

      <Button
        variant="secondary"
        size="icon"
        className="pointer-events-auto cursor-pointer border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]"
        aria-label={t('locateMe')}
        onClick={onLocate}
      >
        <LocateFixed className="h-4 w-4" />
      </Button>

      <Button
        variant="secondary"
        size="icon"
        className="pointer-events-auto cursor-pointer border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]"
        aria-label={t('resetNorth')}
        onClick={onResetNorth}
      >
        <Navigation2 className="h-4 w-4" />
      </Button>

      <Button
        variant="secondary"
        size="icon"
        className={cn(
          'pointer-events-auto cursor-pointer border shadow-[var(--shadow-medium)]',
          isGlobe
            ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
            : 'border-[var(--color-border)] bg-[var(--color-surface)]',
        )}
        aria-label={t('projectionToggle')}
        title={isGlobe ? t('projectionGlobe') : t('projectionFlat')}
        onClick={() => onProjectionChange(isGlobe ? 'mercator' : 'globe')}
      >
        {isGlobe ? <Globe2 className="h-4 w-4" /> : <MapIcon className="h-4 w-4" />}
      </Button>

      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <Button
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
            className="z-[60] w-64 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-[var(--shadow-medium)]"
          >
            <p className="px-2 pt-1 pb-2 text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
              {t('layers')}
            </p>
            <div className="flex flex-col gap-1">
              {(Object.keys(DEFAULT_MAPBOX_STYLES) as MapStyleId[]).map((id) => {
                const style = DEFAULT_MAPBOX_STYLES[id];
                const active = id === styleId;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onStyleChange(id);
                      setOpen(false);
                    }}
                    className={cn(
                      'cursor-pointer rounded-[var(--radius-sm)] px-3 py-2 text-left transition',
                      active
                        ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                        : 'hover:bg-[var(--color-surface-soft)]',
                    )}
                  >
                    <div className="text-sm font-semibold">{t(style.labelKey)}</div>
                    <div className="text-xs text-[var(--color-muted)]">{t(style.descriptionKey)}</div>
                  </button>
                );
              })}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
