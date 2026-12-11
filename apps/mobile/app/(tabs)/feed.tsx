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
import { useAppChrome } from '@/components/providers/AppProviders';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Text } from '@/components/ui/Text';
import { fetchFollowingFeed, type FeedItem } from '@/lib/social';
import { theme } from '@/constants/theme';

export default function FeedTabScreen() {
  const { colors } = useAppChrome();
  const { t } = useTranslation(['common', 'auth', 'social', 'navigation']);
  const router = useRouter();
  const { ready, isAuthenticated } = useAuth();
  const [items, setItems] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: 'replace' | 'refresh' = 'replace') => {
      if (!isAuthenticated) {
        setItems([]);
        setLoading(false);
        return;
      }
      if (mode === 'replace') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        const result = await fetchFollowingFeed({ limit: 30, offset: 0 });
        setItems(result.items);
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
          <Text variant="headingLg">{t('navigation:tabFeed')}</Text>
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

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text variant="headingLg">{t('navigation:tabFeed')}</Text>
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
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void load('refresh')}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={t('social:feedEmptyQuietTitle')}
              body={t('social:feedEmptyQuietBody')}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => {
                if (item.placeSlug) router.push(`/places/${item.placeSlug}` as Href);
                else router.push(`/users/${item.actorUsername}` as Href);
              }}
            >
              <Avatar uri={item.actorAvatarUrl} name={item.actorDisplayName} size={40} />
              <View style={styles.copy}>
                <Text variant="labelMd">
                  {item.actorDisplayName} · @{item.actorUsername}
                </Text>
                <Text variant="bodySm" tone="muted">
                  {item.eventType === 'place_created'
                    ? item.placeName
                    : item.eventType === 'collection_published'
                      ? item.collectionTitle
                      : item.placeName || item.eventType}
                </Text>
                <Text variant="meta" tone="subtle">
                  {new Date(item.createdAt).toLocaleString()}
                </Text>
              </View>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingTop: theme.spacing.xl,
    paddingBottom: theme.spacing.md,
  },
  list: {
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingBottom: theme.spacing.xxxl,
    gap: theme.spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  copy: { flex: 1, gap: 2 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
