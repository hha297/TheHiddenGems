import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

export type BadgeTone = 'neutral' | 'primary' | 'accent' | 'warning' | 'danger' | 'success';

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const { colors } = useAppChrome();

  const toneStyles = useMemo(
    () => ({
      neutral: { backgroundColor: colors.surfaceMuted },
      primary: { backgroundColor: colors.primarySoft },
      accent: { backgroundColor: colors.accentSoft },
      warning: { backgroundColor: colors.warningSoft },
      danger: { backgroundColor: colors.dangerSoft },
      success: { backgroundColor: colors.successSoft },
    }),
    [colors],
  );

  const toneText = useMemo(
    () => ({
      neutral: colors.textBody,
      primary: colors.primary,
      accent: colors.primary,
      warning: colors.warning,
      danger: colors.danger,
      success: colors.success,
    }),
    [colors],
  );

  return (
    <View style={[styles.base, toneStyles[tone]]}>
      <Text variant="meta" style={{ color: toneText[tone] }} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    alignSelf: 'flex-start',
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xxs,
    borderRadius: theme.radii.xs,
  },
});