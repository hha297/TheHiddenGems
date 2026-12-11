import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Moon, Sun } from 'lucide-react-native';
import { useAppChrome } from '@/components/providers/AppProviders';
import { LocalePickerModal } from '@/components/auth/LocalePickerModal';
import { LocaleFlag } from '@/components/ui/LocaleFlag';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

/* RN asset bundling requires require() for static images. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const logoLight = require('../../assets/logo.png');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const logoDark = require('../../assets/logo-accent.jpeg');

/**
 * Brand + locale flag + theme toggle.
 * Light → forest logo/wordmark; dark → lime accent logo/wordmark (web BrandMark parity).
 */
export function AuthChrome() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const { locale, themeMode, setThemeMode, colors } = useAppChrome();
  const [localeOpen, setLocaleOpen] = useState(false);
  const isDark = themeMode === 'dark';

  return (
    <>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('appName')}
          onPress={() => router.replace('/' as Href)}
          style={styles.brand}
        >
          <Image source={isDark ? logoDark : logoLight} style={styles.logo} />
          <Text
            variant="logo"
            style={{
              textTransform: 'uppercase',
              color: isDark ? colors.accent : colors.primary,
              flexShrink: 1,
            }}
          >
            {t('appName')}
          </Text>
        </Pressable>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('language')}
            onPress={() => setLocaleOpen(true)}
            style={[styles.iconBtn, { backgroundColor: colors.surfaceSoft, borderColor: colors.border }]}
          >
            <LocaleFlag locale={locale} width={21} height={14} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isDark ? 'Light mode' : 'Dark mode'}
            onPress={() => setThemeMode(isDark ? 'light' : 'dark')}
            style={[styles.iconBtn, { backgroundColor: colors.surfaceSoft, borderColor: colors.border }]}
          >
            {isDark ? (
              <Sun size={18} color={colors.text} />
            ) : (
              <Moon size={18} color={colors.text} />
            )}
          </Pressable>
        </View>
      </View>

      <LocalePickerModal visible={localeOpen} onClose={() => setLocaleOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  brand: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minWidth: 0,
  },
  logo: {
    width: 28,
    height: 28,
    borderRadius: theme.radii.sm,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  iconBtn: {
    minHeight: 40,
    minWidth: 40,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
