import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { useAppChrome } from '@/components/providers/AppProviders';
import { typeStyle, logoTypeStyle, type AppTheme } from '@/constants/theme';

type TypeScaleKey = keyof AppTheme['typography'];
type Tone = 'ink' | 'body' | 'muted' | 'subtle' | 'onPrimary' | 'onDark' | 'danger' | 'primary';

export type AppTextProps = RNTextProps & {
  variant?: TypeScaleKey | 'logo';
  tone?: Tone;
  align?: TextStyle['textAlign'];
};

export function Text({
  variant = 'bodyMd',
  tone = 'ink',
  align,
  style,
  ...rest
}: AppTextProps) {
  const { colors } = useAppChrome();
  const base = variant === 'logo' ? logoTypeStyle : typeStyle(variant);
  const toneColor: Record<Tone, string> = {
    ink: colors.text,
    body: colors.textBody,
    muted: colors.textMuted,
    subtle: colors.textSubtle,
    onPrimary: colors.textOnPrimary,
    onDark: colors.textOnDark,
    danger: colors.danger,
    primary: colors.primary,
  };

  return (
    <RNText
      {...rest}
      style={[base, { color: toneColor[tone], textAlign: align }, style]}
    />
  );
}
