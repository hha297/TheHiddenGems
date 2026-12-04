'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as Popover from '@radix-ui/react-popover';
import { Check, ChevronDown, Filter, LayoutGrid, X } from 'lucide-react';
import {
  PLACE_CATEGORIES,
  QUICK_FILTER_CATEGORIES,
  getCategoryBySlug,
  type PlaceCategorySlug,
} from '@hiddengems/categories';
import { Button } from '@/components/ui/button';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Checkbox } from '@/components/ui/checkbox';
import { CountryFlag } from '@/components/ui/country-flag';
import { iconLabelClass } from '@/components/ui/icon-label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { fetchCities, fetchRegions, prefetchCities, prefetchRegions } from '@/lib/geo/client';
import { geoProvider } from '@/lib/geo';
import type { GeoCity, GeoRegion } from '@/lib/geo/types';
import { getCategoryIcon } from '@/lib/category-icons';
import { MAP_OVERLAY } from '@/lib/map-overlay';
import { cn } from '@/lib/utils';

export type AdvancedDiscoveryFilters = {
  requireLocality: boolean;
  countryCode: string | null;
  region: string | null;
  locality: string | null;
};

export const emptyAdvancedFilters: AdvancedDiscoveryFilters = {
  requireLocality: false,
  countryCode: null,
  region: null,
  locality: null,
};

type DiscoveryToolbarProps = {
  activeCategories: PlaceCategorySlug[];
  onToggleCategory: (slug: PlaceCategorySlug) => void;
  onClearCategories: () => void;
  /** Replace the full active category set (mobile sheet selection). */
  onSetCategories: (slugs: PlaceCategorySlug[]) => void;
  advancedFilters: AdvancedDiscoveryFilters;
  onAdvancedFiltersChange: (next: AdvancedDiscoveryFilters) => void;
};

function countAdvanced(filters: AdvancedDiscoveryFilters) {
  return (
    (filters.requireLocality ? 1 : 0) +
    (filters.countryCode ? 1 : 0) +
    (filters.region ? 1 : 0) +
    (filters.locality ? 1 : 0)
  );
}

