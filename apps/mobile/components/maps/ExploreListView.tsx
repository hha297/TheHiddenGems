import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownAZ,
  ArrowUpAZ,
  BadgeCheck,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Filter,
  Heart,
  History,
  Images,
  RefreshCw,
  Search,
  Sparkles,
  TrendingUp,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { PLACE_CATEGORIES, type PlaceCategorySlug } from '@hiddengems/categories';
import { buildPaginationItems } from '@hiddengems/core';
import { PlaceCard } from '@/components/place/PlaceCard';
import {
  ViewModeToggle,
  type ExploreViewMode,
} from '@/components/maps/ViewModeToggle';
import { useAppChrome } from '@/components/providers/AppProviders';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { BounceLoader } from '@/components/ui/BounceLoader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Text } from '@/components/ui/Text';
import {
  BROWSE_SORT_OPTIONS,
  browsePlaces,
  type BrowseSort,
  type DiscoverPlaceCard,
} from '@/lib/browse-places';
import {
  advancedFiltersActive,
  type AdvancedMapFilters,
} from '@/lib/filter-places';
import { formatCountryName } from '@/lib/format-place-location';
import { theme } from '@/constants/theme';

const PAGE_SIZE = 10;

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

type ActiveChip = {
  id: string;
  label: string;
  onRemove: () => void;
};

