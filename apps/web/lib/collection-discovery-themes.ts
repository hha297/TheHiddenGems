import type { PlaceCategorySlug } from '@hiddengems/categories';

/**
 * Discovery themes map onto existing place categories — not a second taxonomy.
 * A collection matches a theme when any of its published places carry that category.
 */
export type CollectionDiscoveryThemeId =
  | 'nature'
  | 'food-drink'
  | 'work-study'
  | 'shops'
  | 'attractions'
  | 'arts-culture'
  | 'accommodation'
  | 'housing'
  | 'wellness';

export type CollectionDiscoveryTheme = {
  id: CollectionDiscoveryThemeId;
  /** Place category slugs used for browse_collections filtering */
  categorySlugs: PlaceCategorySlug[];
  icon: string;
  labelKey: string;
  descriptionKey: string;
};

export const COLLECTION_DISCOVERY_THEMES: readonly CollectionDiscoveryTheme[] = [
  {
    id: 'nature',
    categorySlugs: ['nature'],
    icon: 'Trees',
    labelKey: 'collectionsThemeNature',
    descriptionKey: 'collectionsThemeNatureBody',
  },
  {
    id: 'food-drink',
    categorySlugs: ['food-drink'],
    icon: 'Coffee',
    labelKey: 'collectionsThemeFood',
    descriptionKey: 'collectionsThemeFoodBody',
  },
  {
    id: 'work-study',
    categorySlugs: ['work-study'],
    icon: 'Briefcase',
    labelKey: 'collectionsThemeWork',
    descriptionKey: 'collectionsThemeWorkBody',
  },
  {
    id: 'shops',
    categorySlugs: ['shops'],
    icon: 'ShoppingBag',
    labelKey: 'collectionsThemeShopping',
    descriptionKey: 'collectionsThemeShoppingBody',
  },
  {
    id: 'attractions',
    categorySlugs: ['attractions'],
    icon: 'Landmark',
    labelKey: 'collectionsThemeTravel',
    descriptionKey: 'collectionsThemeTravelBody',
  },
  {
    id: 'arts-culture',
    categorySlugs: ['arts-culture'],
    icon: 'Palette',
    labelKey: 'collectionsThemeCulture',
    descriptionKey: 'collectionsThemeCultureBody',
  },
  {
    id: 'accommodation',
    categorySlugs: ['accommodation'],
    icon: 'BedDouble',
    labelKey: 'collectionsThemeStay',
    descriptionKey: 'collectionsThemeStayBody',
  },
  {
    id: 'housing',
    categorySlugs: ['housing'],
    icon: 'Home',
    labelKey: 'collectionsThemeHousing',
    descriptionKey: 'collectionsThemeHousingBody',
  },
  {
    id: 'wellness',
    categorySlugs: ['wellness'],
    icon: 'HeartPulse',
    labelKey: 'collectionsThemeWellness',
    descriptionKey: 'collectionsThemeWellnessBody',
  },
] as const;

export function getThemeById(
  id: string | null | undefined,
): CollectionDiscoveryTheme | undefined {
  if (!id) return undefined;
  return COLLECTION_DISCOVERY_THEMES.find((theme) => theme.id === id);
}

export function formatCollectionGeoLine(card: {
  geoLocality: string | null;
  geoRegion: string | null;
  geoCountryCode: string | null;
}): string | null {
  if (card.geoLocality && card.geoCountryCode) {
    return `${card.geoLocality} · ${card.geoCountryCode}`;
  }
  const parts = [card.geoLocality, card.geoRegion, card.geoCountryCode].filter(
    (part): part is string => Boolean(part?.trim()),
  );
  return parts.length ? parts.slice(0, 2).join(' · ') : null;
}
