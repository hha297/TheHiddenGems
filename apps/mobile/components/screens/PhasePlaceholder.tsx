import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

export function PhasePlaceholder({
  title,
  body,
}: {
  title: string;
  body?: string;
}) {
  const { t } = useTranslation(['navigation', 'common']);
  const { colors } = useAppChrome();

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.content}>
        <Text variant="logo" tone="primary">
          {t('common:appName')}
        </Text>
        <Text variant="headingLg">{title}</Text>
        <Text variant="bodySm" tone="muted">
          {body ?? t('navigation:designSystemPlaceholderBody')}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: theme.layout.pageGutterMobile,
    paddingTop: theme.spacing.xxl,
    gap: theme.spacing.sm,
  },
});