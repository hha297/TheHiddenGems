import { Pressable, StyleSheet, type PressableProps } from 'react-native';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

export type ChipProps = PressableProps & {
  label: string;
  selected?: boolean;
  disabled?: boolean;
};

export function Chip({ label, selected = false, disabled, onPress, ...rest }: ChipProps) {
  const { colors } = useAppChrome();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        selected
          ? { backgroundColor: colors.primary, borderColor: colors.primary }
          : { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
      {...rest}
    >
      <Text variant="meta" tone={selected ? 'onPrimary' : 'ink'} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 36,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.9,
  },
  disabled: {
    opacity: 0.48,
  },
});