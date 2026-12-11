'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownAZ,
  ArrowUpAZ,
  BadgeCheck,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Filter,
  Heart,
  History,
  Images,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  TrendingUp,
  X,
  type LucideIcon,
} from 'lucide-react';
import { PLACE_CATEGORIES, type PlaceCategorySlug } from '@hiddengems/categories';
import { buildPaginationItems } from '@hiddengems/core';
import { PlaceCard, type PlaceCardData } from '@/components/place/PlaceCard';
import { ViewModeToggle } from '@/components/maps/ViewModeToggle';
import { PublicFooter } from '@/components/marketing/PublicFooter';
import { useAuth } from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { CountryFlag } from '@/components/ui/country-flag';
import { iconLabelClass } from '@/components/ui/icon-label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import {
  BROWSE_SORT_OPTIONS,
  browsePlaces,
  type BrowseSort,
} from '@/lib/browse-places';
import { getCategoryIcon } from '@/lib/category-icons';
import { fetchCities, fetchRegions, prefetchCities, prefetchRegions } from '@/lib/geo/client';
import { geoProvider, SPECIAL_LOCATION, type GeoCity, type GeoRegion } from '@/lib/geo';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;

const SORT_ICONS: Record<BrowseSort, LucideIcon> = {
  recommended: Sparkles,
  trending: TrendingUp,
  newest: Clock3,
  updated: RefreshCw,
  popular: Heart,
  most_saved: Bookmark,
  most_contributed: Images,
  recently_verified: BadgeCheck,
  oldest: History,
  name_asc: ArrowDownAZ,
  name_desc: ArrowUpAZ,
};

type DiscoveryListViewProps = {
  onSwitchToMap: () => void;
  /** Shared navbar query — seed list search once when entering list mode. */
  initialQuery?: string;
};

type Chip = {
  id: string;
  label: string;
  onRemove: () => void;
};

function parseCategories(raw: string | null): PlaceCategorySlug[] {
  if (!raw) return [];
  const allowed = new Set(PLACE_CATEGORIES.map((c) => c.slug));
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is PlaceCategorySlug => allowed.has(s as PlaceCategorySlug));
}

function parseSort(raw: string | null): BrowseSort {
  const allowed = new Set(BROWSE_SORT_OPTIONS.map((o) => o.value));
  if (raw && allowed.has(raw as BrowseSort)) return raw as BrowseSort;
  return 'newest';
}

function parsePage(raw: string | null): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

