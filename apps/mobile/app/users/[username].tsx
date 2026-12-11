import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { useConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useToast } from '@/components/feedback/ToastProvider';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Text } from '@/components/ui/Text';
import { blockUser } from '@/lib/blocks';
import { fetchPublicProfile, followUser, unfollowUser } from '@/lib/social';
import { theme } from '@/constants/theme';

export default function UserProfileScreen() {
  const { colors } = useAppChrome();
  const { t } = useTranslation(['common', 'auth', 'social']);
  const router = useRouter();
  const params = useLocalSearchParams<{ username: string }>();
  const username = Array.isArray(params.username) ? params.username[0] : params.username;
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirmDialog();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<Awaited<ReturnType<typeof fetchPublicProfile>>>(null);

  const load = useCallback(async () => {
    if (!username) return;
    setLoading(true);
    setError(null);
    try {
      const next = await fetchPublicProfile(username);
      setProfile(next);
      if (!next) setError(t('social:profileNotFoundTitle'));
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:retry'));
    } finally {
      setLoading(false);
    }
  }, [username, t]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={styles.header}>
        <Button label={t('common:close')} variant="ghost" onPress={() => router.back()} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error || !profile ? (
        <ErrorState
          title={t('common:retry')}
          body={error ?? t('social:profileNotFoundBody')}
          retryLabel={t('common:retry')}
          onRetry={() => void load()}
        />
      ) : (
        <View style={styles.body}>
          <View style={styles.identity}>
            <Avatar
              uri={profile.avatarUrl}
              name={profile.displayName ?? profile.username}
              size={64}
            />
            <View style={styles.copy}>
              <Text variant="headingSm">{profile.displayName ?? profile.username}</Text>
              <Text variant="meta" tone="muted">
                @{profile.username}
              </Text>
            </View>
          </View>
          {profile.bio ? (
            <Text variant="bodySm" tone="muted">
              {profile.bio}
            </Text>
          ) : null}
          <Text variant="meta" tone="subtle">
            {t('auth:placesCount', { count: profile.placeCount })}
          </Text>

          {profile.isSelf ? (
            <Button
              label={t('common:settings')}
              variant="secondary"
              onPress={() => router.push('/settings' as Href)}
            />
          ) : (
            <>
              <Button
                label={profile.following ? t('social:unfollow') : t('social:follow')}
                variant={profile.following ? 'secondary' : 'primary'}
                loading={busy}
                onPress={() => {
                  if (!isAuthenticated) {
                    confirm({
                      title: t('auth:signInToContinueTitle'),
                      body: t('auth:signInToContinueBody'),
                      confirmLabel: t('common:signIn'),
                      cancelLabel: t('auth:keepExploring'),
                      onConfirm: () => router.push('/(auth)/sign-in' as Href),
                    });
                    return;
                  }
                  void (async () => {
                    setBusy(true);
                    try {
                      if (profile.following) await unfollowUser(profile.id);
                      else await followUser(profile.id);
                      await load();
                    } catch (err) {
                      showToast(err instanceof Error ? err.message : t('common:retry'), 'danger');
                    } finally {
                      setBusy(false);
                    }
                  })();
                }}
              />
              <Button
                label={t('social:block')}
                variant="ghost"
                loading={busy}
                onPress={() => {
                  if (!isAuthenticated) {
                    confirm({
                      title: t('auth:signInToContinueTitle'),
                      body: t('auth:signInToContinueBody'),
                      confirmLabel: t('common:signIn'),
                      cancelLabel: t('auth:keepExploring'),
                      onConfirm: () => router.push('/(auth)/sign-in' as Href),
                    });
                    return;
                  }
                  confirm({
                    title: t('social:blockConfirmTitle'),
                    body: t('social:blockConfirmBody'),
                    confirmLabel: t('social:block'),
                    cancelLabel: t('common:cancel'),
                    destructive: true,
                    onConfirm: async () => {
                      setBusy(true);
                      try {
                        await blockUser(profile.id);
                        showToast(t('social:blockSuccess'), 'success');
                        router.back();
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : t('common:retry'), 'danger');
                      } finally {
                        setBusy(false);
                      }
                    },
                  });
                }}
              />
            </>
          )}
        </View>
      )}

      {!loading && profile === null && !error ? (
        <EmptyState title={t('social:profileNotFoundTitle')} body={t('social:profileNotFoundBody')} />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingTop: theme.spacing.md,
    alignItems: 'flex-start',
  },
  body: {
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingTop: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md },
  copy: { flex: 1, gap: 2 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
