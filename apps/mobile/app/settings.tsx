import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { LOCALE_META, SUPPORTED_LOCALES, type AppLocale } from '@hiddengems/i18n';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { useConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useToast } from '@/components/feedback/ToastProvider';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { deleteAccount, exportAccountData } from '@/lib/account';
import { listBlockedUsers, unblockUser, type BlockedUser } from '@/lib/blocks';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  type NotificationPreferences,
} from '@/lib/notification-preferences';
import { isPushConfigured, registerForPushNotifications } from '@/lib/push-notifications';
import { theme } from '@/constants/theme';

export default function SettingsScreen() {
  const { t } = useTranslation(['common', 'auth', 'navigation', 'social']);
  const router = useRouter();
  const { locale, setLocale, themeMode, setThemeMode, colors } = useAppChrome();
  const { isAuthenticated, signOut, ready } = useAuth();
  const { confirm } = useConfirmDialog();
  const { showToast } = useToast();
  const [busy, setBusy] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [blocked, setBlocked] = useState<BlockedUser[]>([]);

  const load = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const [nextPrefs, nextBlocked] = await Promise.all([
        getNotificationPreferences(),
        listBlockedUsers(),
      ]);
      setPrefs(nextPrefs);
      setBlocked(nextBlocked);
    } catch (error) {
      showToast(error instanceof Error ? error.message : t('common:retry'), 'danger');
    }
  }, [isAuthenticated, showToast, t]);

  useEffect(() => {
    if (ready && isAuthenticated) void load();
  }, [ready, isAuthenticated, load]);

  const togglePref = async (key: keyof NotificationPreferences, value: boolean) => {
    if (!prefs) return;
    const optimistic = { ...prefs, [key]: value };
    setPrefs(optimistic);
    try {
      setPrefs(await updateNotificationPreferences({ [key]: value }));
    } catch (error) {
      setPrefs(prefs);
      showToast(error instanceof Error ? error.message : t('common:retry'), 'danger');
    }
  };

  if (ready && !isAuthenticated) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.pad}>
          <Text variant="headingLg">{t('common:settings')}</Text>
          <Button label={t('common:signIn')} onPress={() => router.push('/(auth)/sign-in' as Href)} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={styles.pad}>
        <Text variant="headingLg">{t('common:settings')}</Text>

        <View style={styles.section}>
          <Text variant="labelMd">{t('common:language')}</Text>
          <Text variant="bodySm" tone="muted">
            {LOCALE_META[locale].nativeName}
          </Text>
          <Button
            label={t('common:language')}
            variant="secondary"
            onPress={() => {
              const index = SUPPORTED_LOCALES.indexOf(locale);
              const next = SUPPORTED_LOCALES[(index + 1) % SUPPORTED_LOCALES.length] as AppLocale;
              setLocale(next);
            }}
          />
        </View>

        <View style={styles.section}>
          <Text variant="labelMd">{t('common:appearance')}</Text>
          <Text variant="bodySm" tone="muted">
            {themeMode === 'dark' ? t('common:themeDark') : t('common:themeLight')}
          </Text>
          <Button
            label={themeMode === 'dark' ? t('common:themeLight') : t('common:themeDark')}
            variant="secondary"
            onPress={() => setThemeMode(themeMode === 'dark' ? 'light' : 'dark')}
          />
        </View>

        <View style={styles.section}>
          <Text variant="labelMd">{t('auth:settingsNotifications')}</Text>
          <Text variant="bodySm" tone="muted">
            {t('auth:settingsNotificationsBody')}
          </Text>
          {prefs ? (
            (
              [
                ['newFollowers', t('social:prefNewFollowers'), t('auth:prefNewFollowersHint')],
                [
                  'followedActivity',
                  t('social:prefFollowedActivity'),
                  t('auth:prefFollowedActivityHint'),
                ],
                [
                  'contributionLikes',
                  t('social:prefContributionLikes'),
                  t('auth:prefContributionLikesHint'),
                ],
                [
                  'contributionComments',
                  t('social:prefContributionComments'),
                  t('auth:prefContributionCommentsHint'),
                ],
                [
                  'placeContributions',
                  t('social:prefPlaceContributions'),
                  t('auth:prefPlaceContributionsHint'),
                ],
              ] as const
            ).map(([key, label, hint]) => (
              <View key={key} style={styles.prefRow}>
                <View style={styles.prefCopy}>
                  <Text variant="labelMd">{label}</Text>
                  <Text variant="meta" tone="muted">
                    {hint}
                  </Text>
                </View>
                <Switch
                  value={prefs[key]}
                  onValueChange={(value) => void togglePref(key, value)}
                  trackColor={{ true: colors.primary, false: colors.border }}
                />
              </View>
            ))
          ) : (
            <Text variant="meta" tone="muted">
              …
            </Text>
          )}
          <Text variant="meta" tone="subtle">
            {t('auth:moderationNotifsAlwaysOn')}
          </Text>
          <Button
            label={
              isPushConfigured()
                ? t('auth:enablePush', { defaultValue: 'Enable device push' })
                : t('auth:pushBlocked', { defaultValue: 'Push needs EAS projectId' })
            }
            variant="secondary"
            onPress={() => {
              void (async () => {
                const result = await registerForPushNotifications();
                if (result.ok) showToast(t('common:done'), 'success');
                else showToast(result.message, 'danger');
              })();
            }}
          />
        </View>

        <View style={styles.section}>
          <Text variant="labelMd">{t('social:blockedUsers')}</Text>
          <Text variant="bodySm" tone="muted">
            {t('social:blockedUsersHint')}
          </Text>
          {blocked.length === 0 ? (
            <Text variant="meta" tone="muted">
              {t('social:blockedUsersEmpty')}
            </Text>
          ) : (
            blocked.map((user) => (
              <View key={user.id} style={styles.blockedRow}>
                <Avatar uri={user.avatarUrl} name={user.displayName ?? user.username} size={36} />
                <Pressable
                  style={styles.prefCopy}
                  onPress={() => router.push(`/users/${user.username}` as Href)}
                >
                  <Text variant="labelMd">{user.displayName ?? user.username}</Text>
                  <Text variant="meta" tone="muted">
                    @{user.username}
                  </Text>
                </Pressable>
                <Button
                  label={t('social:unblock')}
                  variant="ghost"
                  size="sm"
                  onPress={() => {
                    confirm({
                      title: t('social:unblock'),
                      body: t('auth:unblockConfirmBody', {
                        name: user.displayName ?? user.username,
                      }),
                      confirmLabel: t('social:unblock'),
                      cancelLabel: t('common:cancel'),
                      onConfirm: async () => {
                        await unblockUser(user.id);
                        showToast(t('social:unblockSuccess'), 'success');
                        await load();
                      },
                    });
                  }}
                />
              </View>
            ))
          )}
        </View>

        <View style={styles.section}>
          <Text variant="labelMd">{t('auth:privacyModelNote')}</Text>
        </View>

        <View style={styles.section}>
          <Text variant="labelMd">{t('auth:exportData')}</Text>
          <Button
            label={t('auth:exportData')}
            variant="secondary"
            loading={busy}
            onPress={() => {
              void (async () => {
                setBusy(true);
                try {
                  const json = await exportAccountData();
                  await Share.share({ message: json, title: 'account-export.json' });
                } catch (error) {
                  showToast(error instanceof Error ? error.message : t('common:retry'), 'danger');
                } finally {
                  setBusy(false);
                }
              })();
            }}
          />
          <Button
            label={t('auth:deleteAccount')}
            variant="danger"
            loading={busy}
            onPress={() => {
              confirm({
                title: t('auth:deleteAccount'),
                body: t('auth:deleteAccountStep1Body'),
                confirmLabel: t('common:delete'),
                cancelLabel: t('common:cancel'),
                destructive: true,
                onConfirm: async () => {
                  setBusy(true);
                  try {
                    await deleteAccount();
                    showToast(t('common:done'), 'success');
                    router.replace('/(tabs)/profile' as Href);
                  } catch (error) {
                    showToast(error instanceof Error ? error.message : t('common:retry'), 'danger');
                  } finally {
                    setBusy(false);
                  }
                },
              });
            }}
          />
        </View>

        <View style={styles.section}>
          <Button
            label={t('common:signOut')}
            variant="secondary"
            onPress={() => {
              void signOut().then(() => router.replace('/(tabs)/profile' as Href));
            }}
          />
          <Button label={t('common:close')} variant="ghost" onPress={() => router.back()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  pad: {
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingTop: theme.spacing.xxl,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.lg,
  },
  section: { gap: theme.spacing.sm },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  prefCopy: { flex: 1, gap: 2 },
  blockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
});
