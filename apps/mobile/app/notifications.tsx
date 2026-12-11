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
import { Stack, useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Text } from '@/components/ui/Text';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationRow,
} from '@/lib/social';
import { theme } from '@/constants/theme';

export default function NotificationsScreen() {
  const { colors } = useAppChrome();
  const { t } = useTranslation(['common', 'auth', 'social']);
  const router = useRouter();
  const { ready, isAuthenticated } = useAuth();
  const [items, setItems] = useState<NotificationRow[]>([]);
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
        setItems(await listNotifications());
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

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <Text variant="headingLg">{t('social:notifications')}</Text>
        <View style={styles.headerActions}>
          {isAuthenticated ? (
            <Button
              label={t('social:markAllRead')}
              variant="ghost"
              size="sm"
              onPress={() => {
                void markAllNotificationsRead()
                  .then(() => load('refresh'))
                  .catch(() => undefined);
              }}
            />
          ) : null}
          <Button label={t('common:close')} variant="ghost" size="sm" onPress={() => router.back()} />
        </View>
      </View>

      {!isAuthenticated ? (
        <EmptyState
          title={t('common:signIn')}
          body={t('auth:guestWelcomeBody')}
          actionLabel={t('common:signIn')}
          onAction={() => router.push('/(auth)/sign-in' as Href)}
        />
      ) : loading ? (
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
              title={t('social:notificationsEmptyTitle')}
              body={t('social:notificationsEmptyBody')}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              style={[
                styles.row,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
                !item.isRead && {
                  borderColor: colors.primary,
                  backgroundColor: colors.primarySoft,
                },
              ]}
              onPress={() => {
                void markNotificationRead(item.id);
                if (item.placeSlug) router.push(`/places/${item.placeSlug}` as Href);
                else if (item.actorUsername) router.push(`/users/${item.actorUsername}` as Href);
                else void load('refresh');
              }}
            >
              <Text variant="labelMd">
                {item.actorDisplayName || item.actorUsername || item.type}
              </Text>
              <Text variant="bodySm" tone="muted">
                {item.message || item.placeName || item.type}
              </Text>
              <Text variant="meta" tone="subtle">
                {new Date(item.createdAt).toLocaleString()}
              </Text>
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
    gap: theme.spacing.sm,
  },
  headerActions: { flexDirection: 'row', justifyContent: 'space-between' },
  list: { padding: theme.layout.pageGutterMobile, gap: theme.spacing.sm },
  row: {
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 2,
  },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
