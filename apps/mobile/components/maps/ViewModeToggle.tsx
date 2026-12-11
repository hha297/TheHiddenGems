import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { LayoutGrid, Map as MapIcon } from 'lucide-react-native';
import { useAppChrome } from '@/components/providers/AppProviders';
import { theme } from '@/constants/theme';

export type ExploreViewMode = 'map' | 'list';

export function ViewModeToggle({
  viewMode,
  onViewModeChange,
  orientation = 'vertical',
}: {
  viewMode: ExploreViewMode;
  onViewModeChange: (mode: ExploreViewMode) => void;
  orientation?: 'vertical' | 'horizontal';
}) {
  const { t } = useTranslation(['common']);
  const { colors } = useAppChrome();
  const vertical = orientation === 'vertical';

  const segment = (mode: ExploreViewMode, label: string, icon: React.ReactNode) => {
    const active = viewMode === mode;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        onPress={() => onViewModeChange(mode)}
        style={[
          styles.segment,
          active && { backgroundColor: colors.primarySoft },
        ]}
      >
        {icon}
      </Pressable>
    );
  };

  return (
    <View
      accessibilityRole="toolbar"
      accessibilityLabel={t('common:map')}
      style={[
        styles.wrap,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          flexDirection: vertical ? 'column' : 'row',
        },
        theme.shadows.medium,
      ]}
    >
      {segment(
        'map',
        t('common:map'),
        <MapIcon size={16} color={viewMode === 'map' ? colors.primary : colors.textMuted} />,
      )}
      {segment(
        'list',
        t('common:list'),
        <LayoutGrid size={16} color={viewMode === 'list' ? colors.primary : colors.textMuted} />,
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: theme.radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 4,
    gap: 2,
  },
  segment: {
    width: 36,
    height: 36,
    borderRadius: theme.radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
