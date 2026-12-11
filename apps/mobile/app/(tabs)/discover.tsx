import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { PlaceCard } from '@/components/place/PlaceCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Text } from '@/components/ui/Text';
import { useAppChrome } from '@/components/providers/AppProviders';
import { browsePlaces, type DiscoverPlaceCard } from '@/lib/browse-places';
import { theme } from '@/constants/theme';

export default function DiscoverScreen() {
  const { colors } = useAppChrome();
  const { t } = useTranslation(['navigation', 'common', 'places']);
  const router = useRouter();
  const [places, setPlaces] = useState<DiscoverPlaceCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const load = useCallback(async (nextPage: number, mode: 'replace' | 'append' | 'refresh') => {
    if (mode === 'replace') setLoading(true);
    if (mode === 'append') setLoadingMore(true);
    if (mode === 'refresh') setRefreshing(true);
    setError(null);
    try {
      const result = await browsePlaces({
        sort: 'recommended',
        page: nextPage,
        pageSize: 20,
      });
      setTotal(result.total);
      setPage(nextPage);
      setPlaces((prev) => (mode === 'append' ? [...prev, ...result.places] : result.places));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:retry'));
      if (mode !== 'append') setPlaces([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
      setRefreshing(false);
    }
  }, [t]);

  useEffect(() => {
    void load(1, 'replace');
  }, [load]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text variant="logo" tone="primary">
          {t('common:appName')}
        </Text>
        <Text variant="headingLg">{t('navigation:tabDiscover')}</Text>
        <Text variant="bodySm" tone="muted">
          {t('places:collectionsDiscoverSubtitle', {
            defaultValue: 'Photography-led places from the community.',
          })}
        </Text>
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error ? (
        <ErrorState
          title={t('common:retry')}
          body={error}
          retryLabel={t('common:retry')}
          onRetry={() => void load(1, 'replace')}
        />
      ) : (
        <FlatList
          data={places}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load(1, 'refresh')}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={t('places:collectionsEmptyTitle')}
              body={t('places:collectionsEmptyBody')}
            />
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footer}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : undefined
          }
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (loadingMore || loading || places.length >= total) return;
            void load(page + 1, 'append');
          }}
          renderItem={({ item }) => (
            <PlaceCard
              place={item}
              onPress={() =>
                router.push(`/places/${item.slug}` as Href)
              }
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  list: {
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.md,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingVertical: theme.spacing.lg,
  },
});
