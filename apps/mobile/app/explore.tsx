import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MapCanvas } from '@/components/maps/MapCanvas';
import { theme } from '@/constants/theme';

export default function ExploreScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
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
