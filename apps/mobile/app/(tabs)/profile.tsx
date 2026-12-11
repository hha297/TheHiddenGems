import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { LOCALE_META, SUPPORTED_LOCALES, type AppLocale } from '@hiddengems/i18n';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

export default function ProfileScreen() {
  const { t } = useTranslation(['navigation', 'common', 'auth', 'social']);
  const { locale, setLocale, themeMode, setThemeMode, colors } = useAppChrome();
  const { ready, isAuthenticated, profile, signOut } = useAuth();
  const router = useRouter();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text variant="logo" tone="primary">
          {t('common:appName')}
        </Text>
        <Text variant="headingLg">{t('navigation:tabProfile')}</Text>
      </View>

      {!ready ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : isAuthenticated && profile ? (
        <View style={styles.section}>
          <View style={styles.identity}>
            <Avatar uri={profile.avatarUrl} name={profile.displayName ?? profile.username} size={56} />
            <View style={styles.identityCopy}>
              <Text variant="headingSm">{profile.displayName ?? profile.username}</Text>
              <Text variant="meta" tone="muted">
                @{profile.username}
              </Text>
            </View>
          </View>
          <Button
            label={t('social:feedTitle')}
            variant="secondary"
            onPress={() => router.push('/(tabs)/feed' as Href)}
          />
          <Button
            label={t('social:notifications')}
            variant="secondary"
            onPress={() => router.push('/notifications' as Href)}
          />
          <Button
            label={t('common:settings')}
            variant="secondary"
            onPress={() => router.push('/settings' as Href)}
          />
          <Button
            label={t('common:signOut')}
            variant="ghost"
            onPress={() => {
              void signOut();
            }}
          />
        </View>
      ) : (
        <View style={styles.section}>
          <Text variant="bodySm" tone="muted">
            {t('auth:guestWelcomeBody')}
          </Text>
          <Button label={t('common:signIn')} onPress={() => router.push('/(auth)/sign-in' as Href)} />
          <Button
            label={t('auth:createAccount')}
            variant="secondary"
            onPress={() => router.push('/(auth)/sign-up' as Href)}
          />
        </View>
      )}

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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingTop: theme.spacing.xxl,
    gap: theme.spacing.sm,
  },
  section: {
    marginTop: theme.spacing.xxl,
    paddingHorizontal: theme.layout.pageGutterMobile,
    gap: theme.spacing.sm,
  },
  centered: {
    paddingVertical: theme.spacing.xxl,
    alignItems: 'center',
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  identityCopy: {
    flex: 1,
    gap: theme.spacing.xxs,
  },
});
