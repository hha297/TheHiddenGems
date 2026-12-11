import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { suggestPlaces, type MapboxSearchSuggestion } from '@hiddengems/api/mapbox';
import type { PlaceSummary } from '@hiddengems/types';
import { useAppChrome } from '@/components/providers/AppProviders';
import { TextField } from '@/components/ui/TextField';
import { Text } from '@/components/ui/Text';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import { searchCommunityPlaces } from '@/lib/places-search';
import { getMapboxToken } from '@/lib/env';
import { theme } from '@/constants/theme';

type SearchListItem =
  | { kind: 'community'; place: PlaceSummary }
  | { kind: 'mapbox'; suggestion: MapboxSearchSuggestion };

export function SearchSheet({
  onSelectPlace,
  onSelectMapLocation,
}: {
  onSelectPlace: (place: PlaceSummary) => void;
  onSelectMapLocation: (suggestion: MapboxSearchSuggestion) => void;
}) {
  const { t, i18n } = useTranslation(['navigation', 'common', 'places']);
  const { colors } = useAppChrome();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [items, setItems] = useState<SearchListItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const handle = setTimeout(() => setDebounced(query.trim()), 280);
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

    void Promise.all([
      searchCommunityPlaces(debounced, { limit: 12, signal: controller.signal }),
      token
        ? suggestPlaces({
            config: { accessToken: token },
            query: debounced,
            language: i18n.language,
            limit: 5,
            signal: controller.signal,
          }).catch(() => [] as MapboxSearchSuggestion[])
        : Promise.resolve([] as MapboxSearchSuggestion[]),
    ])
      .then(([community, mapbox]) => {
        if (controller.signal.aborted) return;
        const next: SearchListItem[] = [
          ...community.map((place) => ({ kind: 'community' as const, place })),
          ...mapbox
            .filter((item) => item.coordinates != null)
            .map((suggestion) => ({ kind: 'mapbox' as const, suggestion })),
        ];
        setItems(next);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setItems([]);
        setError(err instanceof Error ? err.message : t('common:retry'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [debounced, i18n.language, t]);

  return (
    <View style={styles.wrap}>
      <TextField
        label={t('navigation:searchFloating')}
        value={query}
        onChangeText={setQuery}
        autoFocus
        autoCorrect={false}
        returnKeyType="search"
        placeholder={t('navigation:searchPlaceholderShort')}
        clearButtonMode="while-editing"
      />

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error ? (
        <Text variant="bodySm" tone="danger">
          {error}
        </Text>
      ) : debounced.length >= 2 && items.length === 0 ? (
        <EmptyState title={t('navigation:contributeNoPlacesFound')} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) =>
            item.kind === 'community' ? `c:${item.place.id}` : `m:${item.suggestion.mapboxId}`
          }
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          renderItem={({ item }) => {
            if (item.kind === 'community') {
              const location = formatPlaceLocationLine(item.place, i18n.language);
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={item.place.name}
                  onPress={() => onSelectPlace(item.place)}
                  style={({ pressed }) => [
                    styles.row,
                    { borderBottomColor: colors.border },
                    pressed && { backgroundColor: colors.surfaceSoft },
                  ]}
                >
                  <Text variant="labelMd" numberOfLines={1}>
                    {item.place.name}
                  </Text>
                  {location ? (
                    <Text variant="meta" tone="muted" numberOfLines={1}>
                      {location}
                    </Text>
                  ) : null}
                  <Text variant="meta" tone="subtle">
                    {t('navigation:communityResult')}
                  </Text>
                </Pressable>
              );
            }

            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.suggestion.name}
                onPress={() => onSelectMapLocation(item.suggestion)}
                style={({ pressed }) => [
                  styles.row,
                  { borderBottomColor: colors.border },
                  pressed && { backgroundColor: colors.surfaceSoft },
                ]}
              >
                <Text variant="labelMd" numberOfLines={1}>
                  {item.suggestion.name}
                </Text>
                {item.suggestion.fullAddress ? (
                  <Text variant="meta" tone="muted" numberOfLines={1}>
                    {item.suggestion.fullAddress}
                  </Text>
                ) : null}
                <Text variant="meta" tone="subtle">
                  {t('navigation:mapResult')}
                </Text>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: theme.spacing.md,
    minHeight: 280,
  },
  list: {
    maxHeight: 320,
  },
  row: {
    paddingVertical: theme.spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: theme.spacing.xxs,
  },
  centered: {
    paddingVertical: theme.spacing.xl,
    alignItems: 'center',
  },
});