import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MapPinned } from 'lucide-react-native';
import type { Coordinates, MapStyleId } from '@hiddengems/types';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { MapboxMakiIcon, resolveMakiSlug } from '@/components/maps/MapboxMakiIcon';
import {
  getMapboxPoiCategoryKey,
  getMapboxPoiCategoryLabel,
  getMapboxPoiChipColors,
  getMapboxPoiIcon,
} from '@/lib/mapbox-poi-icons';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import { theme } from '@/constants/theme';

export type MapSpotInfo = {
  coordinates: Coordinates;
  featureName?: string | null;
  address?: string | null;
  locality?: string | null;
  region?: string | null;
  countryCode?: string | null;
  loading?: boolean;
  matchedNearbyPoi?: boolean;
  poiCategory?: string | null;
  poiMaki?: string | null;
  featureType?: string | null;
  properties?: Record<string, unknown> | null;
};

export function MapSpotSheet({
  spot,
  onClose,
  onAddPlace,
  styleId = 'standard',
}: {
  spot: MapSpotInfo;
  onClose: () => void;
  onAddPlace: () => void;
  /** Active basemap — chip colors follow style palette. */
  styleId?: MapStyleId;
}) {
  const { t, i18n } = useTranslation(['places', 'common', 'map']);
  const { colors } = useAppChrome();

  const title =
    spot.featureName?.trim() ||
    spot.address?.split(',')[0]?.trim() ||
    null;
  const addressLine =
    spot.address?.trim() ||
    formatPlaceLocationLine(
      {
        locality: spot.locality,
        region: spot.region,
        countryCode: spot.countryCode,
      },
      i18n.language,
    );

  const hitClass =
    typeof spot.properties?.class === 'string' ? spot.properties.class : null;
  const hitMode =
    typeof spot.properties?.mode === 'string' ? spot.properties.mode : null;
  const hitMaki =
    spot.poiMaki ||
    (typeof spot.properties?.maki === 'string' ? spot.properties.maki : null);
  const poiInput = {
    maki: hitMaki,
    class: hitClass,
    category: spot.poiCategory,
    type: spot.featureType,
    properties: spot.properties,
  };
  const PoiIcon = getMapboxPoiIcon(poiInput);
  const chip = getMapboxPoiChipColors(poiInput, styleId);
  const makiSlug = resolveMakiSlug(
    hitMaki,
    hitMode,
    hitClass,
    spot.featureType,
  );
  const categoryKey = getMapboxPoiCategoryKey(poiInput);
  // Hide generic "Address" type label — keep the actual address value below.
  const categoryLabel =
    categoryKey && categoryKey !== 'address'
      ? t(`map:poi.${categoryKey}`, {
          defaultValue: getMapboxPoiCategoryLabel(poiInput) ?? categoryKey,
        })
      : null;
  const showPoiIcon = Boolean(
    spot.matchedNearbyPoi ||
      spot.poiCategory ||
      hitMaki ||
      hitMode ||
      spot.featureName,
  );
  const iconBg = chip?.background ?? colors.primarySoft;
  const iconFg = chip?.foreground ?? colors.primary;
  const iconBorder = chip?.border;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <View
          style={[
            styles.icon,
            chip || makiSlug ? styles.iconChip : null,
            { backgroundColor: iconBg },
            iconBorder ? { borderWidth: 1, borderColor: iconBorder } : null,
          ]}
        >
          {makiSlug ? (
            <MapboxMakiIcon name={makiSlug} color={iconFg} size={22} />
          ) : showPoiIcon ? (
            <PoiIcon size={22} color={iconFg} strokeWidth={2.2} />
          ) : (
            <MapPinned size={22} color={iconFg} />
          )}
        </View>
        <View style={styles.headerCopy}>
          {spot.loading && !title ? (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          ) : (
            <Text variant="headingMd">{title || t('places:unnamedArea')}</Text>
          )}
          {categoryLabel ? (
            <Text variant="meta" tone="primary">
              {categoryLabel}
            </Text>
          ) : null}
          {addressLine ? (
            <Text variant="bodySm" tone="muted">
              {addressLine}
            </Text>
          ) : null}
        </View>
      </View>

      <Text variant="labelMd">{t('places:spotEmptyTitle')}</Text>
      <Text variant="bodySm" tone="muted">
        {t('places:spotEmptyHint')}
      </Text>

      <View style={styles.actions}>
        <Button
          label={t('places:spotEmptyCta')}
          onPress={onAddPlace}
          fullWidth
          disabled={spot.loading}
        />
        <Button label={t('common:close')} variant="secondary" onPress={onClose} fullWidth />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: theme.spacing.md },
  header: { flexDirection: 'row', gap: theme.spacing.md, alignItems: 'flex-start' },
  icon: {
    width: 48,
    height: 48,
    borderRadius: theme.radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  /** Round disc like Mapbox Standard POI markers. */
  iconChip: {
    borderRadius: 24,
  },
  headerCopy: { flex: 1, gap: theme.spacing.xxs },
  loader: { alignSelf: 'flex-start', marginTop: theme.spacing.xs },
  actions: { gap: theme.spacing.sm, marginTop: theme.spacing.sm },
});