export function ExploreListView({
  categories,
  onChangeCategories,
  advancedFilters,
  onChangeAdvanced,
  topInset,
  viewMode,
  onViewModeChange,
  onOpenFilters,
}: {
  categories: PlaceCategorySlug[];
  onChangeCategories: (next: PlaceCategorySlug[]) => void;
  advancedFilters: AdvancedMapFilters;
  onChangeAdvanced: (next: AdvancedMapFilters) => void;
  topInset: number;
  viewMode: ExploreViewMode;
  onViewModeChange: (mode: ExploreViewMode) => void;
  onOpenFilters: () => void;
}) {
  const { colors } = useAppChrome();
  const { t, i18n } = useTranslation(['places', 'common', 'navigation', 'categories']);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const columns = width >= 640 ? 2 : 1;
  const gap = theme.spacing.md;
  const horizontalPad = theme.spacing.md;
  const cardWidth =
    columns === 1
      ? width - horizontalPad * 2
      : (width - horizontalPad * 2 - gap * (columns - 1)) / columns;

  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<BrowseSort>('recommended');
  const [sortOpen, setSortOpen] = useState(false);
  const [places, setPlaces] = useState<DiscoverPlaceCard[]>([]);
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  /** Keep last known total while loading so the count row never collapses. */
  const [displayTotal, setDisplayTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(searchInput.trim()), 280);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const load = useCallback(
    async (nextPage: number, mode: 'replace' | 'refresh' = 'replace') => {
      if (mode === 'replace') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        const result = await browsePlaces({
          q: query,
          categories,
          countryCode: advancedFilters.countryCode,
          region: advancedFilters.region,
          locality: advancedFilters.locality,
          sort,
          page: nextPage,
          pageSize: PAGE_SIZE,
        });
        const nextPlaces = advancedFilters.requireLocality
          ? result.places.filter((place) => Boolean(place.locality?.trim()))
          : result.places;
        setDisplayTotal(result.total);
        setPage(result.page);
        setPageCount(result.pageCount);
        setPlaces(nextPlaces);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('places:browseLoadFailed'));
        setPlaces([]);
        setPageCount(0);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [
      advancedFilters.countryCode,
      advancedFilters.locality,
      advancedFilters.region,
      advancedFilters.requireLocality,
      categories,
      query,
      sort,
      t,
    ],
  );

  useEffect(() => {
    setPage(1);
    void load(1, 'replace');
  }, [load]);

  const activeFilterCount =
    categories.length +
    (advancedFilters.countryCode ? 1 : 0) +
    (advancedFilters.region ? 1 : 0) +
    (advancedFilters.locality ? 1 : 0) +
    (advancedFilters.requireLocality ? 1 : 0);

  const chips = useMemo<ActiveChip[]>(() => {
    const next: ActiveChip[] = [];
    for (const slug of categories) {
      const def = PLACE_CATEGORIES.find((c) => c.slug === slug);
      next.push({
        id: `cat:${slug}`,
        label: def ? t(`categories:${def.labelKey}`) : slug,
        onRemove: () => onChangeCategories(categories.filter((c) => c !== slug)),
      });
    }
    if (advancedFilters.countryCode) {
      next.push({
        id: 'country',
        label:
          formatCountryName(advancedFilters.countryCode, i18n.language) ??
          advancedFilters.countryCode,
        onRemove: () =>
          onChangeAdvanced({
            ...advancedFilters,
            countryCode: null,
            region: null,
            locality: null,
          }),
      });
    }
    if (advancedFilters.region) {
      next.push({
        id: 'region',
        label: advancedFilters.region,
        onRemove: () =>
          onChangeAdvanced({ ...advancedFilters, region: null, locality: null }),
      });
    }
    if (advancedFilters.locality) {
      next.push({
        id: 'city',
        label: advancedFilters.locality,
        onRemove: () => onChangeAdvanced({ ...advancedFilters, locality: null }),
      });
    }
    if (advancedFilters.requireLocality) {
      next.push({
        id: 'locality-required',
        label: t('navigation:filterHasLocality'),
        onRemove: () =>
          onChangeAdvanced({ ...advancedFilters, requireLocality: false }),
      });
    }
    return next;
  }, [advancedFilters, categories, i18n.language, onChangeAdvanced, onChangeCategories, t]);

  const sortLabel = t(
    `places:${BROWSE_SORT_OPTIONS.find((o) => o.value === sort)?.labelKey ?? 'browseSortRecommended'}`,
  );
  const SortTriggerIcon = SORT_ICONS[sort];
  const filtersLit = activeFilterCount > 0 || advancedFiltersActive(advancedFilters);

  const listHeader = (
    <View style={styles.toolbar}>
      <View style={[styles.searchWrap, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <Search size={16} color={colors.textMuted} />
        <AppTextInput
          value={searchInput}
          onChangeText={setSearchInput}
          placeholder={t('places:browseSearchPlaceholder')}
          style={styles.searchInput}
          returnKeyType="search"
          clearButtonMode="never"
        />
        {searchInput ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common:clear')}
            onPress={() => setSearchInput('')}
            hitSlop={8}
          >
            <X size={16} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.actionsRow}>
        <Pressable
          accessibilityRole="button"
          onPress={onOpenFilters}
          style={[
            styles.actionBtn,
            {
              borderColor: filtersLit ? colors.primary : colors.border,
              backgroundColor: filtersLit ? colors.primarySoft : colors.surface,
            },
          ]}
        >
          <Filter size={16} color={filtersLit ? colors.primary : colors.text} />
          <Text variant="labelMd" style={{ color: filtersLit ? colors.primary : colors.text }}>
            {t('places:browseFilters')}
          </Text>
          {activeFilterCount > 0 ? (
            <View style={[styles.badge, { backgroundColor: colors.primary }]}>
              <Text variant="meta" tone="onPrimary">
                {activeFilterCount}
              </Text>
            </View>
          ) : null}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('places:browseSort')}
          onPress={() => setSortOpen(true)}
          style={[
            styles.actionBtn,
            styles.sortBtn,
            { borderColor: colors.border, backgroundColor: colors.surface },
          ]}
        >
          <SortTriggerIcon size={16} color={colors.textMuted} />
          <Text variant="labelMd" numberOfLines={1} style={styles.sortLabel}>
            {sortLabel}
          </Text>
          <ChevronDown size={16} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={styles.metaRow}>
        <Text
          variant="meta"
          tone="muted"
          style={[styles.resultsCount, loading ? styles.resultsCountLoading : null]}
        >
          {t('places:browseResultsCount', { count: displayTotal })}
        </Text>
        {chips.map((chip) => (
          <Pressable
            key={chip.id}
            onPress={chip.onRemove}
            style={[
              styles.chip,
              { borderColor: colors.border, backgroundColor: colors.surface },
            ]}
          >
            <Text variant="meta" numberOfLines={1}>
              {chip.label}
            </Text>
            <X size={12} color={colors.textMuted} />
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: topInset }]}>
      <View style={[styles.headingBand, { borderBottomColor: colors.border }]}>
        <View style={styles.heading}>
          <View style={styles.headingCopy}>
            <Text variant="headingSm" numberOfLines={2}>
              {t('places:browseTitle')}
            </Text>
            <Text variant="bodySm" tone="muted" numberOfLines={2}>
              {t('places:browseSubtitle')}
            </Text>
          </View>
          <ViewModeToggle
            viewMode={viewMode}
            onViewModeChange={onViewModeChange}
            orientation="horizontal"
          />
        </View>
      </View>

      {error && !loading ? (
        <View style={styles.pad}>
          {listHeader}
          <ErrorState
            title={t('places:browseLoadFailed')}
            body={error}
            retryLabel={t('common:retry')}
            onRetry={() => void load(1, 'replace')}
          />
        </View>
      ) : (
        <FlatList
          key={`grid-${columns}`}
          data={places}
          keyExtractor={(item) => item.id}
          numColumns={columns}
          columnWrapperStyle={columns > 1 ? styles.row : undefined}
          ListHeaderComponent={listHeader}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: Math.max(insets.bottom, theme.spacing.xl) + 24 },
            loading && places.length === 0 ? styles.listFill : null,
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(page, 'refresh')}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            loading ? (
              <BounceLoader label={t('common:loading')} />
            ) : (
              <EmptyState
                title={
                  query
                    ? t('places:browseNoSearchResults')
                    : t('places:browseNoFilterResults')
                }
                body={t('places:browseEmptyHint')}
              />
            )
          }
          ListFooterComponent={
            pageCount > 1 ? (
              <View style={styles.pagination}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common:previous')}
                  disabled={page <= 1 || loading}
                  onPress={() => void load(page - 1)}
                  style={[
                    styles.pageNav,
                    {
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                      opacity: page <= 1 || loading ? 0.45 : 1,
                    },
                  ]}
                >
                  <ChevronLeft size={18} color={colors.text} />
                </Pressable>

                <View style={styles.pageNumbers}>
                  {buildPaginationItems(page, pageCount).map((item, idx) =>
                    item === 'ellipsis' ? (
                      <Text
                        key={`e-${idx}`}
                        variant="meta"
                        tone="muted"
                        style={styles.pageEllipsis}
                      >
                        …
                      </Text>
                    ) : (
                      <Pressable
                        key={item}
                        accessibilityRole="button"
                        accessibilityState={{ selected: item === page }}
                        disabled={loading}
                        onPress={() => void load(item)}
                        style={[
                          styles.pageNum,
                          {
                            borderColor: item === page ? colors.primary : colors.border,
                            backgroundColor:
                              item === page ? colors.primary : colors.surface,
                          },
                        ]}
                      >
                        <Text
                          variant="labelMd"
                          style={{
                            color: item === page ? colors.textOnPrimary : colors.text,
                          }}
                        >
                          {item}
                        </Text>
                      </Pressable>
                    ),
                  )}
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common:next')}
                  disabled={page >= pageCount || loading}
                  onPress={() => void load(page + 1)}
                  style={[
                    styles.pageNav,
                    {
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                      opacity: page >= pageCount || loading ? 0.45 : 1,
                    },
                  ]}
                >
                  <ChevronRight size={18} color={colors.text} />
                </Pressable>
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <View
              style={{
                width: cardWidth,
                alignSelf: columns === 1 ? 'center' : 'stretch',
                marginBottom: theme.spacing.md,
              }}
            >
              <PlaceCard
                place={item}
                onPress={() => router.push(`/places/${item.slug}` as Href)}
                onChanged={(patch) =>
                  setPlaces((prev) =>
                    prev.map((row) => (row.id === item.id ? { ...row, ...patch } : row)),
                  )
                }
                onDeleted={() => void load(page)}
              />
            </View>
          )}
        />
      )}

      <Modal visible={sortOpen} transparent animationType="fade" onRequestClose={() => setSortOpen(false)}>
        <View style={[styles.sortBackdrop, { backgroundColor: colors.overlay }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSortOpen(false)} />
          <View
            style={[
              styles.sortSheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, theme.spacing.lg),
              },
            ]}
          >
            <Text variant="labelMd">{t('places:browseSort')}</Text>
            <ScrollView keyboardShouldPersistTaps="handled">
              {BROWSE_SORT_OPTIONS.map((option) => {
                const active = option.value === sort;
                const Icon = SORT_ICONS[option.value];
                const tint = active ? colors.primary : colors.textMuted;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => {
                      setSort(option.value);
                      setSortOpen(false);
                    }}
                    style={[
                      styles.sortOption,
                      active && { backgroundColor: colors.primarySoft },
                    ]}
                  >
                    <Icon size={18} color={tint} />
                    <Text
                      variant="bodySm"
                      style={{ color: active ? colors.primary : colors.text, flex: 1 }}
                    >
                      {t(`places:${option.labelKey}`)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  headingBand: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: theme.spacing.md,
    paddingBottom: theme.spacing.md,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
  },
  headingCopy: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  toolbar: {
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  searchWrap: {
    height: 44,
    borderRadius: theme.radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 0,
    minHeight: 40,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  actionBtn: {
    height: 44,
    borderRadius: theme.radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sortBtn: {
    flex: 1,
    justifyContent: 'space-between',
  },
  sortLabel: {
    flex: 1,
  },
  badge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: 32,
  },
  resultsCount: {
    minHeight: 18,
    lineHeight: 18,
  },
  resultsCountLoading: {
    opacity: 0.55,
  },
  chip: {
    maxWidth: '100%',
    height: 32,
    borderRadius: theme.radii.full,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  list: {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
  },
  listFill: {
    flexGrow: 1,
  },
  row: {
    gap: theme.spacing.md,
    marginBottom: theme.spacing.md,
    alignItems: 'stretch',
  },
  pad: {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
    flex: 1,
  },
  pagination: {
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  pageNumbers: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 4,
    maxWidth: '78%',
  },
  pageNav: {
    width: 36,
    height: 36,
    borderRadius: theme.radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageNum: {
    minWidth: 36,
    height: 36,
    paddingHorizontal: 8,
    borderRadius: theme.radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageEllipsis: {
    minWidth: 20,
    textAlign: 'center',
    paddingHorizontal: 2,
  },
  sortBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sortSheet: {
    maxHeight: '55%',
    borderTopLeftRadius: theme.radii.lg,
    borderTopRightRadius: theme.radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  sortOption: {
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
});
