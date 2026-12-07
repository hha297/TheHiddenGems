'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as Popover from '@radix-ui/react-popover';
import {
  Check,
  Globe2,
  Layers,
  LocateFixed,
  Map as MapIcon,
  Minus,
  Moon,
  Mountain,
  Navigation2,
  Plus,
  Satellite,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import { DEFAULT_MAPBOX_STYLES } from '@hiddengems/api/mapbox';
import type { MapStyleId } from '@hiddengems/types';
import type { MapProjectionMode } from '@/components/maps/DiscoveryMap';
import { ViewModeToggle } from '@/components/maps/ViewModeToggle';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Button } from '@/components/ui/button';
import { MAP_OVERLAY } from '@/lib/map-overlay';
import { cn } from '@/lib/utils';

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
  const { t } = useTranslation(['map', 'common']);
  const [styleOpen, setStyleOpen] = useState(false);
  const [mdUp, setMdUp] = useState(false);
  const isGlobe = projection === 'globe';

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const sync = () => {
      setMdUp(media.matches);
      // Avoid leaving a sheet/popover open across breakpoint swaps.
      setStyleOpen(false);
    };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  function selectStyle(id: MapStyleId) {
    onStyleChange(id);
    setStyleOpen(false);
  }

  const styleList = (
    <div className="flex flex-col gap-1.5">
      {(Object.keys(DEFAULT_MAPBOX_STYLES) as MapStyleId[]).map((id) => {
        const style = DEFAULT_MAPBOX_STYLES[id];
        const preview = STYLE_PREVIEWS[id];
        const PreviewIcon = preview.icon;
        const active = id === styleId;
        return (
          <button
            key={id}
            type="button"
            onClick={() => selectStyle(id)}
            className={cn(
              'flex min-h-14 cursor-pointer items-center gap-3 rounded-[var(--radius-md)] border px-3 py-2.5 text-left transition',
              active
                ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-soft)]',
            )}
          >
            <span
              className={cn(
                'inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[0.75rem] p-[2px] shadow-[var(--shadow-low)]',
                active ? 'bg-[var(--color-primary)]' : 'bg-black/15',
              )}
              aria-hidden
            >
              <span
                className={cn(
                  'inline-flex h-full w-full items-center justify-center rounded-[0.6rem]',
                  preview.tileClass,
                )}
              >
                <PreviewIcon className={cn('h-5 w-5', preview.iconClass)} strokeWidth={2.1} />
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-[var(--color-ink)]">
                {t(style.labelKey)}
              </span>
              <span className="mt-0.5 block text-xs leading-snug text-[var(--color-muted)]">
                {t(style.descriptionKey)}
              </span>
            </span>
            {active ? (
              <Check className="h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden />
            ) : null}
          </button>
        );
      })}
    </div>
  );

  const layersButtonClass =
    'pointer-events-auto cursor-pointer border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]';

  return (
    <div className={MAP_OVERLAY.controls}>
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
        type="button"
        variant="secondary"
        size="icon"
        className="pointer-events-auto cursor-pointer border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]"
        aria-label={t('resetNorth')}
        title={t('resetNorth')}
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

      {mdUp ? (
        <Popover.Root open={styleOpen} onOpenChange={setStyleOpen}>
          <Popover.Trigger asChild>
            <Button
              variant="secondary"
              size="icon"
              className={layersButtonClass}
              aria-label={t('layers')}
              aria-haspopup="dialog"
              aria-expanded={styleOpen}
            >
              <Layers className="h-4 w-4" />
            </Button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content
              side="left"
              align="start"
              sideOffset={10}
              collisionPadding={12}
              className="z-[60] w-[min(20rem,calc(100vw-5rem))] rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-[var(--shadow-high)] outline-none"
            >
              <p className="mb-2 px-0.5 text-sm font-semibold text-[var(--color-ink)]">
                {t('layers')}
              </p>
              {styleList}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      ) : (
        <>
          <Button
            variant="secondary"
            size="icon"
            className={layersButtonClass}
            aria-label={t('layers')}
            aria-haspopup="dialog"
            aria-expanded={styleOpen}
            onClick={() => setStyleOpen(true)}
          >
            <Layers className="h-4 w-4" />
          </Button>

          <BottomSheet
            open={styleOpen}
            onOpenChange={setStyleOpen}
            title={t('layers')}
            closeLabel={t('common:close')}
          >
            <div className="pb-3">{styleList}</div>
          </BottomSheet>
        </>
      )}
    </div>
  );
}
