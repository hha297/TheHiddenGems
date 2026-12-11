import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  evaluatePassword,
  passwordStrength,
  type PasswordRequirementId,
} from '@hiddengems/core';
import { Text } from '@/components/ui/Text';
import { useAppChrome } from '@/components/providers/AppProviders';
import { theme } from '@/constants/theme';

export function PasswordRequirements({ password }: { password: string }) {
  const { t } = useTranslation('auth');
  const { colors } = useAppChrome();
  const results = evaluatePassword(password);
  const strength = passwordStrength(password);

  return (
    <View style={styles.wrap}>
      <Text variant="meta" tone="muted">
        {t(`passwordStrength.${strength}`)}
      </Text>
      {results.map((item) => (
        <Text
          key={item.id}
          variant="meta"
          style={{ color: item.satisfied ? colors.success : colors.textMuted }}
        >
          {item.satisfied ? '✓ ' : '○ '}
          {t(`passwordRequirements.${item.id as PasswordRequirementId}`)}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: theme.spacing.xxs },
});
