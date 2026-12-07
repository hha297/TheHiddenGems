'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  ChevronLeft,
  ChevronRight,
  FolderHeart,
  Filter,
  LocateFixed,
  Search,
  X,
} from 'lucide-react';
import { CollectionCard } from '@/components/collections/CollectionCard';
import { AppContentContainer } from '@/components/layout/AppContentContainer';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { PublicFooter } from '@/components/marketing/PublicFooter';
import { Button } from '@/components/ui/button';
import { CountryFlag } from '@/components/ui/country-flag';
import { iconLabelClass } from '@/components/ui/icon-label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { track } from '@/lib/analytics';
import {
  BROWSE_COLLECTIONS_SORT_OPTIONS,
  browseCollections,
  fetchFeaturedCollections,
  type BrowseCollectionsSort,
  type CollectionDiscoveryCard,
} from '@/lib/browse-collections';
import {
  COLLECTION_DISCOVERY_THEMES,
  getThemeById,
  type CollectionDiscoveryThemeId,
} from '@/lib/collection-discovery-themes';
import { getCategoryIcon } from '@/lib/category-icons';
import { formatCountryName } from '@/lib/format-place-location';
import { geoProvider } from '@/lib/geo';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 24;
const NEAR_RADIUS_M = 75000;

/** Fills the row: one card expands; many cards share space evenly. */
const CARD_GRID =
  'grid grid-cols-1 gap-5 sm:grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]';

type SectionKey = 'featured' | 'trending' | 'recent' | 'explore';

function parseSort(raw: string | null): BrowseCollectionsSort {
  const allowed = new Set(BROWSE_COLLECTIONS_SORT_OPTIONS.map((o) => o.value));
  if (raw && allowed.has(raw as BrowseCollectionsSort)) return raw as BrowseCollectionsSort;
  return 'recommended';
}

