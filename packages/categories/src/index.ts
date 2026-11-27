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
  | 'housing';

export type PlaceCategoryDefinition = {
  slug: PlaceCategorySlug;
  /** Lucide icon name shared across web + mobile */
  icon: string;
  /** i18n key under `categories` namespace */
  labelKey: string;
  /** Shown in top quick-filter row */
  quickFilter: boolean;
};

export const PLACE_CATEGORIES: readonly PlaceCategoryDefinition[] = [
  { slug: 'nature', icon: 'Trees', labelKey: 'nature', quickFilter: true },
  { slug: 'attractions', icon: 'Landmark', labelKey: 'attractions', quickFilter: true },
  { slug: 'food-drink', icon: 'Coffee', labelKey: 'foodDrink', quickFilter: true },
  { slug: 'accommodation', icon: 'BedDouble', labelKey: 'accommodation', quickFilter: true },
  { slug: 'shops', icon: 'ShoppingBag', labelKey: 'shops', quickFilter: false },
  { slug: 'services', icon: 'Wrench', labelKey: 'services', quickFilter: false },
  { slug: 'work-study', icon: 'Briefcase', labelKey: 'workStudy', quickFilter: false },
  { slug: 'housing', icon: 'Home', labelKey: 'housing', quickFilter: false },
] as const;

export const QUICK_FILTER_CATEGORIES = PLACE_CATEGORIES.filter((c) => c.quickFilter);

export function getCategoryBySlug(slug: string): PlaceCategoryDefinition | undefined {
  return PLACE_CATEGORIES.find((c) => c.slug === slug);
}

export const PLACE_CATEGORY_SLUGS = PLACE_CATEGORIES.map((c) => c.slug);
