import { Image, StyleSheet, View } from 'react-native';
import { Globe2, HelpCircle } from 'lucide-react-native';
import { SPECIAL_LOCATION } from '@/lib/geo/types';
import { useAppChrome } from '@/components/providers/AppProviders';

export function CountryFlag({
  code,
  size = 18,
}: {
  code: string;
  size?: number;
}) {
  const { colors } = useAppChrome();
  const width = Math.round(size * 1.5);
  const frameStyle = [
    styles.frame,
    {
      width,
      height: size,
      backgroundColor: colors.surfaceSoft,
      borderColor: colors.border,
    },
  ];

  if (code === SPECIAL_LOCATION.unknown) {
    return (
      <View style={frameStyle}>
        <HelpCircle size={size - 4} color={colors.textMuted} />
      </View>
    );
  }
  if (code === SPECIAL_LOCATION.international) {
    return (
      <View style={frameStyle}>
        <Globe2 size={size - 4} color={colors.textMuted} />
      </View>
    );
  }

  const upper = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) {
    return <View style={frameStyle} />;
  }

  return (
    <View style={frameStyle}>
      <Image
        source={{ uri: `https://flagcdn.com/w80/${upper.toLowerCase()}.png` }}
        style={{ width, height: size }}
        resizeMode="cover"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    borderRadius: 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
