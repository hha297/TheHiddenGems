'use client';

import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Crosshair, Loader2, Route, X } from 'lucide-react';
import type { PlaceSummary } from '@hiddengems/types';
import { cn } from '@/lib/utils';

type CollectionMapPanelProps = {
  name: string;
  places: PlaceSummary[];
  highlightedPlaceId: string | null;
  routePending?: boolean;
  /** Dev/diagnostics: number of route segments currently in React state. */
  routeSegmentCount?: number;
  onHighlightPlace: (placeId: string | null) => void;
  onLocatePlace: (placeId: string) => void;
  onSelectPlace: (placeId: string) => void;
  onRedrawRoute: () => void;
  onClear: () => void;
  className?: string;
};

export function CollectionMapPanel({
  name,
  places,
  highlightedPlaceId,
  routePending = false,
  routeSegmentCount = 0,
  onHighlightPlace,
  onLocatePlace,
  onSelectPlace,
  onRedrawRoute,
  onClear,
  className,
}: CollectionMapPanelProps) {
  const { t } = useTranslation(['places', 'common']);
  const [open, setOpen] = useState(true);
  const listId = useId();
  const canRoute = places.length > 1;

  return (
    <div
      className={cn(
        'pointer-events-auto w-[min(100%,20rem)] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]/95 shadow-[var(--shadow-medium)] backdrop-blur-sm',
        className,
      )}
      data-route-segments={routeSegmentCount}
    >
      <div className="flex items-center gap-0.5 border-b border-[var(--color-border)]/80 px-1.5 py-1">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left transition hover:bg-[var(--color-surface-muted)]"
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => setOpen((value) => !value)}
        >
          <ChevronDown
            className={cn(
              'h-4 w-4 shrink-0 text-[var(--color-muted)] transition-transform',
              open ? 'rotate-0' : '-rotate-90',
            )}
            aria-hidden
          />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--color-ink)]">
            {name}
          </span>
          <span className="shrink-0 rounded-full bg-[var(--color-primary-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--color-primary)]">
            {places.length}
          </span>
        </button>
        <button
          type="button"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] transition hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-primary)] disabled:opacity-40"
          aria-label={t('places:redrawCollectionRoute')}
          title={t('places:redrawCollectionRoute')}
          disabled={!canRoute || routePending}
          onClick={onRedrawRoute}
        >
          {routePending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Route className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="button"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] transition hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
          aria-label={t('places:clearCollectionFilter')}
          onClick={onClear}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {open ? (
        <ul
          id={listId}
          className="max-h-[min(50vh,22rem)] overflow-y-auto overscroll-contain py-1"
          onMouseLeave={() => onHighlightPlace(null)}
        >
          {places.map((place, index) => {
            const active = highlightedPlaceId === place.id;
            return (
              <li key={place.id}>
                <div
                  className={cn(
                    'group flex items-center gap-1 px-1.5',
                    active ? 'bg-[var(--color-primary-soft)]' : 'hover:bg-[var(--color-surface-soft)]',
                  )}
                  onMouseEnter={() => onHighlightPlace(place.id)}
                >
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2.5 px-1.5 py-2 text-left"
                    onClick={() => onSelectPlace(place.id)}
                  >
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-muted)] text-[11px] font-semibold text-[var(--color-muted)]">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm text-[var(--color-ink)]">
                      {place.name}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] transition hover:bg-[var(--color-surface)] hover:text-[var(--color-primary)]"
                    aria-label={t('places:locateCollectionPlace', { name: place.name })}
                    title={t('places:locateCollectionPlace', { name: place.name })}
                    onClick={(event) => {
                      event.stopPropagation();
                      onLocatePlace(place.id);
                    }}
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
