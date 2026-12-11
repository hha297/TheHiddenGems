import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

/** Web-parity: ——— OR CONTINUE WITH EMAIL ——— */
export function AuthOrDivider() {
  const { t } = useTranslation('auth');
  const { colors } = useAppChrome();

  return (
    <View style={styles.row}>
      <View style={[styles.line, { backgroundColor: colors.border }]} />
      <Text
        variant="meta"
        tone="muted"
        style={styles.label}
      >
        {t('orContinueWithEmail').toUpperCase()}
      </Text>
      <View style={[styles.line, { backgroundColor: colors.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginVertical: theme.spacing.sm,
  },
  line: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  label: {
    letterSpacing: 0.6,
    flexShrink: 1,
    textAlign: 'center',
  },
});
