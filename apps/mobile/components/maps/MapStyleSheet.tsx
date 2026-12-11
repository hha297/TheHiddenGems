import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  Check,
  Map as MapIcon,
  Moon,
  Mountain,
  Satellite,
  Sun,
  type LucideIcon,
} from 'lucide-react-native';
import { DEFAULT_MAPBOX_STYLES } from '@hiddengems/api/mapbox';
import type { MapStyleId } from '@hiddengems/types';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

const STYLE_PREVIEWS: Record<
  MapStyleId,
  { icon: LucideIcon; colors: [string, string, string]; iconColor: string }
> = {
  standard: {
    icon: MapIcon,
    colors: ['#d7e6d4', '#9fbf9a', '#6f8f7a'],
    iconColor: '#1f3b2d',
  },
  satellite: {
    icon: Satellite,
    colors: ['#1b2a38', '#3d5a40', '#8a7a4a'],
    iconColor: '#FFFFFF',
  },
  outdoors: {
    icon: Mountain,
    colors: ['#cfe8c4', '#7fae6e', '#4f7a4a'],
    iconColor: '#243d24',
  },
  light: {
    icon: Sun,
    colors: ['#f7f4ef', '#e7e2d8', '#d5d0c6'],
    iconColor: '#5c574e',
  },
  dark: {
    icon: Moon,
    colors: ['#2a2e33', '#1a1d21', '#0f1114'],
    iconColor: '#d7dde5',
  },
};

const STYLE_IDS = Object.keys(DEFAULT_MAPBOX_STYLES) as MapStyleId[];

export function MapStyleSheet({
  selected,
  onSelect,
}: {
  selected: MapStyleId;
  onSelect: (id: MapStyleId) => void;
}) {
  const { t } = useTranslation('map');
  const { colors } = useAppChrome();

  return (
    <View style={styles.wrap}>
      {STYLE_IDS.map((id) => {
        const def = DEFAULT_MAPBOX_STYLES[id];
        const preview = STYLE_PREVIEWS[id];
        const Icon = preview.icon;
        const active = selected === id;
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(id)}
            style={[
              styles.row,
              {
                borderColor: active ? colors.primary : colors.border,
                backgroundColor: active ? colors.primarySoft : colors.surfaceSoft,
              },
            ]}
          >
            <View
              style={[
                styles.preview,
                {
                  backgroundColor: preview.colors[1],
                  borderColor: colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.previewBand,
                  { backgroundColor: preview.colors[0], top: 0 },
                ]}
              />
              <View
                style={[
                  styles.previewBand,
                  { backgroundColor: preview.colors[2], bottom: 0 },
                ]}
              />
              <Icon size={18} color={preview.iconColor} />
            </View>
            <View style={styles.copy}>
              <Text variant="labelMd">{t(def.labelKey)}</Text>
              <Text variant="meta" tone="muted">
                {t(def.descriptionKey)}
              </Text>
            </View>
            {active ? <Check size={18} color={colors.primary} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: theme.spacing.sm },
  row: {
    minHeight: theme.interaction.touchTargetMin,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: theme.radii.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  preview: {
    width: 52,
    height: 40,
    borderRadius: theme.radii.sm,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: '34%',
    opacity: 0.9,
  },
  copy: { flex: 1, gap: 2 },
});
