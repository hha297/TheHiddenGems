import { Pressable, StyleSheet, View } from 'react-native';
import { FolderPlus, MapPinPlus, NotebookPen } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

export type CreateAction = 'place' | 'post' | 'collection';

export function CreateActionSheetContent({
  onSelect,
}: {
  onSelect: (action: CreateAction) => void;
}) {
  const { t } = useTranslation(['navigation', 'places']);
  const { colors } = useAppChrome();

  const options: Array<{
    id: CreateAction;
    title: string;
    hint: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'place',
      title: t('navigation:contributeAddPlace'),
      hint: t('navigation:contributeAddPlaceHint'),
      icon: <MapPinPlus size={22} color={colors.primary} />,
    },
    {
      id: 'post',
      title: t('navigation:contributeShareExperience'),
      hint: t('navigation:contributeShareExperienceHint'),
      icon: <NotebookPen size={22} color={colors.primary} />,
    },
    {
      id: 'collection',
      title: t('navigation:createCollectionAction'),
      hint: t('navigation:createCollectionActionHint'),
      icon: <FolderPlus size={22} color={colors.primary} />,
    },
  ];

  return (
    <View style={styles.list}>
      {options.map((option) => (
        <Pressable
          key={option.id}
          accessibilityRole="button"
          accessibilityLabel={option.title}
          onPress={() => onSelect(option.id)}
          style={({ pressed }) => [
            styles.row,
            {
              borderColor: colors.border,
              backgroundColor: colors.surface,
            },
            pressed && { backgroundColor: colors.surfaceSoft },
          ]}
        >
          <View style={[styles.iconWrap, { backgroundColor: colors.primarySoft }]}>
            {option.icon}
          </View>
          <View style={styles.copy}>
            <Text variant="labelMd">{option.title}</Text>
            <Text variant="bodySm" tone="muted">
              {option.hint}
            </Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: theme.spacing.sm,
    paddingBottom: theme.spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    minHeight: 64,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    flex: 1,
    gap: theme.spacing.xxs,
  },
});