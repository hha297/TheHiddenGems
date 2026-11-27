'use client';

import { useTranslation } from 'react-i18next';
import { Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SearchHit = {
  id: string;
  name: string;
  subtitle: string | null;
  coordinates: { latitude: number; longitude: number } | null;
};

type SearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  hits: SearchHit[];
  onSelectHit: (hit: SearchHit) => void;
  className?: string;
  inputClassName?: string;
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
}: SearchFieldProps) {
  const { t } = useTranslation(['navigation', 'common']);
  const showHits = value.trim().length > 0 && hits.length > 0;

  return (
    <form
      className={cn('relative min-w-0 w-full', className)}
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <Search
        className="pointer-events-none absolute top-1/2 left-3 z-[1] h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
        aria-hidden
      />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={t('navigation:searchPlaceholder')}
        className={cn(
          'h-10 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] pr-3 pl-10 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none',
          inputClassName,
        )}
        aria-label={t('common:search')}
        aria-autocomplete="list"
        aria-expanded={showHits}
        role="combobox"
        autoComplete="off"
      />

      {showHits ? (
        <div className="absolute top-[calc(100%+6px)] right-0 left-0 z-[70] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]">
          <ul role="listbox">
            {hits.map((hit) => (
              <li key={hit.id}>
                <button
                  type="button"
                  role="option"
                  className="block w-full cursor-pointer border-b border-[var(--color-border)] px-3 py-2.5 text-left last:border-b-0 hover:bg-[var(--color-surface-soft)]"
                  onClick={() => onSelectHit(hit)}
                >
                  <div className="text-sm font-semibold text-[var(--color-ink)]">{hit.name}</div>
                  {hit.subtitle ? (
                    <div className="text-xs text-[var(--color-muted)]">{hit.subtitle}</div>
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
