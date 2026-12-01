'use client';

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as Popover from '@radix-ui/react-popover';
import { ChevronDown, Filter, LayoutGrid, X } from 'lucide-react';
import {
  PLACE_CATEGORIES,
  QUICK_FILTER_CATEGORIES,
  type PlaceCategorySlug,
} from '@hiddengems/categories';
import { Button } from '@/components/ui/button';
import { iconLabelClass } from '@/components/ui/icon-label';
import { getCategoryIcon } from '@/lib/category-icons';
import { cn } from '@/lib/utils';

export type AdvancedDiscoveryFilters = {
  requireLocality: boolean;
  countryCodes: string[];
};

type DiscoveryToolbarProps = {
  activeCategories: PlaceCategorySlug[];
  onToggleCategory: (slug: PlaceCategorySlug) => void;
  onClearCategories: () => void;
  advancedFilters: AdvancedDiscoveryFilters;
  onAdvancedFiltersChange: (next: AdvancedDiscoveryFilters) => void;
  availableCountryCodes: string[];
};

export function DiscoveryToolbar({
  activeCategories,
  onToggleCategory,
  onClearCategories,
  advancedFilters,
  onAdvancedFiltersChange,
  availableCountryCodes,
}: DiscoveryToolbarProps) {
  const { t } = useTranslation(['navigation', 'common', 'categories']);
  const [moreOpen, setMoreOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState(advancedFilters);

  const popular = useMemo(() => QUICK_FILTER_CATEGORIES.slice(0, 4), []);
  const moreCategories = useMemo(() => {
    const popularSlugs = new Set(popular.map((c) => c.slug));
    return PLACE_CATEGORIES.filter((c) => !popularSlugs.has(c.slug));
  }, [popular]);

  const activeMoreCount = moreCategories.filter((c) => activeCategories.includes(c.slug)).length;
  const advancedActiveCount =
    (advancedFilters.requireLocality ? 1 : 0) + advancedFilters.countryCodes.length;
  const allPlacesActive = activeCategories.length === 0;

  const chipBase = cn(
    iconLabelClass,
    'h-8 shrink-0 cursor-pointer rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap shadow-[var(--shadow-low)] transition',
  );
  const chipIdle =
    'border-[var(--color-border)]/80 bg-[var(--color-surface)]/80 text-[var(--color-body)] backdrop-blur-[2px] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface)]';
  const chipActive =
    'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]';

  return (
    <div className="pointer-events-none absolute top-3 right-14 left-3 z-[30] md:right-20 md:left-4">
      <div className="pointer-events-auto mx-auto flex w-fit max-w-full justify-center">
        <div className="flex max-w-full items-center gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={onClearCategories}
            className={cn(chipBase, allPlacesActive ? chipActive : chipIdle)}
          >
            <LayoutGrid className="opacity-80" aria-hidden />
            <span>{t('navigation:allPlaces')}</span>
          </button>

          {popular.map((category) => {
            const active = activeCategories.includes(category.slug);
            const Icon = getCategoryIcon(category.icon);
            return (
              <button
                key={category.slug}
                type="button"
                onClick={() => onToggleCategory(category.slug)}
                className={cn(chipBase, active ? chipActive : chipIdle)}
              >
                {Icon ? <Icon className="opacity-80" aria-hidden /> : null}
                <span>{t(`categories:${category.labelKey}`)}</span>
              </button>
            );
          })}

          <Popover.Root open={moreOpen} onOpenChange={setMoreOpen}>
            <Popover.Trigger asChild>
              <button
                type="button"
                className={cn(chipBase, activeMoreCount > 0 ? chipActive : chipIdle)}
              >
                <span>{t('navigation:moreCategories')}</span>
                {activeMoreCount > 0 ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-surface)] px-1 text-xs font-semibold text-[var(--color-primary)]">
                    {activeMoreCount}
                  </span>
                ) : (
                  <ChevronDown aria-hidden />
                )}
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="center"
                sideOffset={8}
                className="z-[60] w-64 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-[var(--shadow-medium)]"
              >
                <p className="px-2 pt-1 pb-2 text-xs font-semibold tracking-[0.08em] text-[var(--color-muted)] uppercase">
                  {t('navigation:moreCategories')}
                </p>
                {moreCategories.map((category) => {
                  const active = activeCategories.includes(category.slug);
                  const Icon = getCategoryIcon(category.icon);
                  return (
                    <button
                      key={category.slug}
                      type="button"
                      onClick={() => onToggleCategory(category.slug)}
                      className={cn(
                        iconLabelClass,
                        'h-auto w-full cursor-pointer justify-start gap-2.5 rounded-[var(--radius-sm)] px-3 py-2.5 text-left text-sm',
                        active
                          ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                          : 'text-[var(--color-body)] hover:bg-[var(--color-surface-soft)]',
                      )}
                    >
                      {Icon ? <Icon className="opacity-80" aria-hidden /> : null}
                      <span className="font-medium">{t(`categories:${category.labelKey}`)}</span>
                    </button>
                  );
                })}
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>

          <Popover.Root
            open={filtersOpen}
            onOpenChange={(open) => {
              setFiltersOpen(open);
              if (open) setDraftFilters(advancedFilters);
            }}
          >
            <Popover.Trigger asChild>
              <button
                type="button"
                aria-label={t('navigation:filters')}
                className={cn(chipBase, advancedActiveCount > 0 ? chipActive : chipIdle)}
              >
                <Filter aria-hidden />
                <span className="hidden sm:inline">{t('navigation:filters')}</span>
                {advancedActiveCount > 0 ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-surface)] px-1 text-xs font-semibold">
                    {advancedActiveCount}
                  </span>
                ) : null}
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="center"
                sideOffset={8}
                className="z-[60] w-72 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-[var(--shadow-medium)]"
              >
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-sm font-semibold text-[var(--color-ink)]">
                    {t('navigation:filters')}
                  </p>
                  <button
                    type="button"
                    className="cursor-pointer text-xs font-semibold text-[var(--color-primary)]"
                    onClick={() =>
                      setDraftFilters({ requireLocality: false, countryCodes: [] })
                    }
                  >
                    {t('common:clearAll')}
                  </button>
                </div>

                <label className="mb-3 flex cursor-pointer items-center gap-2 text-sm text-[var(--color-body)]">
                  <input
                    type="checkbox"
                    checked={draftFilters.requireLocality}
                    onChange={(event) =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        requireLocality: event.target.checked,
                      }))
                    }
                    className="cursor-pointer"
                  />
                  {t('navigation:filterHasLocality')}
                </label>

                {availableCountryCodes.length > 0 ? (
                  <div className="mb-3">
                    <p className="mb-1.5 text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
                      {t('navigation:filterCountry')}
                    </p>
                    <div className="flex max-h-36 flex-wrap gap-1.5 overflow-auto">
                      {availableCountryCodes.map((code) => {
                        const active = draftFilters.countryCodes.includes(code);
                        return (
                          <button
                            key={code}
                            type="button"
                            onClick={() =>
                              setDraftFilters((prev) => ({
                                ...prev,
                                countryCodes: active
                                  ? prev.countryCodes.filter((item) => item !== code)
                                  : [...prev.countryCodes, code],
                              }))
                            }
                            className={cn(
                              'cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold',
                              active
                                ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                                : 'border-[var(--color-border)] text-[var(--color-body)]',
                            )}
                          >
                            {code}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <p className="mb-3 text-xs text-[var(--color-muted)]">
                    {t('navigation:filterNoCountries')}
                  </p>
                )}

                <div className="flex gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1 cursor-pointer"
                    onClick={() => setFiltersOpen(false)}
                  >
                    {t('common:cancel')}
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 cursor-pointer"
                    onClick={() => {
                      onAdvancedFiltersChange(draftFilters);
                      setFiltersOpen(false);
                    }}
                  >
                    {t('navigation:applyFilters')}
                  </Button>
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>

          {(activeCategories.length > 0 || advancedActiveCount > 0) && (
            <button
              type="button"
              onClick={() => {
                onClearCategories();
                onAdvancedFiltersChange({ requireLocality: false, countryCodes: [] });
              }}
              className={cn(chipBase, chipIdle, 'text-[var(--color-muted)]')}
            >
              <X aria-hidden />
              <span>{t('common:clearAll')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
