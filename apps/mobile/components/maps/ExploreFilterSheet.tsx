import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { PLACE_CATEGORIES, type PlaceCategorySlug } from '@hiddengems/categories';
import { CategoryMapPin } from '@/components/maps/CategoryMapPin';
import { CountryPickerModal } from '@/components/maps/CountryPickerModal';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import {
  EMPTY_ADVANCED_FILTERS,
  type AdvancedMapFilters,
} from '@/lib/filter-places';
import { geoProvider } from '@/lib/geo/provider';
import type { GeoCity, GeoRegion } from '@/lib/geo/types';
import { theme } from '@/constants/theme';

function localizedCountryName(code: string, language: string, fallback: string) {
  if (code.startsWith('__')) return fallback;
  try {
    return new Intl.DisplayNames([language], { type: 'region' }).of(code) ?? fallback;
  } catch {
    return fallback;
  }
}

type ExploreFilterSheetProps = {
  selected: PlaceCategorySlug[];
  advanced: AdvancedMapFilters;
  onChangeCategories: (next: PlaceCategorySlug[]) => void;
  onChangeAdvanced: (next: AdvancedMapFilters) => void;
  onDone: () => void;
};

export function ExploreFilterSheet({
  selected,
  advanced,
  onChangeCategories,
  onChangeAdvanced,
  onDone,
}: ExploreFilterSheetProps) {
  const { t, i18n } = useTranslation(['navigation', 'categories', 'common', 'places']);
  const { colors } = useAppChrome();
  const [draftCategories, setDraftCategories] = useState(selected);
  const [draftFilters, setDraftFilters] = useState(advanced);
  const [countryPickerOpen, setCountryPickerOpen] = useState(false);
  const [regionQuery, setRegionQuery] = useState('');
  const [cityQuery, setCityQuery] = useState('');
  const [regions, setRegions] = useState<GeoRegion[]>([]);
  const [cities, setCities] = useState<GeoCity[]>([]);
  const [regionsLoading, setRegionsLoading] = useState(false);
  const [citiesLoading, setCitiesLoading] = useState(false);

  const selectedCountry = useMemo(
    () => geoProvider.listCountries().find((entry) => entry.code === draftFilters.countryCode) ?? null,
    [draftFilters.countryCode],
  );
  const countryLabel = selectedCountry
    ? localizedCountryName(selectedCountry.code, i18n.language, selectedCountry.name)
    : null;
  const isoCountrySelected = Boolean(
    draftFilters.countryCode && !draftFilters.countryCode.startsWith('__'),
  );

  const filteredRegions = useMemo(() => {
    const q = regionQuery.trim().toLowerCase();
    if (!q) return regions.slice(0, 40);
    return regions.filter((region) => region.name.toLowerCase().includes(q)).slice(0, 40);
  }, [regionQuery, regions]);

  const filteredCities = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return cities.slice(0, 40);
    return cities.filter((city) => city.name.toLowerCase().includes(q)).slice(0, 40);
  }, [cities, cityQuery]);

  useEffect(() => {
    const code = draftFilters.countryCode;
    if (!code || code.startsWith('__')) {
      setRegions([]);
      setRegionsLoading(false);
      return;
    }
    let cancelled = false;
    setRegionsLoading(true);
    void geoProvider
      .listRegions(code)
      .then((next) => {
        if (!cancelled) setRegions(next);
      })
      .catch(() => {
        if (!cancelled) setRegions([]);
      })
      .finally(() => {
        if (!cancelled) setRegionsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [draftFilters.countryCode]);

  useEffect(() => {
    const code = draftFilters.countryCode;
    if (!code || code.startsWith('__') || !draftFilters.region) {
      setCities([]);
      setCitiesLoading(false);
      return;
    }
    let cancelled = false;
    setCitiesLoading(true);
    void geoProvider
      .listCities(code, draftFilters.region)
      .then((next) => {
        if (!cancelled) setCities(next);
      })
      .catch(() => {
        if (!cancelled) setCities([]);
      })
      .finally(() => {
        if (!cancelled) setCitiesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [draftFilters.countryCode, draftFilters.region]);

  const toggleCategory = (slug: PlaceCategorySlug) => {
    setDraftCategories((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <Text variant="labelMd">{t('navigation:exploreCategories')}</Text>
      <Text variant="bodySm" tone="muted">
        {t('navigation:exploreCategoriesBody')}
      </Text>
      <View style={styles.chipRow}>
        <Chip
          label={t('navigation:allPlaces')}
          selected={draftCategories.length === 0}
          onPress={() => setDraftCategories([])}
        />
        {PLACE_CATEGORIES.map((category) => {
          const active = draftCategories.includes(category.slug);
          return (
            <Pressable
              key={category.slug}
              onPress={() => toggleCategory(category.slug)}
              style={[
                styles.categoryChip,
                {
                  borderColor: active ? category.color : colors.border,
                  backgroundColor: active ? `${category.color}22` : colors.surfaceSoft,
                },
              ]}
            >
              <CategoryMapPin slug={category.slug} size={22} variant="disc" selected={active} />
              <Text variant="meta" style={{ color: active ? category.color : colors.text }}>
                {t(`categories:${category.labelKey}`, { defaultValue: category.slug })}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.sectionHeader}>
        <Text variant="labelMd">{t('navigation:advancedFilters')}</Text>
        <Pressable
          onPress={() => {
            setDraftFilters(EMPTY_ADVANCED_FILTERS);
            setRegionQuery('');
            setCityQuery('');
          }}
        >
          <Text variant="meta" tone="primary">
            {t('common:clearAll')}
          </Text>
        </Pressable>
      </View>

      <View style={styles.switchRow}>
        <Text variant="bodySm" style={styles.switchLabel}>
          {t('navigation:filterHasLocality')}
        </Text>
        <Switch
          value={draftFilters.requireLocality}
          onValueChange={(value) =>
            setDraftFilters((prev) => ({ ...prev, requireLocality: value }))
          }
          trackColor={{ true: colors.primary, false: colors.border }}
        />
      </View>

      <Text variant="meta" tone="muted">
        {t('places:browseCountry')}
      </Text>
      <Pressable
        onPress={() => setCountryPickerOpen(true)}
        style={[styles.countryTrigger, { borderColor: colors.border, backgroundColor: colors.surface }]}
      >
        <Text variant="bodySm" tone={countryLabel ? 'ink' : 'muted'}>
          {countryLabel ?? t('places:browseAnyCountry')}
        </Text>
      </Pressable>

      <TextField
        label={t('places:browseRegion')}
        value={regionQuery || draftFilters.region || ''}
        onChangeText={(value) => {
          setRegionQuery(value);
          if (!value.trim()) {
            setDraftFilters((prev) => ({ ...prev, region: null, locality: null }));
          }
        }}
        placeholder={t('places:browseAnyRegion')}
        editable={isoCountrySelected}
      />
      {regionsLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {isoCountrySelected && (regionQuery.trim().length > 0 || !draftFilters.region) ? (
        <View style={styles.optionList}>
          {filteredRegions.map((region) => (
            <Pressable
              key={`${region.countryCode}-${region.code}`}
              onPress={() => {
                setDraftFilters((prev) => ({
                  ...prev,
                  region: region.name,
                  locality: null,
                }));
                setRegionQuery('');
                setCityQuery('');
              }}
              style={[styles.optionRow, { borderColor: colors.border }]}
            >
              <Text variant="bodySm">{region.name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <TextField
        label={t('places:browseCity')}
        value={cityQuery || draftFilters.locality || ''}
        onChangeText={(value) => {
          setCityQuery(value);
          if (!value.trim()) {
            setDraftFilters((prev) => ({ ...prev, locality: null }));
          }
        }}
        placeholder={t('places:browseAnyCity')}
        editable={Boolean(draftFilters.region)}
      />
      {citiesLoading ? <ActivityIndicator color={colors.primary} /> : null}
      {draftFilters.region && (cityQuery.trim().length > 0 || !draftFilters.locality) ? (
        <View style={styles.optionList}>
          {filteredCities.map((city) => (
            <Pressable
              key={city.id}
              onPress={() => {
                setDraftFilters((prev) => ({ ...prev, locality: city.name }));
                setCityQuery('');
              }}
              style={[styles.optionRow, { borderColor: colors.border }]}
            >
              <Text variant="bodySm">{city.name}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={styles.actions}>
        <Button
          label={t('common:clearAll')}
          variant="secondary"
          onPress={() => {
            setDraftCategories([]);
            setDraftFilters(EMPTY_ADVANCED_FILTERS);
            setRegionQuery('');
            setCityQuery('');
          }}
          style={styles.action}
        />
        <Button
          label={t('navigation:applyFilters')}
          onPress={() => {
            onChangeCategories(draftCategories);
            onChangeAdvanced(draftFilters);
            onDone();
          }}
          style={styles.action}
        />
      </View>

      <CountryPickerModal
        visible={countryPickerOpen}
        selectedCode={draftFilters.countryCode}
        onClose={() => setCountryPickerOpen(false)}
        onSelect={(country) => {
          setDraftFilters((prev) => ({
            ...prev,
            countryCode: country?.code ?? null,
            region: null,
            locality: null,
          }));
          setRegionQuery('');
          setCityQuery('');
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  categoryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    paddingVertical: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  switchLabel: {
    flex: 1,
  },
  countryTrigger: {
    minHeight: theme.interaction.touchTargetMin,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: theme.radii.sm,
    paddingHorizontal: theme.spacing.md,
    justifyContent: 'center',
  },
  optionList: {
    gap: theme.spacing.xs,
    maxHeight: 180,
  },
  optionRow: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: theme.radii.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.sm,
  },
  action: {
    flex: 1,
  },
});
