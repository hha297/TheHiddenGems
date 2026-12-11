import { StyleSheet, View } from 'react-native';
import {
  BedDouble,
  Briefcase,
  Check,
  Coffee,
  HeartPulse,
  Home,
  Landmark,
  MoonStar,
  Palette,
  ShoppingBag,
  Trees,
  Wrench,
  type LucideIcon,
} from 'lucide-react-native';
import {
  DEFAULT_CATEGORY_COLOR,
  getCategoryBySlug,
} from '@hiddengems/categories';
import { useAppChrome } from '@/components/providers/AppProviders';

const ICON_MAP: Record<string, LucideIcon> = {
  Trees,
  Landmark,
  Coffee,
  BedDouble,
  Palette,
  HeartPulse,
  MoonStar,
  ShoppingBag,
  Wrench,
  Briefcase,
  Home,
};

export function getCategoryLucideIcon(slug?: string | null): LucideIcon {
  const category = slug ? getCategoryBySlug(slug) : undefined;
  return ICON_MAP[category?.icon ?? 'Home'] ?? Home;
}

export const MARKER_IMAGE_VERSION = 'v5';
export const DEFAULT_MARKER_IMAGE_ID = `hg-cat-${MARKER_IMAGE_VERSION}-default`;

export function categoryMarkerImageId(
  slug: string | null | undefined,
  selected = false,
  verified = false,
): string {
  const base =
    slug && getCategoryBySlug(slug)
      ? `hg-cat-${MARKER_IMAGE_VERSION}-${slug}`
      : DEFAULT_MARKER_IMAGE_ID;
  if (selected && verified) return `${base}-selected-verified`;
  if (verified) return `${base}-verified`;
  if (selected) return `${base}-selected`;
  return base;
}

/** Map pin chrome matches web SVG markers — theme-independent for basemap contrast. */
const MAP_PIN = {
  forest: '#174C3C',
  ringFill: '#FFFFFF',
  accent: '#A8D96C',
  halo: 'rgba(23, 76, 60, 0.28)',
} as const;

/** React pin used both as Mapbox `Images` child and in filter chips. */
export function CategoryMapPin({
  slug,
  selected = false,
  verified = false,
  size = 56,
  variant = 'marker',
}: {
  slug?: string | null;
  selected?: boolean;
  verified?: boolean;
  size?: number;
  variant?: 'marker' | 'disc';
}) {
  const { colors } = useAppChrome();
  const category = slug ? getCategoryBySlug(slug) : undefined;
  const color = category?.color ?? DEFAULT_CATEGORY_COLOR;
  const Icon = ICON_MAP[category?.icon ?? 'Home'] ?? Home;
  const iconSize = Math.round(size * 0.4);

  if (variant === 'disc') {
    return (
      <View
        style={[
          styles.disc,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
            borderColor: selected ? colors.accent : 'transparent',
            borderWidth: selected ? 2 : 0,
          },
        ]}
      >
        <Icon size={iconSize} color="#FFFFFF" strokeWidth={2.4} />
      </View>
    );
  }

  const outer = size;
  const ring = Math.round(size * 0.9);
  const fill = Math.round(size * 0.7);
  const ringStroke = selected ? MAP_PIN.accent : MAP_PIN.forest;

  return (
    <View style={{ width: outer, height: outer, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={[
          styles.halo,
          {
            width: outer,
            height: outer,
            borderRadius: outer / 2,
            backgroundColor: MAP_PIN.halo,
          },
        ]}
      />
      <View
        style={[
          styles.ring,
          {
            width: ring,
            height: ring,
            borderRadius: ring / 2,
            borderColor: ringStroke,
            borderWidth: selected ? 2 : 1.5,
            backgroundColor: MAP_PIN.ringFill,
          },
        ]}
      >
        <View
          style={[
            styles.fill,
            {
              width: fill,
              height: fill,
              borderRadius: fill / 2,
              backgroundColor: color,
            },
          ]}
        >
          <Icon size={iconSize} color="#FFFFFF" strokeWidth={2.4} />
        </View>
      </View>
      {verified ? (
        <View style={[styles.badge, { right: 0, bottom: 0, backgroundColor: MAP_PIN.ringFill }]}>
          <View style={[styles.badgeInner, { backgroundColor: MAP_PIN.accent }]}>
            <Check size={10} color={MAP_PIN.forest} strokeWidth={3} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  disc: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: {
    position: 'absolute',
  },
  ring: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  fill: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeInner: {
    width: 14,
    height: 14,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