export function DiscoveryToolbar({
  activeCategories,
  onToggleCategory,
  onClearCategories,
  onSetCategories,
  advancedFilters,
  onAdvancedFiltersChange,
}: DiscoveryToolbarProps) {
  const { t } = useTranslation(['navigation', 'common', 'categories', 'places']);
  const [moreOpen, setMoreOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState(advancedFilters);
  const [regions, setRegions] = useState<GeoRegion[]>([]);
  const [cities, setCities] = useState<GeoCity[]>([]);
  const [regionsLoading, setRegionsLoading] = useState(false);
  const [citiesLoading, setCitiesLoading] = useState(false);
  /** Avoid mounting two filter popovers; mobile-first until md matches. */
  const [mdUp, setMdUp] = useState(false);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 768px)');
    const sync = () => setMdUp(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  const countries = useMemo(() => geoProvider.listCountries(), []);
  const popular = useMemo(() => QUICK_FILTER_CATEGORIES.slice(0, 4), []);
  const moreCategories = useMemo(() => {
    const popularSlugs = new Set(popular.map((c) => c.slug));
    return PLACE_CATEGORIES.filter((c) => !popularSlugs.has(c.slug));
  }, [popular]);

  const activeMoreCount = moreCategories.filter((c) => activeCategories.includes(c.slug)).length;
  const advancedActiveCount = countAdvanced(advancedFilters);
  const allPlacesActive = activeCategories.length === 0;

  const selectedCategory =
    activeCategories.length === 1 ? getCategoryBySlug(activeCategories[0]!) : null;
  const SelectedIcon =
    (selectedCategory ? getCategoryIcon(selectedCategory.icon) : null) ?? LayoutGrid;

  const categoryTriggerLabel = allPlacesActive
    ? t('navigation:allPlaces')
    : selectedCategory
      ? t(`categories:${selectedCategory.labelKey}`)
      : t('navigation:categoriesSelected', { count: activeCategories.length });

  const isoCountrySelected = Boolean(
    draftFilters.countryCode && !draftFilters.countryCode.startsWith('__'),
  );

  useEffect(() => {
    const code = draftFilters.countryCode;
    if (!code || code.startsWith('__')) {
      setRegions([]);
      setRegionsLoading(false);
      return;
    }
    let cancelled = false;
    setRegionsLoading(true);
    void fetchRegions(code)
      .then((next) => {
        if (!cancelled) setRegions(next);
      })
      .catch(() => {
        if (!cancelled) setRegions([]);
      })
      .finally(() => {
        if (!cancelled) setRegionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [draftFilters.countryCode]);

  useEffect(() => {
    const code = draftFilters.countryCode;
    if (!code || code.startsWith('__')) {
      setCities([]);
      setCitiesLoading(false);
      return;
    }
    if (regions.length > 0 && !draftFilters.region) {
      setCities([]);
      setCitiesLoading(false);
      return;
    }
    let cancelled = false;
    setCitiesLoading(true);
    void fetchCities(code, draftFilters.region)
      .then((next) => {
        if (!cancelled) setCities(next);
      })
      .catch(() => {
        if (!cancelled) setCities([]);
      })
      .finally(() => {
        if (!cancelled) setCitiesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [draftFilters.countryCode, draftFilters.region, regions.length]);

  const tabBase = cn(
    iconLabelClass,
    'relative box-border h-8 shrink-0 cursor-pointer gap-1.5 rounded-[var(--radius-sm)] border px-2.5 py-0 text-[12px] font-semibold whitespace-nowrap transition',
  );
  const tabIdle =
    'border-[var(--color-border)]/80 bg-[var(--color-surface)] text-[var(--color-body)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)]';
  const tabActive =
    'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]';

  const actionBtnClass = cn(iconLabelClass, 'h-10 min-h-10 flex-1');

  const floatingBtnBase = cn(
    iconLabelClass,
    'h-10 min-h-10 max-w-[min(100%,14rem)] cursor-pointer rounded-[var(--radius-md)] border px-3 text-[12px] font-semibold shadow-[var(--shadow-medium)] backdrop-blur-[2px] transition',
  );

  const floatingChipIdle =
    'border-[var(--color-border)]/80 bg-[var(--color-surface)]/90 text-[var(--color-body)] backdrop-blur-[2px] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface)]';
  const floatingChipActive =
    'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]';

  function openFilters(open: boolean) {
    setFiltersOpen(open);
    if (open) setDraftFilters(advancedFilters);
  }

  function selectSheetCategory(slug: PlaceCategorySlug | null) {
    if (slug === null) onClearCategories();
    else onSetCategories([slug]);
    setCategorySheetOpen(false);
  }

  const filtersPanel = (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-[var(--color-ink)]">{t('navigation:filters')}</p>
        <button
          type="button"
          className="cursor-pointer text-xs font-semibold text-[var(--color-primary)]"
          onClick={() => setDraftFilters(emptyAdvancedFilters)}
        >
          {t('common:clearAll')}
        </button>
      </div>

      <div className="space-y-4">
        <Checkbox
          id="map-filter-locality"
          checked={draftFilters.requireLocality}
          onCheckedChange={(checked) =>
            setDraftFilters((prev) => ({ ...prev, requireLocality: checked }))
          }
          label={t('navigation:filterHasLocality')}
        />

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[var(--color-muted)]">{t('places:browseCountry')}</p>
          <SearchableSelect
            value={draftFilters.countryCode ?? ''}
            onValueChange={(value) => {
              if (value) prefetchRegions(value);
              setDraftFilters((prev) => ({
                ...prev,
                countryCode: value || null,
                region: null,
                locality: null,
              }));
            }}
            onOptionIntent={(value) => prefetchRegions(value)}
            placeholder={t('places:browseAnyCountry')}
            searchPlaceholder={t('places:browseSearchCountry')}
            emptyText={t('places:browseNoCountryMatches')}
            aria-label={t('places:browseCountry')}
            options={countries.map((entry) => ({
              value: entry.code,
              label: entry.name,
              keywords: [entry.code, entry.alpha3, entry.officialName, ...(entry.aliases ?? [])]
                .filter(Boolean)
                .join(' '),
              leading: <CountryFlag code={entry.code} title={entry.name} />,
            }))}
          />
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[var(--color-muted)]">{t('places:browseRegion')}</p>
          <SearchableSelect
            value={draftFilters.region ?? ''}
            onValueChange={(value) => {
              if (draftFilters.countryCode && value) {
                prefetchCities(draftFilters.countryCode, value);
              }
              setDraftFilters((prev) => ({
                ...prev,
                region: value || null,
                locality: null,
              }));
            }}
            onOptionIntent={(value) => {
              if (draftFilters.countryCode) {
                prefetchCities(draftFilters.countryCode, value);
              }
            }}
            placeholder={
              !isoCountrySelected
                ? t('places:browseSelectCountryFirst')
                : regionsLoading
                  ? t('common:loading')
                  : regions.length === 0
                    ? t('places:browseNoRegions')
                    : t('places:browseSelectRegion')
            }
            searchPlaceholder={t('places:browseSearchRegion')}
            emptyText={t('places:browseNoRegionMatches')}
            aria-label={t('places:browseRegion')}
            disabled={!isoCountrySelected || regionsLoading || regions.length === 0}
            loading={regionsLoading}
            disabledHint={
              !isoCountrySelected
                ? t('places:browseSelectCountryFirst')
                : regions.length === 0
                  ? t('places:browseNoRegionsHint')
                  : undefined
            }
            options={regions.map((entry) => ({
              value: entry.name,
              label: entry.name,
              keywords: entry.code,
            }))}
          />
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[var(--color-muted)]">{t('places:browseCity')}</p>
          <SearchableSelect
            value={draftFilters.locality ?? ''}
            onValueChange={(value) =>
              setDraftFilters((prev) => ({
                ...prev,
                locality: value || null,
              }))
            }
            placeholder={
              !isoCountrySelected
                ? t('places:browseSelectCountryFirst')
                : regions.length > 0 && !draftFilters.region
                  ? t('places:browseSelectRegionFirst')
                  : citiesLoading
                    ? t('common:loading')
                    : t('places:browseSelectCity')
            }
            searchPlaceholder={t('places:browseSearchCity')}
            emptyText={t('places:browseNoCityMatches')}
            aria-label={t('places:browseCity')}
            disabled={
              !isoCountrySelected ||
              citiesLoading ||
              regionsLoading ||
              (regions.length > 0 && !draftFilters.region)
            }
            loading={citiesLoading}
            disabledHint={
              !isoCountrySelected
                ? t('places:browseSelectCountryFirst')
                : regions.length > 0 && !draftFilters.region
                  ? t('places:browseSelectRegionFirst')
                  : undefined
            }
            options={cities.map((entry) => ({
              value: entry.name,
              label: entry.name,
              keywords: entry.id,
            }))}
          />
        </div>
      </div>

      <div className="mt-5 flex gap-2">
        <Button variant="secondary" className={actionBtnClass} onClick={() => setFiltersOpen(false)}>
          <X aria-hidden />
          <span>{t('common:cancel')}</span>
        </Button>
        <Button
          className={actionBtnClass}
          onClick={() => {
            onAdvancedFiltersChange(draftFilters);
            setFiltersOpen(false);
          }}
        >
          <Check aria-hidden />
          <span>{t('navigation:applyFilters')}</span>
        </Button>
      </div>
    </>
  );

  return (
    <div className={MAP_OVERLAY.toolbar}>
      {!mdUp ? (
        <div className="pointer-events-auto flex max-w-[calc(100vw-5.5rem)] items-center gap-1.5">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={categorySheetOpen}
            onClick={() => setCategorySheetOpen(true)}
            className={cn(
              floatingBtnBase,
              'min-w-0 flex-1 justify-start',
              allPlacesActive ? floatingChipIdle : floatingChipActive,
            )}
          >
            <SelectedIcon className="shrink-0 opacity-80" aria-hidden />
            <span className="min-w-0 truncate">{categoryTriggerLabel}</span>
            <ChevronDown className="ml-auto shrink-0 opacity-70" aria-hidden />
          </button>

          <Popover.Root open={filtersOpen} onOpenChange={openFilters}>
            <Popover.Trigger asChild>
              <button
                type="button"
                aria-label={t('navigation:filters')}
                className={cn(
                  floatingBtnBase,
                  'shrink-0 px-2.5',
                  advancedActiveCount > 0 ? floatingChipActive : floatingChipIdle,
                )}
              >
                <Filter aria-hidden />
                {advancedActiveCount > 0 ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--color-surface)] px-1 text-xs font-semibold">
                    {advancedActiveCount}
                  </span>
                ) : (
                  <span className="hidden min-[380px]:inline">{t('navigation:filters')}</span>
                )}
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="start"
                sideOffset={8}
                collisionPadding={12}
                className="z-[60] w-[min(100vw-1.5rem,22rem)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-medium)]"
              >
                {filtersPanel}
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>

          <BottomSheet
            open={categorySheetOpen}
            onOpenChange={setCategorySheetOpen}
            title={t('navigation:exploreCategories')}
            description={t('navigation:exploreCategoriesBody')}
            closeLabel={t('common:close')}
          >
            <div className="grid grid-cols-2 gap-2 pb-2 min-[400px]:grid-cols-3">
              <button
                type="button"
                onClick={() => selectSheetCategory(null)}
                className={cn(
                  'flex min-h-[4.75rem] flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border px-2 py-3 text-center transition',
                  allPlacesActive
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-soft)]',
                )}
              >
                <LayoutGrid className="h-5 w-5 opacity-90" aria-hidden />
                <span className="text-[12px] font-semibold leading-tight">
                  {t('navigation:allPlaces')}
                </span>
              </button>

              {PLACE_CATEGORIES.map((category) => {
                const active =
                  activeCategories.length === 1 && activeCategories[0] === category.slug;
                const Icon = getCategoryIcon(category.icon);
                return (
                  <button
                    key={category.slug}
                    type="button"
                    onClick={() => selectSheetCategory(category.slug)}
                    className={cn(
                      'flex min-h-[4.75rem] flex-col items-center justify-center gap-2 rounded-[var(--radius-md)] border px-2 py-3 text-center transition',
                      active
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-body)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-soft)]',
                    )}
                  >
                    {Icon ? <Icon className="h-5 w-5 opacity-90" aria-hidden /> : null}
                    <span className="text-[12px] font-semibold leading-tight">
                      {t(`categories:${category.labelKey}`)}
                    </span>
                  </button>
                );
              })}
            </div>
          </BottomSheet>
        </div>
      ) : (
        <div className="pointer-events-auto flex w-full min-w-0 max-w-full items-center justify-center gap-2">
          <div className="flex min-w-0 max-w-full items-center justify-center gap-1.5 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={onClearCategories}
              className={cn(tabBase, allPlacesActive ? tabActive : tabIdle)}
            >
              <LayoutGrid className="opacity-90" aria-hidden />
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
                  className={cn(
                    tabBase,
                    !active &&
                      'border-[var(--color-border)]/80 bg-[var(--color-surface)] text-[var(--color-body)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-ink)]',
                  )}
                  style={
                    active
                      ? {
                          borderColor: category.color,
                          backgroundColor: `color-mix(in srgb, ${category.color} 16%, var(--color-surface))`,
                          color: category.color,
                        }
                      : undefined
                  }
                >
                  <span
                    className="inline-flex size-5 shrink-0 items-center justify-center rounded-[5px] p-1 text-white"
                    style={{ backgroundColor: category.color }}
                    aria-hidden
                  >
                    {Icon ? <Icon className="size-3 opacity-95" strokeWidth={2.35} /> : null}
                  </span>
                  <span>{t(`categories:${category.labelKey}`)}</span>
                </button>
              );
            })}

            <Popover.Root open={moreOpen} onOpenChange={setMoreOpen}>
              <Popover.Trigger asChild>
                <button
                  type="button"
                  className={cn(tabBase, activeMoreCount > 0 ? tabActive : tabIdle)}
                >
                  <span>{t('navigation:moreCategories')}</span>
                  {activeMoreCount > 0 ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-[var(--radius-xs)] bg-[var(--color-primary)]/10 px-1 text-[11px] font-semibold text-[var(--color-primary)]">
                      {activeMoreCount}
                    </span>
                  ) : (
                    <ChevronDown className="opacity-70" aria-hidden />
                  )}
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  align="start"
                  sideOffset={8}
                  className="z-[60] w-[min(17rem,calc(100vw-2rem))] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-[var(--shadow-medium)]"
                >
                  <p className="px-2 pt-1 pb-2 text-xs font-medium text-[var(--color-muted)]">
                    {t('navigation:moreCategories')}
                  </p>
                  <div className="flex flex-col gap-1.5">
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
                          'h-auto w-full cursor-pointer justify-start gap-2.5 rounded-[var(--radius-sm)] border px-3 py-2.5 text-left text-sm',
                          active
                            ? 'shadow-[var(--shadow-low)]'
                            : 'border-transparent text-[var(--color-body)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]',
                        )}
                        style={
                          active
                            ? {
                                borderColor: category.color,
                                backgroundColor: `color-mix(in srgb, ${category.color} 16%, var(--color-surface))`,
                                color: category.color,
                              }
                            : undefined
                        }
                      >
                        <span
                          className="inline-flex size-6 shrink-0 items-center justify-center rounded-[6px] text-white"
                          style={{ backgroundColor: category.color }}
                          aria-hidden
                        >
                          {Icon ? <Icon className="size-3.5 opacity-95" /> : null}
                        </span>
                        <span className={cn('font-medium', !active && 'text-[var(--color-ink)]')}>
                          {t(`categories:${category.labelKey}`)}
                        </span>
                      </button>
                    );
                  })}
                  </div>
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Popover.Root open={filtersOpen} onOpenChange={openFilters}>
              <Popover.Trigger asChild>
                <button
                  type="button"
                  aria-label={t('navigation:filters')}
                  className={cn(tabBase, advancedActiveCount > 0 ? tabActive : tabIdle)}
                >
                  <Filter aria-hidden />
                  <span>{t('navigation:filters')}</span>
                  {advancedActiveCount > 0 ? (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-[var(--radius-xs)] bg-[var(--color-on-primary)]/15 px-1 text-[11px] font-semibold">
                      {advancedActiveCount}
                    </span>
                  ) : null}
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  align="end"
                  sideOffset={8}
                  className="z-[60] w-[min(100vw-1.5rem,22rem)] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-medium)]"
                >
                  {filtersPanel}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>

            {(activeCategories.length > 0 || advancedActiveCount > 0) && (
              <button
                type="button"
                onClick={() => {
                  onClearCategories();
                  onAdvancedFiltersChange(emptyAdvancedFilters);
                }}
                className={cn(tabBase, tabIdle, 'text-[var(--color-muted)]')}
              >
                <X aria-hidden />
                <span>{t('common:clearAll')}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
