import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '@/constants/theme';

export default function HomeScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.container}>
        <View style={styles.brandRow}>
          <Image
            source={require('../assets/logo.jpg')}
            style={styles.logo}
            accessibilityIgnoresInvertColors
          />
          <Text style={styles.brand}>The Hidden Gems</Text>
        </View>
        <Text style={styles.headline}>Discover places worth knowing</Text>
        <Text style={styles.body}>
          A community map of real experiences — nature, local favorites, useful finds, and
          overlooked corners of the world.
        </Text>
        <Link href="/explore" asChild>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open the map"
            style={({ pressed }) => [styles.cta, pressed && styles.ctaPressed]}
          >
            <Text style={styles.ctaLabel}>Open the map</Text>
          </Pressable>
        </Link>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.color.background,
  },
  container: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xl,
    gap: theme.spacing.lg,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  logo: {
    width: 36,
    height: 36,
    borderRadius: theme.radii.sm,
  },
  brand: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    color: theme.color.primary,
  },
  headline: {
    fontFamily: 'Manrope-Bold',
    fontSize: 32,
    lineHeight: 36,
    color: theme.color.text,
  },
  body: {
    fontFamily: 'Manrope',
    fontSize: 16,
    lineHeight: 24,
    color: theme.color.textBody,
    maxWidth: 420,
  },
  cta: {
    alignSelf: 'flex-start',
    minHeight: theme.interaction.touchTargetMin,
    paddingHorizontal: theme.spacing.xl,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.color.primary,
    justifyContent: 'center',
  },
  ctaPressed: {
    backgroundColor: theme.color.primaryHover,
  },
  ctaLabel: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 14,
    color: theme.color.textOnPrimary,
  },
});
