import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Search, X } from 'lucide-react-native';
import { suggestPlaces, type MapboxSearchSuggestion } from '@hiddengems/api/mapbox';
import type { PlaceSummary } from '@hiddengems/types';
import { useAppChrome } from '@/components/providers/AppProviders';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { Text } from '@/components/ui/Text';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import { searchCommunityPlaces } from '@/lib/places-search';
import { getMapboxToken } from '@/lib/env';
import { theme } from '@/constants/theme';

type SearchListItem =
  | { kind: 'community'; place: PlaceSummary }
  | { kind: 'mapbox'; suggestion: MapboxSearchSuggestion };

/**
 * Inline explore search — TextInput lives in the top pill; results drop under it.
 */
export function ExploreSearchOverlay({
  onSelectPlace,
  onSelectMapLocation,
  onActiveChange,
  dismissSignal = 0,
}: {
  onSelectPlace: (place: PlaceSummary) => void;
  onSelectMapLocation: (suggestion: MapboxSearchSuggestion) => void;
  /** True while the field is focused / results are open. */
  onActiveChange?: (active: boolean) => void;
  /** Bump to force-dismiss (blur + close results) without clearing the query. */
  dismissSignal?: number;
}) {
  const { t, i18n } = useTranslation(['navigation', 'common', 'places']);
  const { colors } = useAppChrome();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [focused, setFocused] = useState(false);
  const [items, setItems] = useState<SearchListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastDismiss = useRef(dismissSignal);

  const showResults = focused && (debounced.length >= 2 || loading || !!error);
  const active = focused;

  useEffect(() => {
    onActiveChange?.(active);
  }, [active, onActiveChange]);

  useEffect(() => {
    if (dismissSignal === lastDismiss.current) return;
    lastDismiss.current = dismissSignal;
    if (blurTimer.current) clearTimeout(blurTimer.current);
    Keyboard.dismiss();
    setFocused(false);
  }, [dismissSignal]);

  useEffect(() => {
    const handle = setTimeout(() => setDebounced(query.trim()), 200);
    return () => clearTimeout(handle);
  }, [query]);

  useEffect(() => {
    abortRef.current?.abort();
    if (debounced.length < 2) {
      setItems([]);
      setError(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);

    const token = getMapboxToken();
    let community: PlaceSummary[] = [];
    let mapbox: MapboxSearchSuggestion[] = [];
    let communityDone = false;
    let mapboxDone = false;

    const publish = () => {
      if (controller.signal.aborted) return;
      setItems([
        ...community.map((place) => ({ kind: 'community' as const, place })),
        ...mapbox
          .filter((item) => item.coordinates != null)
          .map((suggestion) => ({ kind: 'mapbox' as const, suggestion })),
      ]);
      if (communityDone && mapboxDone) setLoading(false);
    };

    const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T> =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('timeout')), ms);
        promise.then(
          (value) => {
            clearTimeout(timer);
            resolve(value);
          },
          (err) => {
            clearTimeout(timer);
            reject(err);
          },
        );
      });

    // Run sources independently — never block Mapbox on a slow/hung local Supabase.
    void withTimeout(
      searchCommunityPlaces(debounced, { limit: 12, signal: controller.signal }),
      4000,
    )
      .then((rows) => {
        if (controller.signal.aborted) return;
        community = rows;
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (__DEV__) console.warn('[search] community', err);
        community = [];
      })
      .finally(() => {
        communityDone = true;
        publish();
      });

    void (token
      ? suggestPlaces({
          config: { accessToken: token },
          query: debounced,
          language: i18n.language.split('-')[0] ?? i18n.language,
          limit: 6,
          signal: controller.signal,
        })
      : Promise.resolve([] as MapboxSearchSuggestion[]))
      .then((rows) => {
        if (controller.signal.aborted) return;
        mapbox = rows;
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (__DEV__) console.warn('[search] mapbox', err);
        mapbox = [];
        // Only surface an error when Mapbox fails and we have nothing else yet.
        if (communityDone && community.length === 0) {
          setError(t('common:retry'));
        }
      })
      .finally(() => {
        mapboxDone = true;
        publish();
      });

    return () => controller.abort();
  }, [debounced, i18n.language, t]);

  useEffect(() => {
    return () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    };
  }, []);

  const clear = () => {
    if (blurTimer.current) clearTimeout(blurTimer.current);
    setQuery('');
    setDebounced('');
    setItems([]);
    setError(null);
    setFocused(false);
    Keyboard.dismiss();
  };

  return (
    <View style={styles.root}>
      <View
        style={[
          styles.searchPill,
          {
            backgroundColor: colors.surface,
            borderColor: focused ? colors.primary : colors.border,
          },
          focused ? styles.searchPillFocused : null,
        ]}
      >
        <Search size={18} color={focused ? colors.primary : colors.textMuted} />
        <AppTextInput
          value={query}
          onChangeText={setQuery}
          onFocus={() => {
            if (blurTimer.current) clearTimeout(blurTimer.current);
            setFocused(true);
          }}
          onBlur={() => {
            // Delay so result row presses register before blur closes the list.
            blurTimer.current = setTimeout(() => setFocused(false), 180);
          }}
          placeholder={t('navigation:searchPlaceholderShort')}
          placeholderTextColor={colors.textSubtle}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
          style={styles.input}
          accessibilityLabel={t('navigation:searchFloating')}
        />
        {loading ? <ActivityIndicator size="small" color={colors.primary} /> : null}
        {query.length > 0 ? (
          <Pressable accessibilityRole="button" onPress={clear} hitSlop={10}>
            <X size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      {showResults ? (
        <View
          style={[
            styles.results,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          {error ? (
            <Text variant="bodySm" tone="danger" style={styles.message}>
              {error}
            </Text>
          ) : null}

          <FlatList
            data={items}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item, index) =>
              item.kind === 'community'
                ? `c-${item.place.id}`
                : `m-${item.suggestion.mapboxId ?? item.suggestion.name}-${index}`
            }
            style={styles.list}
            ListEmptyComponent={
              debounced.length >= 2 && !loading ? (
                <Text variant="bodySm" tone="muted" style={styles.message}>
                  {t('navigation:contributeNoPlacesFound')}
                </Text>
              ) : (
                <View />
              )
            }
            renderItem={({ item }) => {
              if (item.kind === 'community') {
                const place = item.place;
                return (
                  <Pressable
                    onPress={() => {
                      onSelectPlace(place);
                      clear();
                    }}
                    style={[styles.row, { borderColor: colors.border }]}
                  >
                    <Text variant="meta" tone="primary">
                      {t('navigation:communityResult')}
                    </Text>
                    <Text variant="labelMd">{place.name}</Text>
                    <Text variant="bodySm" tone="muted" numberOfLines={1}>
                      {formatPlaceLocationLine(place, i18n.language)}
                    </Text>
                  </Pressable>
                );
              }
              const suggestion = item.suggestion;
              return (
                <Pressable
                  onPress={() => {
                    onSelectMapLocation(suggestion);
                    clear();
                  }}
                  style={[styles.row, { borderColor: colors.border }]}
                >
                  <Text variant="meta" tone="muted">
                    {t('navigation:mapResult')}
                  </Text>
                  <Text variant="labelMd">{suggestion.name}</Text>
                  {suggestion.fullAddress ? (
                    <Text variant="bodySm" tone="muted" numberOfLines={1}>
                      {suggestion.fullAddress}
                    </Text>
                  ) : null}
                </Pressable>
              );
            }}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    zIndex: 20,
  },
  searchPill: {
    minHeight: theme.interaction.touchTargetMin,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: 1.5,
    ...theme.shadows.medium,
  },
  searchPillFocused: {
    ...theme.shadows.high,
  },
  input: {
    flex: 1,
    minHeight: theme.interaction.touchTargetMin - 8,
    paddingVertical: theme.spacing.xs,
  },
  results: {
    marginTop: theme.spacing.xs,
    maxHeight: 320,
    borderRadius: theme.radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    ...theme.shadows.medium,
  },
  list: {
    flexGrow: 0,
  },
  row: {
    gap: 2,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  message: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
});
