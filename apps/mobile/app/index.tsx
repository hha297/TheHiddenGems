import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Compass, Globe2, Plus } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LOCALE_META, SUPPORTED_LOCALES, type AppLocale } from '@hiddengems/i18n';
import { MapCanvas } from '@/components/maps/MapCanvas';
import { useAppChrome } from '@/components/providers/AppProviders';
import { theme } from '@/constants/theme';

export default function HomeScreen() {
  const { t } = useTranslation(['navigation', 'common', 'places']);
  const { locale, setLocale } = useAppChrome();
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Image
            // Expo asset bundling uses require() for static images.
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            source={require('../assets/logo.jpg')}
            style={styles.logo}
            accessibilityIgnoresInvertColors
          />
          <Text style={styles.brand}>{t('common:appName')}</Text>
        </View>
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('places:collectionsDiscoverTitle')}
            style={styles.iconButton}
            onPress={() => router.push('/collections/index')}
          >
            <Compass size={18} color={theme.color.text} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common:language')}
            style={styles.iconButton}
            onPress={() => {
              const index = SUPPORTED_LOCALES.indexOf(locale);
              const next = SUPPORTED_LOCALES[(index + 1) % SUPPORTED_LOCALES.length] as AppLocale;
              setLocale(next);
            }}
          >
            <Globe2 size={18} color={theme.color.text} />
            <Text style={styles.localeHint}>{LOCALE_META[locale].nativeName}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('navigation:addPlace')}
            style={styles.addButton}
          >
            <Plus size={18} color={theme.color.textOnPrimary} />
          </Pressable>
        </View>
      </View>

      <View style={styles.mapWrap}>
        <MapCanvas />
      </View>

      <View style={styles.hint}>
        <Text style={styles.hintText}>
          Mapbox requires a development build. Expo Go does not include native Mapbox modules.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.color.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.color.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.color.border,
    gap: theme.spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    flexShrink: 1,
  },
  logo: {
    width: 32,
    height: 32,
    borderRadius: theme.radii.sm,
  },
  brand: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 13,
    color: theme.color.primary,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  iconButton: {
    minHeight: theme.interaction.touchTargetMin,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.color.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  localeHint: {
    fontFamily: 'Manrope',
    fontSize: 12,
    color: theme.color.textBody,
  },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.color.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapWrap: {
    flex: 1,
  },
  hint: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.color.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.color.border,
  },
  hintText: {
    fontFamily: 'Manrope',
    fontSize: 12,
    lineHeight: 16,
    color: theme.color.textMuted,
  },
});
