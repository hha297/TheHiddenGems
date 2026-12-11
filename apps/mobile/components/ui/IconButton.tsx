import { Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAppChrome } from '@/components/providers/AppProviders';
import { theme } from '@/constants/theme';

export type IconButtonProps = PressableProps & {
  accessibilityLabel: string;
  size?: number;
  variant?: 'surface' | 'primary' | 'ghost';
  style?: StyleProp<ViewStyle>;
  haptic?: boolean;
  children: React.ReactNode;
};

export function IconButton({
  accessibilityLabel,
  size = theme.interaction.touchTargetMin,
  variant = 'surface',
  style,
  haptic = false,
  disabled,
  onPress,
  children,
  ...rest
}: IconButtonProps) {
  const { colors } = useAppChrome();

  const variantStyle: ViewStyle =
    variant === 'surface'
      ? {
          backgroundColor: colors.surface,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border,
          ...theme.shadows.medium,
        }
      : variant === 'primary'
        ? { backgroundColor: colors.primary }
        : { backgroundColor: 'transparent' };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={(event) => {
        if (haptic) {
          void Haptics.selectionAsync();
        }
        onPress?.(event);
      }}
      style={({ pressed }) => [
        styles.base,
        { width: size, height: size, borderRadius: theme.radii.sm },
        variantStyle,
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
      {...rest}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.88,
  },
  disabled: {
    opacity: 0.48,
  },
});