export function DiscoveryListView({ onSwitchToMap, initialQuery = '' }: DiscoveryListViewProps) {
  const { t } = useTranslation(['places', 'categories', 'common', 'navigation']);
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const resultsHeadingRef = useRef<HTMLHeadingElement>(null);
  const requestIdRef = useRef(0);

  const q = searchParams.get('q') ?? initialQuery;
  const categories = useMemo(
    () => parseCategories(searchParams.get('categories')),
    [searchParams],
  );
  const country = searchParams.get('country');
  const region = searchParams.get('region');
  const locality = searchParams.get('city') ?? searchParams.get('locality');
  const hasPhotos = searchParams.get('hasPhotos') === '1';
  const hasContributions = searchParams.get('hasPosts') === '1';
  const sort = parseSort(searchParams.get('sort'));
  const page = parsePage(searchParams.get('page'));

  const [searchInput, setSearchInput] = useState(q);
  const [places, setPlaces] = useState<PlaceCardData[]>([]);
  const [total, setTotal] = useState(0);
  const [pageCount, setPageCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [regions, setRegions] = useState<GeoRegion[]>([]);
  const [cities, setCities] = useState<GeoCity[]>([]);
  const [regionsLoading, setRegionsLoading] = useState(false);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);

  const countries = useMemo(() => geoProvider.listCountries(), []);
  const selectedCountry = useMemo(
    () =>
      countries.find(
        (entry) => entry.code === country || entry.code === country?.toUpperCase(),
      ) ?? null,
    [countries, country],
  );
  const isoCountrySelected = Boolean(
    country && country !== SPECIAL_LOCATION.unknown && country !== SPECIAL_LOCATION.international,
  );
  const selectedRegion = useMemo(
    () => regions.find((entry) => entry.name === region || entry.code === region) ?? null,
    [regions, region],
  );

  const writeParams = useCallback(
    (patch: Record<string, string | null | undefined>, options?: { scrollResults?: boolean }) => {
      const next = new URLSearchParams(searchParams.toString());
      next.set('view', 'list');
      for (const [key, value] of Object.entries(patch)) {
        if (value == null || value === '') next.delete(key);
        else next.set(key, value);
      }
      if (!('page' in patch)) next.delete('page');
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
      if (options?.scrollResults) {
        queueMicrotask(() => {
          resultsHeadingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed === (q ?? '').trim()) return;
      writeParams({ q: trimmed || null });
    }, 280);
    return () => window.clearTimeout(handle);
  }, [searchInput, q, writeParams]);

  useEffect(() => {
    let cancelled = false;
    if (!isoCountrySelected || !country) {
      setRegions([]);
      setRegionsLoading(false);
      return;
    }
    setRegionsLoading(true);
    void fetchRegions(country)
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
  }, [country, isoCountrySelected]);

  useEffect(() => {
    let cancelled = false;
    if (!isoCountrySelected || !country) {
      setCities([]);
      setCitiesLoading(false);
      return;
    }
    // Prefer cities for the selected region; wait until regions settle.
    if (regionsLoading) return;
    if (regions.length > 0 && !region) {
      setCities([]);
      setCitiesLoading(false);
      return;
    }
    if (regions.length === 0) {
      // No admin regions for this territory — city list unavailable from provider.
      setCities([]);
      setCitiesLoading(false);
      return;
    }
    setCitiesLoading(true);
    void fetchCities(country, selectedRegion?.name ?? region)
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
  }, [
    country,
    region,
    selectedRegion?.name,
    regions.length,
    regionsLoading,
    isoCountrySelected,
  ]);

  useEffect(() => {
    const id = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    void browsePlaces({
      q,
      categories,
      country,
      region,
      locality,
      hasPhotos,
      hasContributions,
      sort,
      page,
      pageSize: PAGE_SIZE,
    })
      .then((result) => {
        if (requestIdRef.current !== id) return;
        setPlaces(result.places);
        setTotal(result.total);
        setPageCount(result.pageCount);
      })
      .catch((err) => {
        if (requestIdRef.current !== id) return;
        setPlaces([]);
        setTotal(0);
        setPageCount(0);
        setError(err instanceof Error ? err.message : t('places:browseLoadFailed'));
      })
      .finally(() => {
        if (requestIdRef.current === id) setLoading(false);
      });
  }, [
    q,
    categories,
    country,
    region,
    locality,
    hasPhotos,
    hasContributions,
    sort,
    page,
    reloadToken,
    t,
  ]);

  const activeFilterCount =
    categories.length +
    (country ? 1 : 0) +
    (region ? 1 : 0) +
    (locality ? 1 : 0) +
    (hasPhotos ? 1 : 0) +
    (hasContributions ? 1 : 0);

  const chips = useMemo<Chip[]>(() => {
    const next: Chip[] = [];
    for (const slug of categories) {
      const def = PLACE_CATEGORIES.find((c) => c.slug === slug);
      next.push({
        id: `cat:${slug}`,
        label: def ? t(`categories:${def.labelKey}`) : slug,
        onRemove: () =>
          writeParams({
            categories: categories.filter((c) => c !== slug).join(',') || null,
          }),
      });
    }
    if (country) {
      next.push({
        id: 'country',
        label: selectedCountry?.name ?? country.toUpperCase(),
        onRemove: () => writeParams({ country: null, region: null, city: null }),
      });
    }
    if (region) {
      next.push({
        id: 'region',
        label: region,
        onRemove: () => writeParams({ region: null, city: null }),
      });
    }
    if (locality) {
      next.push({
        id: 'city',
        label: locality,
        onRemove: () => writeParams({ city: null }),
      });
    }
    if (hasPhotos) {
      next.push({
        id: 'photos',
        label: t('places:browseHasPhotos'),
        onRemove: () => writeParams({ hasPhotos: null }),
      });
    }
    if (hasContributions) {
      next.push({
        id: 'posts',
        label: t('places:browseHasContributions'),
        onRemove: () => writeParams({ hasPosts: null }),
      });
    }
    return next;
  }, [
    categories,
    country,
    selectedCountry?.name,
    region,
    locality,
    hasPhotos,
    hasContributions,
    t,
    writeParams,
  ]);

  function toggleCategory(slug: PlaceCategorySlug) {
    const next = categories.includes(slug)
      ? categories.filter((c) => c !== slug)
      : [...categories, slug];
    writeParams({ categories: next.join(',') || null });
  }

  function resetFilters() {
    writeParams({
      categories: null,
      country: null,
      region: null,
      city: null,
      hasPhotos: null,
      hasPosts: null,
      q: null,
      page: null,
    });
    setSearchInput('');
  }

  const visibleCategories = categoriesExpanded
    ? PLACE_CATEGORIES
    : PLACE_CATEGORIES.filter((c) => c.quickFilter || categories.includes(c.slug));

  const filterPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-wide text-[var(--color-ink)] uppercase">
          {t('places:browseFilters')}
        </h2>
        {activeFilterCount > 0 ? (
          <button
            type="button"
            onClick={resetFilters}
            className={cn(iconLabelClass, 'text-xs font-semibold text-[var(--color-primary)]')}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
            {t('places:browseResetFilters')}
          </button>
        ) : null}
      </div>

      <FilterSection title={t('places:browseCategories')}>
        <ul className="space-y-1">
          {visibleCategories.map((cat) => {
            const Icon = getCategoryIcon(cat.icon);
            const checked = categories.includes(cat.slug);
            return (
              <li key={cat.slug}>
                <label
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-2 text-sm transition',
                    checked
                      ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                      : 'text-[var(--color-body)] hover:bg-[var(--color-surface-soft)]',
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex h-4 w-4 items-center justify-center rounded-[3px] border',
                      checked
                        ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                        : 'border-[var(--color-border-strong)] bg-[var(--color-surface)]',
                    )}
                    aria-hidden
                  >
                    {checked ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
                  </span>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={checked}
                    onChange={() => toggleCategory(cat.slug)}
                  />
                  {Icon ? <Icon className="h-4 w-4 shrink-0 opacity-80" aria-hidden /> : null}
                  <span className="min-w-0 flex-1 truncate">
                    {t(`categories:${cat.labelKey}`)}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
        {PLACE_CATEGORIES.length > visibleCategories.length || categoriesExpanded ? (
          <button
            type="button"
            className="mt-2 text-xs font-semibold text-[var(--color-primary)]"
            onClick={() => setCategoriesExpanded((v) => !v)}
          >
            {categoriesExpanded ? t('common:showLess') : t('places:browseMoreCategories')}
          </button>
        ) : null}
      </FilterSection>

      <FilterSection title={t('places:browseLocation')}>
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[var(--color-muted)]">{t('places:browseCountry')}</p>
          <SearchableSelect
            value={country ?? ''}
            onValueChange={(value) => {
              if (value) prefetchRegions(value);
              writeParams({ country: value || null, region: null, city: null });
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
            value={selectedRegion?.name ?? region ?? ''}
            onValueChange={(value) => {
              if (country && value) prefetchCities(country, value);
              writeParams({ region: value || null, city: null });
            }}
            onOptionIntent={(value) => {
              if (country) prefetchCities(country, value);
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
            value={locality ?? ''}
            onValueChange={(value) => writeParams({ city: value || null })}
            placeholder={
              !isoCountrySelected
                ? t('places:browseSelectCountryFirst')
                : regions.length > 0 && !region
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
              (regions.length > 0 && !region)
            }
            loading={citiesLoading}
            disabledHint={
              !isoCountrySelected
                ? t('places:browseSelectCountryFirst')
                : regions.length > 0 && !region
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
      </FilterSection>

      <FilterSection title={t('places:browseMoreFilters')}>
        <ToggleFilter
          checked={hasPhotos}
          label={t('places:browseHasPhotos')}
          onChange={(checked) => writeParams({ hasPhotos: checked ? '1' : null })}
        />
        <ToggleFilter
          checked={hasContributions}
          label={t('places:browseHasContributions')}
          onChange={(checked) => writeParams({ hasPosts: checked ? '1' : null })}
        />
      </FilterSection>
    </div>
  );

  return (
    <div className="min-h-0 w-full min-w-0 flex-1 overflow-x-clip overflow-y-auto overscroll-contain bg-[var(--color-canvas)]">
      <div className="border-b border-[var(--color-border)] bg-[var(--color-canvas)]">
        <div className="mx-auto flex w-full max-w-[var(--max-width-content,1600px)] items-start justify-between gap-3 px-4 py-5 sm:items-end sm:gap-4 sm:py-6 md:px-6 lg:px-8">
          <div className="min-w-0 flex-1">
            <h1
              ref={resultsHeadingRef}
              className="text-xl font-bold tracking-tight break-words text-[var(--color-ink)] sm:text-2xl md:text-[1.75rem]"
            >
              {t('places:browseTitle')}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--color-body)] md:text-base">
              {t('places:browseSubtitle')}
            </p>
          </div>
          <ViewModeToggle
            viewMode="list"
            orientation="horizontal"
            onViewModeChange={(mode) => {
              if (mode === 'map') onSwitchToMap();
            }}
            className="shrink-0 shadow-none"
          />
        </div>
      </div>

      <div className="mx-auto flex w-full min-w-0 max-w-[var(--max-width-content,1600px)] gap-0 px-0 md:gap-6 md:px-6 lg:px-8">
        <aside className="sticky top-0 hidden h-[calc(100dvh-4.5rem)] w-[260px] shrink-0 self-start overflow-y-auto py-6 lg:block">
          {filterPanel}
        </aside>

        <section className="min-w-0 flex-1 overflow-x-clip px-4 py-5 md:px-0 md:py-6">
          <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center">
            <label className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
                aria-hidden
              />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('places:browseSearchPlaceholder')}
                className="h-11 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] pr-10 pl-10 text-sm text-[var(--color-ink)] outline-none placeholder:text-[var(--color-muted)] focus-visible:border-[var(--color-primary)] focus-visible:shadow-[var(--focus-ring)]"
              />
              {searchInput ? (
                <button
                  type="button"
                  aria-label={t('common:clear')}
                  className="absolute top-1/2 right-2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]"
                  onClick={() => {
                    setSearchInput('');
                    writeParams({ q: null });
                  }}
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </label>

            <div className="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
              <Button
                type="button"
                variant="outline"
                className={cn(iconLabelClass, 'h-11 w-full justify-center sm:w-auto lg:hidden')}
                onClick={() => setFiltersOpen(true)}
              >
                <Filter className="h-4 w-4" aria-hidden />
                <span>{t('places:browseFilters')}</span>
                {activeFilterCount > 0 ? (
                  <span className="rounded-full bg-[var(--color-primary)] px-1.5 text-[10px] font-bold text-[var(--color-on-primary)]">
                    {activeFilterCount}
                  </span>
                ) : null}
              </Button>

              <div className="min-w-0 w-full sm:min-w-[17rem] sm:w-auto">
                <Select
                  value={sort}
                  onValueChange={(value) => writeParams({ sort: value })}
                  aria-label={t('places:browseSort')}
                  options={BROWSE_SORT_OPTIONS.map((option) => ({
                    value: option.value,
                    label: t(`places:${option.labelKey}`),
                    icon: SORT_ICONS[option.value],
                  }))}
                />
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="text-sm text-[var(--color-muted)]">
              {loading
                ? t('common:loading')
                : t('places:browseResultsCount', { count: total })}
            </p>
            {chips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={chip.onRemove}
                className={cn(
                  iconLabelClass,
                  'h-8 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-xs font-semibold text-[var(--color-ink)] hover:border-[var(--color-border-strong)]',
                )}
              >
                <span>{chip.label}</span>
                <X className="h-3 w-3 opacity-60" aria-hidden />
              </button>
            ))}
          </div>

          {error ? (
            <div className="mt-10 rounded-[var(--radius-lg)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-soft)] px-5 py-8 text-center">
              <p className="text-sm font-semibold text-[var(--color-danger)]">
                {t('places:browseLoadFailed')}
              </p>
              <p className="mt-1 text-sm text-[var(--color-body)]">{error}</p>
              <Button
                className="mt-4"
                variant="secondary"
                onClick={() => setReloadToken((n) => n + 1)}
              >
                {t('common:retry')}
              </Button>
            </div>
          ) : loading ? (
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="overflow-hidden rounded-[var(--radius-lg)] bg-[var(--color-surface)] ring-1 ring-[var(--color-border)]/70"
                >
                  <div className="aspect-[4/3] animate-pulse bg-[var(--color-surface-soft)]" />
                  <div className="space-y-2 p-4">
                    <div className="h-4 w-3/4 animate-pulse rounded bg-[var(--color-surface-soft)]" />
                    <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--color-surface-soft)]" />
                  </div>
                </div>
              ))}
            </div>
          ) : places.length === 0 ? (
            <div className="mt-10 rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-12 text-center">
              <p className="text-base font-semibold text-[var(--color-ink)]">
                {q.trim()
                  ? t('places:browseNoSearchResults')
                  : t('places:browseNoFilterResults')}
              </p>
              <p className="mt-1.5 text-sm text-[var(--color-muted)]">
                {t('places:browseEmptyHint')}
              </p>
              {activeFilterCount > 0 || q.trim() ? (
                <Button className="mt-5" variant="secondary" onClick={resetFilters}>
                  {t('places:browseResetFilters')}
                </Button>
              ) : null}
            </div>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {places.map((place) => (
                  <PlaceCard
                    key={place.id}
                    place={place}
                    variant="discovery"
                    className="h-full"
                    isOwner={Boolean(user?.id && place.createdBy?.id === user.id)}
                    onLikeChange={(liked, count) => {
                      setPlaces((prev) =>
                        prev.map((p) =>
                          p.id === place.id ? { ...p, likedByMe: liked, likeCount: count } : p,
                        ),
                      );
                    }}
                    onSaveChange={(saved) => {
                      setPlaces((prev) =>
                        prev.map((p) => (p.id === place.id ? { ...p, savedByMe: saved } : p)),
                      );
                    }}
                    onUpdated={(patch) => {
                      setPlaces((prev) =>
                        prev.map((p) => (p.id === place.id ? { ...p, ...patch } : p)),
                      );
                    }}
                    onDeleted={() => setReloadToken((n) => n + 1)}
                  />
                ))}
              </div>

              {pageCount > 1 ? (
                <Pagination
                  page={page}
                  pageCount={pageCount}
                  onChange={(nextPage) =>
                    writeParams({ page: String(nextPage) }, { scrollResults: true })
                  }
                />
              ) : null}
            </>
          )}
        </section>
      </div>

      <PublicFooter />

      {filtersOpen ? (
        <div className="fixed inset-0 z-[80] lg:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-[var(--color-overlay)]"
            aria-label={t('common:close')}
            onClick={() => setFiltersOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-[min(100%,22rem)] flex-col bg-[var(--color-surface)] shadow-[var(--shadow-medium)]">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
              <p className="text-sm font-semibold text-[var(--color-ink)]">
                {t('places:browseFilters')}
              </p>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('common:close')}
                onClick={() => setFiltersOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-5">{filterPanel}</div>
            <div className="border-t border-[var(--color-border)] p-4">
              <Button className="w-full" onClick={() => setFiltersOpen(false)}>
                {t('places:browseShowResults', { count: total })}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-semibold tracking-[0.08em] text-[var(--color-muted)] uppercase">
        {title}
      </h3>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function ToggleFilter({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-2 py-2 text-sm transition',
        checked
          ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
          : 'text-[var(--color-body)] hover:bg-[var(--color-surface-soft)]',
      )}
    >
      <span
        className={cn(
          'inline-flex h-4 w-4 items-center justify-center rounded-[3px] border',
          checked
            ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]'
            : 'border-[var(--color-border-strong)] bg-[var(--color-surface)]',
        )}
        aria-hidden
      >
        {checked ? <Check className="h-3 w-3" strokeWidth={3} /> : null}
      </span>
      <input
        type="checkbox"
        className="sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{label}</span>
    </label>
  );
}

function Pagination({
  page,
  pageCount,
  onChange,
}: {
  page: number;
  pageCount: number;
  onChange: (page: number) => void;
}) {
  const { t } = useTranslation(['common', 'places']);
  const items = buildPaginationItems(page, pageCount);

  return (
    <nav
      className="mt-8 flex flex-wrap items-center justify-center gap-1.5"
      aria-label={t('places:browsePagination')}
    >
      <button
        type="button"
        aria-label={t('common:previous')}
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        className={cn(
          'inline-flex size-9 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)]',
          'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-[var(--shadow-low)] transition',
          'hover:bg-[var(--color-surface-soft)] disabled:cursor-not-allowed disabled:opacity-45',
        )}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
      </button>

      {items.map((item, idx) =>
        item === 'ellipsis' ? (
          <span
            key={`e-${idx}`}
            className="inline-flex h-9 min-w-5 items-center justify-center px-1 text-sm text-[var(--color-muted)]"
            aria-hidden
          >
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            aria-label={t('places:browsePage', { page: item, defaultValue: `Page ${item}` })}
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onChange(item)}
            className={cn(
              'inline-flex h-9 min-w-9 items-center justify-center rounded-[var(--radius-sm)] border px-2 text-sm font-semibold transition',
              item === page
                ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-[var(--shadow-low)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)]',
            )}
          >
            {item}
          </button>
        ),
      )}

      <button
        type="button"
        aria-label={t('common:next')}
        disabled={page >= pageCount}
        onClick={() => onChange(page + 1)}
        className={cn(
          'inline-flex size-9 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)]',
          'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-[var(--shadow-low)] transition',
          'hover:bg-[var(--color-surface-soft)] disabled:cursor-not-allowed disabled:opacity-45',
        )}
      >
        <ChevronRight className="h-4 w-4" aria-hidden />
      </button>
    </nav>
  );
}
