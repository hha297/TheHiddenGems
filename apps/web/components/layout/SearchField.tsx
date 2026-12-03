'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SearchHit = {
  id: string;
  name: string;
  subtitle: string | null;
  coordinates: { latitude: number; longitude: number } | null;
  /** Community place slug when `source` is `community`. */
  slug?: string | null;
  /** Distinguishes Hidden Gems places from Mapbox geography hits. */
  source?: 'community' | 'mapbox';
};

type SearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  hits: SearchHit[];
  onSelectHit: (hit: SearchHit) => void;
  className?: string;
  inputClassName?: string;
  /** Overrides the default navigation search placeholder. */
  placeholder?: string;
};

/**
 * Search input with results dropdown anchored to the input width.
 */
export function SearchField({
  value,
  onChange,
  onSubmit,
  hits,
  onSelectHit,
  className,
  inputClassName,
  placeholder,
}: SearchFieldProps) {
  const { t } = useTranslation(['navigation', 'common']);
  const [menuOpen, setMenuOpen] = useState(false);
  const showHits = menuOpen && value.trim().length > 0 && hits.length > 0;

  useEffect(() => {
    if (!value.trim()) setMenuOpen(false);
  }, [value]);

  return (
    <form
      className={cn('relative min-w-0 w-full', className)}
      onSubmit={(event) => {
        event.preventDefault();
        setMenuOpen(false);
        onSubmit();
      }}
    >
      <Search
        className="pointer-events-none absolute top-1/2 left-3 z-[1] h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
        aria-hidden
      />
      <input
        value={value}
        onChange={(event) => {
          setMenuOpen(true);
          onChange(event.target.value);
        }}
        onFocus={() => {
          if (value.trim().length > 0 && hits.length > 0) setMenuOpen(true);
        }}
        onBlur={() => {
          // Delay so option click still registers before the menu unmounts.
          window.setTimeout(() => setMenuOpen(false), 120);
        }}
        placeholder={placeholder ?? t('navigation:searchPlaceholder')}
        className={cn(
          'h-10 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] pl-10 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none',
          value ? 'pr-10' : 'pr-3',
          inputClassName,
        )}
        aria-label={t('common:search')}
        aria-autocomplete="list"
        aria-expanded={showHits}
        role="combobox"
        autoComplete="off"
      />

      {value ? (
        <button
          type="button"
          aria-label={t('common:clear')}
          className="absolute top-1/2 right-1.5 z-[1] inline-flex h-7 w-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]"
          onMouseDown={(event) => {
            event.preventDefault();
          }}
          onClick={() => {
            setMenuOpen(false);
            onChange('');
          }}
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}

      {showHits ? (
        <div className="absolute top-[calc(100%+6px)] right-0 left-0 z-[70] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]">
          <ul role="listbox">
            {hits.map((hit) => (
              <li key={hit.id}>
                <button
                  type="button"
                  role="option"
                  className="block w-full cursor-pointer border-b border-[var(--color-border)] px-3 py-2.5 text-left last:border-b-0 hover:bg-[var(--color-surface-soft)]"
                  onMouseDown={(event) => {
                    // Prevent input blur from racing the click.
                    event.preventDefault();
                  }}
                  onClick={() => {
                    setMenuOpen(false);
                    onSelectHit(hit);
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--color-ink)]">
                      {hit.name}
                    </div>
                    {hit.source === 'community' ? (
                      <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-primary)]">
                        {t('navigation:communityResult')}
                      </span>
                    ) : hit.source === 'mapbox' ? (
                      <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                        {t('navigation:mapResult')}
                      </span>
                    ) : null}
                  </div>
                  {hit.subtitle ? (
                    <div className="line-clamp-1 text-xs text-[var(--color-muted)]">{hit.subtitle}</div>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </form>
  );
}
