import { useId, useMemo, useState } from 'react';
import {
  StyleSheet,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { useTranslation } from 'react-i18next';
import { getCategoryBySlug, getCategoryColor } from '@hiddengems/categories';
import { getCategoryLucideIcon } from '@/components/maps/CategoryMapPin';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

/** Web repeating-linear-gradient period: 11px gap + 1px line = 12px */
const GRID = 12;

/**
 * Same opacity as web `${color}XX` suffix.
 * Use rgba — Android often ignores / misreads 8-digit hex on View.
 */
function withAlpha(hex: string, alphaByte: number): string {
  const raw = hex.trim().replace('#', '');
  if (raw.length < 6) return hex;
  const r = Number.parseInt(raw.slice(0, 2), 16);
  const g = Number.parseInt(raw.slice(2, 4), 16);
  const b = Number.parseInt(raw.slice(4, 6), 16);
  if (![r, g, b].every((n) => Number.isFinite(n))) return hex;
  return `rgba(${r},${g},${b},${+(alphaByte / 255).toFixed(4)})`;
}

function hexOpacity(hexByte: number) {
  return hexByte / 255;
}

/**
 * Port of web `CategoryVisual` (apps/web/components/place/CategoryVisual.tsx):
 *
 * backgroundColor: `${color}12`
 * backgroundImage:
 *   linear-gradient(145deg, ${color}22 0%, transparent 55%),
 *   linear-gradient(325deg, ${color}18 0%, transparent 58%),
 *   repeating-linear-gradient(90deg, … ${color}0a …),
 *   repeating-linear-gradient(0deg, … ${color}08 …)
 * + radial overlay opacity-30: ellipse at 70% 18%, ${color}28
 */
export function CategoryVisual({
  categorySlug,
  size = 'md',
  showLabel = true,
  style,
}: {
  categorySlug: string | null;
  size?: 'sm' | 'md' | 'lg' | 'hero';
  showLabel?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation(['categories', 'places']);
  const reactId = useId().replace(/:/g, '');
  const category = categorySlug ? getCategoryBySlug(categorySlug) : undefined;
  const color = getCategoryColor(categorySlug);
  const Icon = getCategoryLucideIcon(categorySlug);
  const label = category
    ? t(`categories:${category.labelKey}`)
    : t('places:preview');

  const [sizePx, setSizePx] = useState({ w: 0, h: 0 });

  const disc =
    size === 'hero' ? 64 : size === 'lg' ? 56 : size === 'sm' ? 40 : 48;
  const iconPx =
    size === 'hero' ? 32 : size === 'lg' ? 28 : size === 'sm' ? 20 : 24;

  const gradA = `cv-a-${reactId}`;
  const gradB = `cv-b-${reactId}`;
  const gradR = `cv-r-${reactId}`;

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    const w = Math.round(width);
    const h = Math.round(height);
    if (w > 0 && h > 0 && (w !== sizePx.w || h !== sizePx.h)) {
      setSizePx({ w, h });
    }
  };

  const vCount = sizePx.w > 0 ? Math.ceil(sizePx.w / GRID) + 1 : 0;
  const hCount = sizePx.h > 0 ? Math.ceil(sizePx.h / GRID) + 1 : 0;
  const vLines = useMemo(
    () => Array.from({ length: vCount }, (_, i) => i),
    [vCount],
  );
  const hLines = useMemo(
    () => Array.from({ length: hCount }, (_, i) => i),
    [hCount],
  );

  return (
    <View
      onLayout={onLayout}
      style={[
        styles.root,
        // Web: backgroundColor `${color}12`
        { backgroundColor: withAlpha(color, 0x12) },
        style,
      ]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {sizePx.w > 0 && sizePx.h > 0 ? (
        <Svg
          width={sizePx.w}
          height={sizePx.h}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        >
          <Defs>
            {/* web: linear-gradient(145deg, ${color}22 0%, transparent 55%) */}
            <LinearGradient id={gradA} x1="0" y1="0" x2={sizePx.w * 0.72} y2={sizePx.h}>
              <Stop offset="0" stopColor={color} stopOpacity={hexOpacity(0x22)} />
              <Stop offset="0.55" stopColor={color} stopOpacity={0} />
            </LinearGradient>
            {/* web: linear-gradient(325deg, ${color}18 0%, transparent 58%) */}
            <LinearGradient
              id={gradB}
              x1={sizePx.w}
              y1={sizePx.h}
              x2={sizePx.w * 0.28}
              y2={0}
            >
              <Stop offset="0" stopColor={color} stopOpacity={hexOpacity(0x18)} />
              <Stop offset="0.58" stopColor={color} stopOpacity={0} />
            </LinearGradient>
            {/* web: radial-gradient(ellipse at 70% 18%, ${color}28, transparent 60%) */}
            <RadialGradient
              id={gradR}
              cx={sizePx.w * 0.7}
              cy={sizePx.h * 0.18}
              rx={sizePx.w * 0.55}
              ry={sizePx.h * 0.5}
              fx={sizePx.w * 0.7}
              fy={sizePx.h * 0.18}
              gradientUnits="userSpaceOnUse"
            >
              <Stop offset="0" stopColor={color} stopOpacity={hexOpacity(0x28)} />
              <Stop offset="0.6" stopColor={color} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={sizePx.w} height={sizePx.h} fill={`url(#${gradA})`} />
          <Rect width={sizePx.w} height={sizePx.h} fill={`url(#${gradB})`} />
          {/* web: absolute inset-0 opacity-30 */}
          <Rect
            width={sizePx.w}
            height={sizePx.h}
            fill={`url(#${gradR})`}
            opacity={0.3}
          />
        </Svg>
      ) : null}

      {/* web grid: ${color}0a vertical, ${color}08 horizontal */}
      {vLines.map((i) => (
        <View
          key={`v-${i}`}
          style={[styles.vLine, { left: i * GRID, backgroundColor: withAlpha(color, 0x0a) }]}
        />
      ))}
      {hLines.map((i) => (
        <View
          key={`h-${i}`}
          style={[styles.hLine, { top: i * GRID, backgroundColor: withAlpha(color, 0x08) }]}
        />
      ))}

      <View
        style={[
          styles.discWrap,
          {
            width: disc,
            height: disc,
            marginLeft: -disc / 2,
            marginTop: -disc / 2,
            borderRadius: disc / 2,
            backgroundColor: color,
          },
        ]}
      >
        <Icon size={iconPx} color="#FFFFFF" strokeWidth={1.85} />
      </View>
      {showLabel ? (
        <Text
          variant={size === 'sm' ? 'meta' : 'labelMd'}
          tone="ink"
          numberOfLines={1}
          style={[
            styles.label,
            size === 'hero' ? styles.labelHero : null,
            { top: '50%', marginTop: disc / 2 + (size === 'hero' ? 16 : 8) },
          ]}
        >
          {label}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    overflow: 'hidden',
    position: 'relative',
  },
  vLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1,
    zIndex: 0,
  },
  hLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    zIndex: 0,
  },
  discWrap: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.25)',
    ...theme.shadows.medium,
  },
  label: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 1,
    textAlign: 'center',
    fontWeight: '600',
    paddingHorizontal: 12,
  },
  labelHero: {
    fontSize: 16,
    letterSpacing: 0.3,
  },
});
