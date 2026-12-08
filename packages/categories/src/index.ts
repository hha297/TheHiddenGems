/**
 * Central place categories — keep in sync with supabase/seed.sql.
 * UI labels come from i18n keys (`categories.<slug>`).
 */

export type PlaceCategorySlug =
  | 'nature'
  | 'food-drink'
  | 'shops'
  | 'services'
  | 'accommodation'
  | 'work-study'
  | 'attractions'
  | 'housing'
  | 'arts-culture'
  | 'wellness'
  | 'nightlife';

export type PlaceCategoryDefinition = {
  slug: PlaceCategorySlug;
  /** Lucide icon name shared across web + mobile */
  icon: string;
  /** i18n key under `categories` namespace */
  labelKey: string;
  /** Shown in top quick-filter row */
  quickFilter: boolean;
  /** Map marker / chip accent — restrained palette, not status colors */
  color: string;
};

export const PLACE_CATEGORIES: readonly PlaceCategoryDefinition[] = [
  { slug: 'nature', icon: 'Trees', labelKey: 'nature', quickFilter: true, color: '#2F7D4B' },
  { slug: 'attractions', icon: 'Landmark', labelKey: 'attractions', quickFilter: true, color: '#3B6BA5' },
  { slug: 'food-drink', icon: 'Coffee', labelKey: 'foodDrink', quickFilter: true, color: '#C9784E' },
  { slug: 'accommodation', icon: 'BedDouble', labelKey: 'accommodation', quickFilter: true, color: '#6B5B95' },
  { slug: 'arts-culture', icon: 'Palette', labelKey: 'artsCulture', quickFilter: false, color: '#B85C8A' },
  { slug: 'wellness', icon: 'HeartPulse', labelKey: 'wellness', quickFilter: false, color: '#2A9D8F' },
  { slug: 'nightlife', icon: 'MoonStar', labelKey: 'nightlife', quickFilter: false, color: '#4A3F6B' },
  { slug: 'shops', icon: 'ShoppingBag', labelKey: 'shops', quickFilter: false, color: '#C49A2A' },
  { slug: 'services', icon: 'Wrench', labelKey: 'services', quickFilter: false, color: '#5C6B73' },
  { slug: 'work-study', icon: 'Briefcase', labelKey: 'workStudy', quickFilter: false, color: '#3D5A80' },
  { slug: 'housing', icon: 'Home', labelKey: 'housing', quickFilter: false, color: '#8B6F47' },
] as const;

export const DEFAULT_CATEGORY_COLOR = '#242820';

export function getCategoryColor(slug: string | null | undefined): string {
  if (!slug) return DEFAULT_CATEGORY_COLOR;
  return getCategoryBySlug(slug)?.color ?? DEFAULT_CATEGORY_COLOR;
}

export const QUICK_FILTER_CATEGORIES = PLACE_CATEGORIES.filter((c) => c.quickFilter);

export function getCategoryBySlug(slug: string): PlaceCategoryDefinition | undefined {
  return PLACE_CATEGORIES.find((c) => c.slug === slug);
}

export const PLACE_CATEGORY_SLUGS = PLACE_CATEGORIES.map((c) => c.slug);

export {
  PLACE_TYPES,
  PLACE_TYPE_SLUGS,
  CATEGORY_PLACE_TYPES,
  getPlaceTypeBySlug,
  isPlaceTypeSlug,
  placeTypesForCategory,
  isPlaceTypeCompatibleWithCategory,
  type PlaceTypeSlug,
  type PlaceTypeDefinition,
} from './place-types';
