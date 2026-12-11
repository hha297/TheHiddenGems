import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { Loader2 } from 'lucide-react-native';
import { useAppChrome } from '@/components/providers/AppProviders';
import { theme, typeStyle } from '@/constants/theme';

function BounceLetter({
  char,
  index,
  color,
}: {
  char: string;
  index: number;
  color: string;
}) {
  const bounce = useSharedValue(0);

  useEffect(() => {
    bounce.value = withDelay(
      index * 70,
      withRepeat(
        withSequence(
          withTiming(-7, { duration: 280, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 280, easing: Easing.in(Easing.quad) }),
          withDelay(220, withTiming(0, { duration: 0 })),
        ),
        -1,
        false,
      ),
    );
  }, [bounce, index]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateY: bounce.value }],
  }));

  return (
    <Animated.Text
      style={[
        typeStyle('labelMd'),
        styles.letter,
        { color },
        style,
        char === ' ' ? styles.space : null,
      ]}
    >
      {char === ' ' ? '\u00A0' : char}
    </Animated.Text>
  );
}

/** Loader2 + uppercase label on one row; letters bounce in a stagger wave. */
export function BounceLoader({
  label = 'Loading…',
  size = 22,
}: {
  label?: string;
  size?: number;
}) {
  const { colors } = useAppChrome();
  const spin = useSharedValue(0);
  const letters = useMemo(() => Array.from(label.toLocaleUpperCase()), [label]);

  useEffect(() => {
    spin.value = withRepeat(
      withTiming(360, { duration: 900, easing: Easing.linear }),
      -1,
      false,
    );
  }, [spin]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spin.value}deg` }],
  }));

  return (
    <View style={styles.wrap} accessibilityRole="progressbar" accessibilityLabel={label}>
      <View style={styles.row}>
        <Animated.View style={spinStyle}>
          <Loader2 size={size} color={colors.primary} strokeWidth={2.2} />
        </Animated.View>
        <View style={styles.letters}>
          {letters.map((char, index) => (
            <BounceLetter
              key={`${char}-${index}`}
              char={char}
              index={index}
              color={colors.textMuted}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    minHeight: 220,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.xl,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  letters: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  letter: {
    includeFontPadding: false,
  },
  space: {
    width: 6,
  },
});
