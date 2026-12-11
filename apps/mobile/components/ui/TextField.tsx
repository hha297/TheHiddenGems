import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff } from 'lucide-react-native';
import { useAppChrome } from '@/components/providers/AppProviders';
import { AppTextInput } from '@/components/ui/AppTextInput';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

export type TextFieldProps = TextInputProps & {
  label?: string;
  error?: string;
  hint?: string;
  containerStyle?: ViewStyle;
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
};

export function TextField({
  label,
  error,
  hint,
  containerStyle,
  leftSlot,
  rightSlot,
  style,
  editable = true,
  secureTextEntry,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const { t } = useTranslation('auth');
  const { colors } = useAppChrome();
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const hasError = Boolean(error);
  const isPassword = Boolean(secureTextEntry);
  const showToggle = isPassword && rightSlot == null;

  return (
    <View style={[styles.wrap, containerStyle]}>
      {label ? (
        <Text variant="labelMd" tone="ink" style={styles.label}>
          {label}
        </Text>
      ) : null}
      <View
        style={[
          styles.field,
          {
            borderColor: hasError
              ? colors.danger
              : focused
                ? colors.primary
                : colors.border,
            backgroundColor: editable ? colors.surface : colors.surfaceMuted,
          },
          focused && !hasError ? styles.fieldFocused : null,
          !editable && styles.disabled,
        ]}
      >
        {leftSlot}
        <AppTextInput
          {...rest}
          editable={editable}
          secureTextEntry={isPassword ? !visible : false}
          placeholderTextColor={colors.textSubtle}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, style]}
        />
        {showToggle ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? t('hidePassword') : t('showPassword')}
            hitSlop={8}
            onPress={() => setVisible((v) => !v)}
            style={styles.eyeBtn}
          >
            {visible ? (
              <EyeOff size={18} color={colors.textMuted} />
            ) : (
              <Eye size={18} color={colors.textMuted} />
            )}
          </Pressable>
        ) : (
          rightSlot
        )}
      </View>
      {error ? (
        <Text variant="meta" tone="danger">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="meta" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: theme.spacing.xs,
  },
  label: {
    marginBottom: theme.spacing.xxs,
  },
  field: {
    minHeight: theme.interaction.touchTargetMin,
    borderRadius: theme.radii.sm,
    borderWidth: 1.5,
    paddingHorizontal: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  fieldFocused: {
    ...theme.shadows.low,
  },
  disabled: {
    opacity: 0.8,
  },
  input: {
    flex: 1,
    minHeight: theme.interaction.touchTargetMin - 8,
    paddingVertical: theme.spacing.sm,
  },
  eyeBtn: {
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
