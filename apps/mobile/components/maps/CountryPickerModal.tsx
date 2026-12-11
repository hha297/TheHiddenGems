import { useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react-native';
import { useAppChrome } from '@/components/providers/AppProviders';
import { CountryFlag } from '@/components/ui/CountryFlag';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { geoProvider, matchCountrySearch } from '@/lib/geo/provider';
import type { GeoCountry } from '@/lib/geo/types';
import { theme } from '@/constants/theme';

function localizedCountryName(code: string, language: string, fallback: string) {
  if (code.startsWith('__')) return fallback;
  try {
    const display = new Intl.DisplayNames([language], { type: 'region' });
    return display.of(code) ?? fallback;
  } catch {
    return fallback;
  }
}

export function CountryPickerModal({
  visible,
  selectedCode,
  onSelect,
  onClose,
}: {
  visible: boolean;
  selectedCode: string | null;
  onSelect: (country: GeoCountry | null) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppChrome();
  const { t, i18n } = useTranslation(['places', 'common']);
  const [query, setQuery] = useState('');
  const countries = useMemo(() => geoProvider.listCountries(), []);

  const filtered = useMemo(() => {
    return countries
      .map((country) => ({
        country,
        label: localizedCountryName(country.code, i18n.language, country.name),
      }))
      .filter(({ country, label }) => {
        if (!query.trim()) return true;
        return (
          matchCountrySearch(country, query) ||
          label.toLowerCase().includes(query.trim().toLowerCase())
        );
      });
  }, [countries, i18n.language, query]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View
        style={[
          styles.root,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top + theme.spacing.sm,
            paddingBottom: insets.bottom + theme.spacing.sm,
          },
        ]}
      >
        <View style={styles.header}>
          <Text variant="headingSm">{t('places:browseCountry')}</Text>
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={12}>
            <X size={22} color={colors.text} />
          </Pressable>
        </View>

        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder={t('places:browseSearchCountry', { defaultValue: 'Search countries…' })}
          autoFocus
        />

        <Pressable
          onPress={() => {
            onSelect(null);
            onClose();
          }}
          style={[styles.row, { borderColor: colors.border }]}
        >
          <Text variant="bodySm" tone="muted">
            {t('places:browseAnyCountry')}
          </Text>
        </Pressable>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.country.code}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => {
            const active = selectedCode === item.country.code;
            return (
              <Pressable
                onPress={() => {
                  onSelect(item.country);
                  onClose();
                }}
                style={[
                  styles.row,
                  {
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primarySoft : colors.surface,
                  },
                ]}
              >
                <CountryFlag code={item.country.code} />
                <Text variant="bodySm" style={styles.label}>
                  {item.label}
                </Text>
              </Pressable>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  row: {
    minHeight: theme.interaction.touchTargetMin,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: theme.radii.sm,
    paddingHorizontal: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.xs,
  },
  label: {
    flex: 1,
  },
});
