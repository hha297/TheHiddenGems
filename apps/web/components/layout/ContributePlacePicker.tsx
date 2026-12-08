'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { MapPin, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { searchCommunityPlaces } from '@/lib/places';
import { cn } from '@/lib/utils';

export type ContributePlaceHit = {
  id: string;
  slug: string;
  name: string;
  subtitle: string | null;
};

type ContributePlacePickerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Path hash after place slug, e.g. `#contribute`. */
  targetHash?: string;
  title: string;
  description: string;
  /** When set, selection stays in-app (no navigation to place detail). */
  onSelectPlace?: (hit: ContributePlaceHit) => void | Promise<void>;
};

export function ContributePlacePicker({
  open,
  onOpenChange,
  targetHash = '#contribute',
  title,
  description,
  onSelectPlace,
}: ContributePlacePickerProps) {
  const { t, i18n } = useTranslation(['navigation', 'common']);
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<ContributePlaceHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectingId, setSelectingId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setHits([]);
      setLoading(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const term = query.trim();
    if (term.length < 2) {
      setHits([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(() => {
      void searchCommunityPlaces(term, {
        limit: 8,
        signal: controller.signal,
        locale: i18n.language,
      })
        .then((results) => {
          if (controller.signal.aborted) return;
          setHits(
            results
              .filter((hit) => Boolean(hit.slug))
              .map((hit) => ({
                // searchCommunityPlaces prefixes ids as `place:<uuid>` for SearchField.
                id: hit.id.startsWith('place:') ? hit.id.slice('place:'.length) : hit.id,
                slug: hit.slug as string,
                name: hit.name,
                subtitle: hit.subtitle,
              })),
          );
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 220);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [open, query, i18n.language]);

  async function goToPlace(hit: ContributePlaceHit) {
    if (onSelectPlace) {
      setSelectingId(hit.id);
      try {
        await onSelectPlace(hit);
        onOpenChange(false);
      } finally {
        setSelectingId(null);
      }
      return;
    }
    onOpenChange(false);
    router.push(`/places/${hit.slug}${targetHash}`);
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-[var(--color-overlay)]" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-[81] flex w-[min(100%-1.5rem,28rem)] max-h-[min(85dvh,36rem)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden',
            'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]',
            'p-4 shadow-[var(--shadow-medium)] focus:outline-none sm:p-6',
          )}
        >
          <div className="mb-1 flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Dialog.Title className="text-base font-semibold text-[var(--color-ink)]">
                {title}
              </Dialog.Title>
              <Dialog.Description className="mt-1.5 text-sm leading-relaxed text-[var(--color-body)]">
                {description}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('common:close')}
                className="h-9 w-9 min-h-9 shrink-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </Dialog.Close>
          </div>

          <label className="relative mt-5 block">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
              aria-hidden
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('navigation:contributeFindPlacePlaceholder')}
              autoFocus
              className="h-11 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-canvas)] pr-3 pl-10 text-sm text-[var(--color-ink)] outline-none placeholder:text-[var(--color-muted)] focus-visible:border-[var(--color-primary)] focus-visible:shadow-[var(--focus-ring)]"
            />
          </label>

          <div className="mt-3 max-h-64 overflow-auto rounded-[var(--radius-md)] border border-[var(--color-border)]">
            {loading || selectingId ? (
              <p className="px-3 py-4 text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
            ) : query.trim().length < 2 ? (
              <p className="px-3 py-4 text-sm text-[var(--color-muted)]">
                {t('navigation:contributeFindPlaceHint')}
              </p>
            ) : hits.length === 0 ? (
              <p className="px-3 py-4 text-sm text-[var(--color-muted)]">
                {t('navigation:contributeNoPlacesFound')}
              </p>
            ) : (
              <ul role="listbox" aria-label={title}>
                {hits.map((hit) => (
                  <li key={hit.id}>
                    <button
                      type="button"
                      role="option"
                      disabled={Boolean(selectingId)}
                      className="flex w-full items-start gap-2.5 border-b border-[var(--color-border)] px-3 py-3 text-left last:border-b-0 hover:bg-[var(--color-surface-soft)] disabled:opacity-60"
                      onClick={() => void goToPlace(hit)}
                    >
                      <MapPin
                        className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]"
                        aria-hidden
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-[var(--color-ink)]">
                          {hit.name}
                        </span>
                        {hit.subtitle ? (
                          <span className="mt-0.5 block truncate text-xs text-[var(--color-muted)]">
                            {hit.subtitle}
                          </span>
                        ) : null}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
