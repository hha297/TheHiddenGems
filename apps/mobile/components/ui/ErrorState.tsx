import { StyleSheet, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

export function ErrorState({
  title,
  body,
  retryLabel,
  onRetry,
}: {
  title: string;
  body?: string;
  retryLabel?: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.wrap}>
      <Text variant="headingSm" align="center" tone="danger">
        {title}
      </Text>
      {body ? (
        <Text variant="bodySm" tone="muted" align="center">
          {body}
        </Text>
      ) : null}
      {retryLabel && onRetry ? (
        <Button label={retryLabel} onPress={onRetry} variant="secondary" style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.xxl,
  },
  action: {
    marginTop: theme.spacing.sm,
  },
});
