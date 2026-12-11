import {
  Platform,
  StyleSheet,
  TextInput,
  type TextInputProps,
  type TextStyle,
} from 'react-native';
import { useAppChrome } from '@/components/providers/AppProviders';
import { typeStyle } from '@/constants/theme';

export type AppTextInputProps = TextInputProps & {
  /** Defaults to bodySm (JetBrains Mono). */
  typography?: 'bodySm' | 'bodyMd' | 'labelMd' | 'meta';
};

/**
 * TextInput with app typeface applied to value + placeholder.
 * Prefer this over raw RN TextInput — Android placeholders otherwise fall back to system UI.
 */
export function AppTextInput({
  style,
  typography = 'bodySm',
  placeholderTextColor,
  ...rest
}: AppTextInputProps) {
  const { colors } = useAppChrome();
  const type = typeStyle(typography);

  return (
    <TextInput
      placeholderTextColor={placeholderTextColor ?? colors.textMuted}
      {...rest}
      style={[
        styles.base,
        type,
        // Avoid fontWeight alongside custom family — Android then ignores family on placeholders.
        { color: colors.text },
        Platform.OS === 'android' ? styles.android : null,
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    padding: 0,
    margin: 0,
  } satisfies TextStyle,
  android: {
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
});
