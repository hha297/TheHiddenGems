import { Modal, Pressable, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react-native';
import { LOCALE_META, SUPPORTED_LOCALES, type AppLocale } from '@hiddengems/i18n';
import { useAppChrome } from '@/components/providers/AppProviders';
import { LocaleFlag } from '@/components/ui/LocaleFlag';
import { Text } from '@/components/ui/Text';
import { theme } from '@/constants/theme';

export function LocalePickerModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation('common');
  const { locale, setLocale, colors } = useAppChrome();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        style={[styles.backdrop, { backgroundColor: colors.overlay }]}
        onPress={onClose}
        accessibilityRole="button"
      >
        <Pressable
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={(event) => event.stopPropagation()}
        >
          <Text variant="headingSm">{t('language')}</Text>
          {SUPPORTED_LOCALES.map((code) => {
            const selected = code === locale;
            return (
              <Pressable
                key={code}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  setLocale(code as AppLocale);
                  onClose();
                }}
                style={[
                  styles.row,
                  selected && { backgroundColor: colors.primarySoft },
                ]}
              >
                <LocaleFlag locale={code as AppLocale} width={24} height={16} />
                <Text
                  variant="labelMd"
                  tone={selected ? 'primary' : 'ink'}
                  style={styles.name}
                >
                  {LOCALE_META[code].nativeName}
                </Text>
                {selected ? <Check size={16} color={colors.primary} strokeWidth={2.5} /> : null}
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: theme.spacing.xl,
  },
  card: {
    borderRadius: theme.radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: theme.spacing.lg,
    gap: theme.spacing.sm,
    ...theme.shadows.high,
  },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.sm,
  },
  name: { flex: 1 },
});
