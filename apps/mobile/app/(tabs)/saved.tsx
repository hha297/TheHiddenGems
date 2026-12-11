import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Text } from '@/components/ui/Text';
import { useAppChrome } from '@/components/providers/AppProviders';
import {
  listOwnCollections,
  listSavedCollections,
  listSavedPlaces,
  type SavedCollectionItem,
  type SavedPlaceItem,
} from '@/lib/saved';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import { theme } from '@/constants/theme';

type TabKey = 'places' | 'collections' | 'mine';

export default function SavedScreen() {
  const { colors } = useAppChrome();
  const { t, i18n } = useTranslation(['navigation', 'common', 'places', 'auth']);
  const router = useRouter();
  const { ready, isAuthenticated } = useAuth();
  const [tab, setTab] = useState<TabKey>('places');
  const [places, setPlaces] = useState<SavedPlaceItem[]>([]);
  const [collections, setCollections] = useState<SavedCollectionItem[]>([]);
  const [mine, setMine] = useState<SavedCollectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: 'replace' | 'refresh' = 'replace') => {
      if (!isAuthenticated) {
        setPlaces([]);
        setCollections([]);
        setMine([]);
        setLoading(false);
        return;
      }
      if (mode === 'replace') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        const [nextPlaces, nextCollections, nextMine] = await Promise.all([
          listSavedPlaces(),
          listSavedCollections(),
          listOwnCollections(),
        ]);
        setPlaces(nextPlaces);
        setCollections(nextCollections);
        setMine(nextMine);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('common:retry'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isAuthenticated, t],
  );

  useEffect(() => {
    if (ready) void load('replace');
  }, [ready, load]);

  if (ready && !isAuthenticated) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
        <View style={styles.header}>
          <Text variant="headingLg">{t('navigation:tabSaved')}</Text>
        </View>
        <EmptyState
          title={t('common:signIn')}
          body={t('auth:guestWelcomeBody')}
          actionLabel={t('common:signIn')}
          onAction={() => router.push('/(auth)/sign-in' as Href)}
        />
      </SafeAreaView>
    );
  }

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={() => void load('refresh')}
      tintColor={colors.primary}
    />
  );

  const empty = (
    <EmptyState
      title={t('places:collectionsEmptyTitle')}
      body={t('places:collectionsEmptyBody')}
    />
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text variant="headingLg">{t('navigation:tabSaved')}</Text>
        <View style={styles.tabs}>
          {(
            [
              ['places', t('common:savedPlaces')],
              ['collections', t('places:collectionsDiscoverTitle')],
              ['mine', t('auth:myCollections')],
            ] as const
          ).map(([key, label]) => (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              style={[
                styles.tab,
                tab === key
                  ? { backgroundColor: colors.primary }
                  : { backgroundColor: colors.surfaceSoft },
              ]}
            >
              <Text variant="meta" tone={tab === key ? 'onPrimary' : 'muted'}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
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
          onRetry={() => void load('replace')}
        />
      ) : tab === 'places' ? (
        <FlatList
          data={places}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={refreshControl}
          ListEmptyComponent={empty}
          renderItem={({ item }) => (
            <Pressable
              style={[
                styles.row,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              onPress={() => router.push(`/places/${item.slug}` as Href)}
            >
              <Text variant="labelMd">{item.name}</Text>
              <Text variant="meta" tone="muted">
                {formatPlaceLocationLine(item, i18n.language)}
              </Text>
            </Pressable>
          )}
        />
      ) : (
        <FlatList
          data={tab === 'collections' ? collections : mine}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={refreshControl}
          ListEmptyComponent={empty}
          renderItem={({ item }) => (
            <Pressable
              style={[
                styles.row,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
              onPress={() =>
                router.push({ pathname: '/collections/[id]', params: { id: item.id } } as Href)
              }
            >
              <Text variant="labelMd">{item.name}</Text>
              <Text variant="meta" tone="muted">
                {t('auth:placesCount', { count: item.placeCount })}
              </Text>
            </Pressable>
          )}
        />
      )}

      {isAuthenticated ? (
        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <Button
            label={t('navigation:createCollectionAction')}
            variant="secondary"
            onPress={() => router.push('/create/collection' as Href)}
          />
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingTop: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  tab: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.sm,
  },
  list: {
    padding: theme.layout.pageGutterMobile,
    gap: theme.spacing.sm,
    paddingBottom: theme.spacing.xxl,
  },
  row: {
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: theme.spacing.xxs,
  },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  footer: {
    padding: theme.layout.pageGutterMobile,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