function parsePage(raw: string | null): number {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

function parseMinPlaces(raw: string | null): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

export function CollectionsDiscoveryView() {
  const { t, i18n } = useTranslation(['places', 'auth', 'common', 'navigation']);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const requestIdRef = useRef(0);
  const openedTracked = useRef(false);
  const locale = i18n.language || 'en';

  const q = searchParams.get('q') ?? '';
  const themeId = searchParams.get('theme') as CollectionDiscoveryThemeId | null;
  const country = searchParams.get('country');
  const locality = searchParams.get('city') ?? searchParams.get('locality');
  const minPlaces = parseMinPlaces(searchParams.get('minPlaces'));
  const near = searchParams.get('near') === '1';
  const sort = parseSort(searchParams.get('sort'));
  const page = parsePage(searchParams.get('page'));
  const theme = getThemeById(themeId);

  const [searchInput, setSearchInput] = useState(q);
  const [collections, setCollections] = useState<CollectionDiscoveryCard[]>([]);
  const [featured, setFeatured] = useState<CollectionDiscoveryCard[]>([]);
  const [trending, setTrending] = useState<CollectionDiscoveryCard[]>([]);
  const [recent, setRecent] = useState<CollectionDiscoveryCard[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [nearCoords, setNearCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [nearError, setNearError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const hasActiveQuery = Boolean(
    q || theme || country || locality || minPlaces || near || sort !== 'recommended' || page > 1,
  );

  const updateParams = useCallback(
    (patch: Record<string, string | null>, options?: { replace?: boolean }) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(patch)) {
        if (value === null || value === '') next.delete(key);
        else next.set(key, value);
      }
      if (!('page' in patch)) next.delete('page');
      const qs = next.toString();
      const href = qs ? `${pathname}?${qs}` : pathname;
      if (options?.replace) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    if (openedTracked.current) return;
    openedTracked.current = true;
    track('collections_discovery_opened');
  }, []);

  useEffect(() => {
    const handle = window.setTimeout(() => {
      const trimmed = searchInput.trim();
      if (trimmed === q) return;
      updateParams({ q: trimmed || null }, { replace: true });
      if (trimmed.length >= 2) {
        track('collection_search_performed', { q_length: trimmed.length });
      }
    }, 320);
    return () => window.clearTimeout(handle);
  }, [searchInput, q, updateParams]);

  useEffect(() => {
    if (!near) {
      setNearCoords(null);
      setNearError(null);
      return;
    }
    if (nearCoords || locating) return;
    setLocating(true);
    setNearError(null);
    if (!navigator.geolocation) {
      setNearError(t('places:collectionsNearUnsupported'));
      setLocating(false);
      updateParams({ near: null });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setNearCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setNearError(t('places:collectionsNearDenied'));
        setLocating(false);
        updateParams({ near: null });
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }, [near, nearCoords, locating, t, updateParams]);

  const loadBrowse = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const result = await browseCollections({
        q: q || undefined,
        categories: theme?.categorySlugs,
        country: country || undefined,
        locality: locality || undefined,
        minPlaces: minPlaces ?? undefined,
        nearLat: near && nearCoords ? nearCoords.lat : undefined,
        nearLng: near && nearCoords ? nearCoords.lng : undefined,
        nearRadiusM: near && nearCoords ? NEAR_RADIUS_M : undefined,
        sort,
        page,
        pageSize: PAGE_SIZE,
      });
      if (requestId !== requestIdRef.current) return;
      setCollections(result.collections);
      setTotal(result.total);
    } catch {
      if (requestId !== requestIdRef.current) return;
      setError(t('places:collectionsDiscoveryError'));
      setCollections([]);
      setTotal(0);
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [q, theme, country, locality, minPlaces, near, nearCoords, sort, page, t]);

  useEffect(() => {
    if (near && !nearCoords) return;
    void loadBrowse();
  }, [loadBrowse, near, nearCoords]);

  useEffect(() => {
    if (hasActiveQuery) return;
    let cancelled = false;
    async function loadSections() {
      try {
        const [feat, trend, fresh] = await Promise.all([
          fetchFeaturedCollections(4),
          browseCollections({ sort: 'trending', page: 1, pageSize: 6 }),
          browseCollections({ sort: 'recent', page: 1, pageSize: 6 }),
        ]);
        if (cancelled) return;
        setFeatured(feat);
        setTrending(trend.collections);
        setRecent(fresh.collections);
      } catch {
        if (cancelled) return;
        setFeatured([]);
        setTrending([]);
        setRecent([]);
      }
    }
    void loadSections();
    return () => {
      cancelled = true;
    };
  }, [hasActiveQuery]);

  const pageCount = total === 0 ? 0 : Math.ceil(total / PAGE_SIZE);
  const activeFilterCount = [country, locality, minPlaces, near || null].filter(Boolean).length;

  const chips = useMemo(() => {
    const items: Array<{
      id: string;
      label: string;
      code?: string;
      onRemove: () => void;
    }> = [];
    if (theme) {
      items.push({
        id: 'theme',
        label: t(`places:${theme.labelKey}`),
        onRemove: () => {
          track('collection_filter_applied', { filter: 'theme', value: null });
          updateParams({ theme: null });
        },
      });
    }
    if (country) {
      items.push({
        id: 'country',
        label: formatCountryName(country, locale) ?? country,
        code: country,
        onRemove: () => updateParams({ country: null }),
      });
    }
    if (locality) {
      items.push({
        id: 'city',
        label: locality,
        onRemove: () => updateParams({ city: null, locality: null }),
      });
    }
    if (minPlaces) {
      items.push({
        id: 'minPlaces',
        label: t('places:collectionsMinPlacesChip', { count: minPlaces }),
        onRemove: () => updateParams({ minPlaces: null }),
      });
    }
    if (near) {
      items.push({
        id: 'near',
        label: t('places:collectionsNearYou'),
        onRemove: () => updateParams({ near: null }),
      });
    }
    return items;
  }, [theme, country, locality, minPlaces, near, t, updateParams, locale]);

  const countryOptions = useMemo(() => {
    return geoProvider
      .listCountries()
      .filter((entry) => entry.isIso)
      .map((entry) => {
        const name = formatCountryName(entry.code, locale) ?? entry.name;
        return {
          value: entry.code,
          label: name,
          keywords: [
            entry.code,
            entry.name,
            entry.officialName,
            name,
            ...(entry.aliases ?? []),
          ]
            .filter(Boolean)
            .join(' '),
          leading: <CountryFlag code={entry.code} title={name} />,
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label, locale));
  }, [locale]);

  function onSearchSubmit(event: FormEvent) {
    event.preventDefault();
    updateParams({ q: searchInput.trim() || null });
  }

  function clearAllFilters() {
    setSearchInput('');
    updateParams({
      theme: null,
      country: null,
      city: null,
      locality: null,
      minPlaces: null,
      near: null,
      sort: null,
      q: null,
    });
  }

  function markSaved(collectionId: string, saved: boolean) {
    const patch = (list: CollectionDiscoveryCard[]) =>
      list.map((item) => (item.id === collectionId ? { ...item, savedByMe: saved } : item));
    setCollections(patch);
    setFeatured(patch);
    setTrending(patch);
    setRecent(patch);
  }

  function renderSection(
    key: SectionKey,
    title: string,
    items: CollectionDiscoveryCard[],
    options?: { featuredLayout?: boolean },
  ) {
    if (items.length === 0) return null;
    const featuredLead = Boolean(options?.featuredLayout && items[0]);
    const rest = featuredLead ? items.slice(1) : items;

    return (
      <section key={key} className="space-y-5">
        <div className="flex items-end justify-between gap-3 border-b border-[var(--color-border)] pb-3">
          <h2 className="text-lg font-semibold tracking-tight text-[var(--color-ink)] sm:text-xl">
            {title}
          </h2>
          <span className="text-xs tabular-nums text-[var(--color-muted)]">{items.length}</span>
        </div>

        {featuredLead ? (
          <CollectionCard
            collection={items[0]!}
            featured
            onSavedChange={markSaved}
            className="w-full"
          />
        ) : null}

        {rest.length > 0 ? (
          <div className={CARD_GRID}>
            {rest.map((collection) => (
              <CollectionCard
                key={`${key}-${collection.id}`}
                collection={collection}
                onSavedChange={markSaved}
              />
            ))}
          </div>
        ) : null}
      </section>
    );
  }

  const homeHasContent = featured.length > 0 || trending.length > 0 || recent.length > 0;
  const showEmptyHome = !hasActiveQuery && !loading && !homeHasContent;

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--color-canvas)] text-[var(--color-ink)]">
      <SiteHeader contextLabel={t('places:collectionsDiscoverTitle')} />

      <AppContentContainer
        as="main"
        className="flex flex-1 flex-col px-4 pt-8 pb-16 sm:px-6 lg:px-8"
      >
        {/* Hero — one composition */}
        <header className="mb-8 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-2xl space-y-3">
              <p className="text-[11px] font-semibold tracking-[0.12em] text-[var(--color-primary)] uppercase">
                {t('places:collectionsDiscoverEyebrow', { defaultValue: 'Curated discoveries' })}
              </p>
              <h1 className="text-3xl leading-[1.08] font-semibold tracking-tight text-[var(--color-ink)] sm:text-4xl">
                {t('places:collectionsDiscoverTitle')}
              </h1>
              <p className="text-[15px] leading-relaxed text-[var(--color-body)] sm:text-base">
                {t('places:collectionsDiscoverSubtitle')}
              </p>
            </div>
            <Link
              href="/profile?tab=collections"
              className={cn(
                iconLabelClass,
                'shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm font-semibold text-[var(--color-primary)] transition hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-soft)]',
              )}
            >
              <FolderHeart className="h-4 w-4" />
              {t('auth:myCollections')}
            </Link>
          </div>

          {/* Search + themes + filters as one linked control surface */}
          <form
            onSubmit={onSearchSubmit}
            className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-low)]"
            role="search"
          >
            <label className="relative block border-b border-[var(--color-border)]">
              <span className="sr-only">{t('places:collectionsSearchPlaceholder')}</span>
              <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]" />
              <input
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder={t('places:collectionsSearchPlaceholder')}
                className="h-14 w-full bg-transparent pr-12 pl-12 text-sm text-[var(--color-ink)] outline-none placeholder:text-[var(--color-muted)]"
              />
              {searchInput ? (
                <button
                  type="button"
                  className="absolute top-1/2 right-3 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
                  aria-label={t('common:clear')}
                  onClick={() => {
                    setSearchInput('');
                    updateParams({ q: null });
                  }}
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </label>

            <div className="flex flex-wrap items-center gap-2 border-b border-[var(--color-border)] px-3 py-3 sm:px-4">
              <div className="w-full min-w-[12rem] sm:w-[14rem] sm:flex-none">
                <Select
                  value={sort}
                  onValueChange={(value) => {
                    track('collection_filter_applied', { filter: 'sort', value });
                    updateParams({ sort: value === 'recommended' ? null : value });
                  }}
                  aria-label={t('places:collectionsSortLabel')}
                  options={BROWSE_COLLECTIONS_SORT_OPTIONS.map((option) => ({
                    value: option.value,
                    label: t(`places:${option.labelKey}`),
                  }))}
                />
              </div>

              <Button
                type="button"
                variant="outline"
                className="h-11 gap-2"
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((open) => !open)}
              >
                <span className={cn(iconLabelClass, 'gap-1.5')}>
                  <Filter className="h-4 w-4" />
                  <span>{t('navigation:filters')}</span>
                </span>
                {activeFilterCount > 0 ? (
                  <span
                    className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent)] px-1.5 text-[11px] font-bold leading-none text-[var(--color-ink)] tabular-nums no-underline"
                    aria-hidden
                  >
                    {activeFilterCount}
                  </span>
                ) : null}
              </Button>

              <Button
                type="button"
                variant={near ? 'primary' : 'outline'}
                className={cn(iconLabelClass, 'h-11')}
                disabled={locating}
                onClick={() => {
                  track('collection_filter_applied', { filter: 'near', value: near ? null : '1' });
                  updateParams({ near: near ? null : '1' });
                }}
              >
                <LocateFixed className="h-4 w-4" />
                {t('places:collectionsNearYou')}
              </Button>
            </div>

            {filtersOpen ? (
              <div className="relative border-b border-[var(--color-border)] bg-[var(--color-surface-soft)]/60 px-3 py-4 sm:px-4">
                {activeFilterCount > 0 ? (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] transition hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)] sm:top-4 sm:right-4"
                    aria-label={t('common:clearAll')}
                    title={t('common:clearAll')}
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                ) : null}

                <div
                  className={cn(
                    'grid grid-cols-1 items-start gap-4 sm:grid-cols-2',
                    activeFilterCount > 0 && 'pr-10',
                  )}
                >
                  <div className="grid min-w-0 grid-rows-[1.25rem_2.75rem] gap-1.5">
                    <p className="text-sm leading-5 font-medium text-[var(--color-body)]">
                      {t('places:collectionsFilterCountry')}
                    </p>
                    <SearchableSelect
                      value={country ?? ''}
                      onValueChange={(value) => {
                        const next = value || null;
                        track('collection_filter_applied', { filter: 'country', value: next });
                        updateParams({ country: next });
                      }}
                      placeholder={t('places:collectionsAnyCountry')}
                      searchPlaceholder={t('places:browseSearchCountry')}
                      emptyText={t('places:browseNoCountryMatches')}
                      aria-label={t('places:collectionsFilterCountry')}
                      className="h-11 w-full"
                      options={[
                        {
                          value: '',
                          label: t('places:collectionsAnyCountry'),
                        },
                        ...countryOptions,
                      ]}
                    />
                  </div>

                  <div className="grid min-w-0 grid-rows-[1.25rem_2.75rem] gap-1.5">
                    <p className="text-sm leading-5 font-medium text-[var(--color-body)]">
                      {t('places:collectionsFilterMinPlaces')}
                    </p>
                    <Select
                      value={minPlaces ? String(minPlaces) : 'any'}
                      onValueChange={(value) =>
                        updateParams({ minPlaces: value === 'any' ? null : value })
                      }
                      className="h-11 w-full"
                      options={[
                        { value: 'any', label: t('places:collectionsAnySize') },
                        { value: '3', label: t('places:collectionsSizeSmall') },
                        { value: '5', label: t('places:collectionsSizeMedium') },
                        { value: '10', label: t('places:collectionsSizeLarge') },
                      ]}
                    />
                  </div>
                </div>
              </div>
            ) : null}

            {/* Themes — wrap, no horizontal overflow scrollbar */}
            <div className="space-y-3 px-3 py-4 sm:px-4">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-xs font-semibold tracking-[0.08em] text-[var(--color-muted)] uppercase">
                  {t('places:collectionsExploreThemes')}
                </h2>
                {theme ? (
                  <button
                    type="button"
                    className="text-xs font-medium text-[var(--color-primary)] hover:underline"
                    onClick={() => updateParams({ theme: null })}
                  >
                    {t('common:clear')}
                  </button>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                {COLLECTION_DISCOVERY_THEMES.map((item) => {
                  const Icon = getCategoryIcon(item.icon);
                  const active = theme?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      title={t(`places:${item.descriptionKey}`)}
                      onClick={() => {
                        track('collection_filter_applied', {
                          filter: 'theme',
                          value: active ? null : item.id,
                        });
                        updateParams({ theme: active ? null : item.id });
                      }}
                      className={cn(
                        iconLabelClass,
                        'h-9 rounded-[var(--radius-sm)] border px-3 text-sm transition',
                        active
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                          : 'border-[var(--color-border)] bg-[var(--color-canvas)] text-[var(--color-body)] hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]',
                      )}
                    >
                      {Icon ? <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden /> : null}
                      {t(`places:${item.labelKey}`)}
                    </button>
                  );
                })}
              </div>
            </div>

            {chips.length > 0 ? (
              <div className="flex flex-wrap gap-2 border-t border-[var(--color-border)] bg-[var(--color-surface-soft)]/50 px-3 py-3 sm:px-4">
                {chips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={chip.onRemove}
                    className={cn(
                      iconLabelClass,
                      'h-8 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-ink)] hover:border-[var(--color-border-strong)]',
                    )}
                  >
                    {chip.id === 'country' && chip.code ? (
                      <CountryFlag code={chip.code} className="h-3 w-4" />
                    ) : null}
                    {chip.label}
                    <X className="h-3 w-3 opacity-60" aria-hidden />
                  </button>
                ))}
              </div>
            ) : null}

            {nearError ? (
              <p className="border-t border-[var(--color-border)] px-4 py-3 text-sm text-[var(--color-danger)]" role="status">
                {nearError}
              </p>
            ) : null}
          </form>
        </header>

        {/* Results */}
        <div className="flex-1 space-y-14">
          {!hasActiveQuery ? (
            <>
              {loading && !homeHasContent ? <DiscoverySkeleton /> : null}
              {renderSection('featured', t('places:collectionsFeatured'), featured, {
                featuredLayout: true,
              })}
              {showEmptyHome ? (
                <EmptyDiscovery
                  title={t('places:collectionsEmptyTitle')}
                  body={t('places:collectionsEmptyBody')}
                />
              ) : null}
              {renderSection('trending', t('places:collectionsTrending'), trending)}
              {renderSection('recent', t('places:collectionsRecentlyPublished'), recent)}
              {collections.length > 0
                ? renderSection('explore', t('places:collectionsWorthExploring'), collections)
                : null}
            </>
          ) : (
            <section className="space-y-5">
              <div className="flex items-end justify-between gap-3 border-b border-[var(--color-border)] pb-3">
                <h2 className="text-lg font-semibold tracking-tight text-[var(--color-ink)] sm:text-xl">
                  {t('places:collectionsResultsHeading')}
                </h2>
                <p className="text-sm text-[var(--color-muted)]">
                  {loading
                    ? t('common:loading')
                    : t('places:collectionsResultsCount', { count: total })}
                </p>
              </div>

              {loading ? (
                <DiscoverySkeleton />
              ) : error ? (
                <EmptyDiscovery title={t('places:collectionsDiscoveryError')} body={error} />
              ) : collections.length === 0 ? (
                <EmptyDiscovery
                  title={t('places:collectionsNoResultsTitle')}
                  body={t('places:collectionsNoResultsBody')}
                />
              ) : (
                <div className={CARD_GRID}>
                  {collections.map((collection) => (
                    <CollectionCard
                      key={collection.id}
                      collection={collection}
                      onSavedChange={markSaved}
                    />
                  ))}
                </div>
              )}

              {pageCount > 1 ? (
                <div className="flex items-center justify-center gap-3 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={page <= 1}
                    className={iconLabelClass}
                    onClick={() => updateParams({ page: String(page - 1) })}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    {t('common:previous')}
                  </Button>
                  <span className="text-sm text-[var(--color-muted)]">
                    {t('places:collectionsPageOf', { page, pageCount })}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={page >= pageCount}
                    className={iconLabelClass}
                    onClick={() => updateParams({ page: String(page + 1) })}
                  >
                    {t('common:next')}
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              ) : null}
            </section>
          )}
        </div>
      </AppContentContainer>

      <PublicFooter />
    </div>
  );
}

function EmptyDiscovery({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-[var(--radius-lg)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface)]/70 px-6 py-16 text-center">
      <h3 className="text-lg font-semibold text-[var(--color-ink)]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--color-muted)]">
        {body}
      </p>
    </div>
  );
}

function DiscoverySkeleton() {
  return (
    <div className={CARD_GRID} aria-busy aria-label="Loading">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface)]"
        >
          <Skeleton waveIndex={index} className="aspect-[16/10] w-full rounded-none" />
          <div className="space-y-3 p-4">
            <Skeleton waveIndex={index + 1} className="h-4 w-3/4" />
            <Skeleton waveIndex={index + 2} className="h-3 w-full" />
            <Skeleton waveIndex={index + 3} className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
