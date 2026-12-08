import type { PlaceCategorySlug } from './index';

/**
 * Place Type taxonomy — kind of real-world entity.
 * Category organizes discovery; Place Type drives verification profiles.
 */

export type PlaceTypeSlug =
  | 'natural_feature'
  | 'natural_area'
  | 'water_feature'
  | 'outdoor_recreation'
  | 'trail_route'
  | 'viewpoint'
  | 'park_garden'
  | 'protected_area'
  | 'building'
  | 'historic_site'
  | 'monument_memorial'
  | 'cultural_venue'
  | 'arts_venue'
  | 'entertainment_venue'
  | 'food_drink_venue'
  | 'accommodation'
  | 'retail_store'
  | 'market'
  | 'shopping_centre'
  | 'wellness_facility'
  | 'sports_facility'
  | 'public_facility'
  | 'service_facility'
  | 'educational_facility'
  | 'workspace'
  | 'residential_property'
  | 'event_venue'
  | 'transport_facility'
  | 'other';

export type PlaceTypeDefinition = {
  slug: PlaceTypeSlug;
  /** Lucide icon name shared across web + mobile */
  icon: string;
  /** i18n key under `placeTypes` namespace */
  labelKey: string;
  descriptionKey: string;
};

export const PLACE_TYPES: readonly PlaceTypeDefinition[] = [
  { slug: 'natural_feature', icon: 'Mountain', labelKey: 'naturalFeature', descriptionKey: 'naturalFeatureDesc' },
  { slug: 'natural_area', icon: 'Trees', labelKey: 'naturalArea', descriptionKey: 'naturalAreaDesc' },
  { slug: 'water_feature', icon: 'Waves', labelKey: 'waterFeature', descriptionKey: 'waterFeatureDesc' },
  { slug: 'outdoor_recreation', icon: 'Tent', labelKey: 'outdoorRecreation', descriptionKey: 'outdoorRecreationDesc' },
  { slug: 'trail_route', icon: 'Route', labelKey: 'trailRoute', descriptionKey: 'trailRouteDesc' },
  { slug: 'viewpoint', icon: 'Binoculars', labelKey: 'viewpoint', descriptionKey: 'viewpointDesc' },
  { slug: 'park_garden', icon: 'Flower2', labelKey: 'parkGarden', descriptionKey: 'parkGardenDesc' },
  { slug: 'protected_area', icon: 'Shield', labelKey: 'protectedArea', descriptionKey: 'protectedAreaDesc' },
  { slug: 'building', icon: 'Building2', labelKey: 'building', descriptionKey: 'buildingDesc' },
  { slug: 'historic_site', icon: 'Landmark', labelKey: 'historicSite', descriptionKey: 'historicSiteDesc' },
  { slug: 'monument_memorial', icon: 'Landmark', labelKey: 'monumentMemorial', descriptionKey: 'monumentMemorialDesc' },
  { slug: 'cultural_venue', icon: 'Landmark', labelKey: 'culturalVenue', descriptionKey: 'culturalVenueDesc' },
  { slug: 'arts_venue', icon: 'Palette', labelKey: 'artsVenue', descriptionKey: 'artsVenueDesc' },
  { slug: 'entertainment_venue', icon: 'Ticket', labelKey: 'entertainmentVenue', descriptionKey: 'entertainmentVenueDesc' },
  { slug: 'food_drink_venue', icon: 'Coffee', labelKey: 'foodDrinkVenue', descriptionKey: 'foodDrinkVenueDesc' },
  { slug: 'accommodation', icon: 'BedDouble', labelKey: 'accommodation', descriptionKey: 'accommodationDesc' },
  { slug: 'retail_store', icon: 'ShoppingBag', labelKey: 'retailStore', descriptionKey: 'retailStoreDesc' },
  { slug: 'market', icon: 'Store', labelKey: 'market', descriptionKey: 'marketDesc' },
  { slug: 'shopping_centre', icon: 'ShoppingBag', labelKey: 'shoppingCentre', descriptionKey: 'shoppingCentreDesc' },
  { slug: 'wellness_facility', icon: 'HeartPulse', labelKey: 'wellnessFacility', descriptionKey: 'wellnessFacilityDesc' },
  { slug: 'sports_facility', icon: 'Dumbbell', labelKey: 'sportsFacility', descriptionKey: 'sportsFacilityDesc' },
  { slug: 'public_facility', icon: 'Building', labelKey: 'publicFacility', descriptionKey: 'publicFacilityDesc' },
  { slug: 'service_facility', icon: 'Wrench', labelKey: 'serviceFacility', descriptionKey: 'serviceFacilityDesc' },
  { slug: 'educational_facility', icon: 'GraduationCap', labelKey: 'educationalFacility', descriptionKey: 'educationalFacilityDesc' },
  { slug: 'workspace', icon: 'Briefcase', labelKey: 'workspace', descriptionKey: 'workspaceDesc' },
  { slug: 'residential_property', icon: 'Home', labelKey: 'residentialProperty', descriptionKey: 'residentialPropertyDesc' },
  { slug: 'event_venue', icon: 'CalendarDays', labelKey: 'eventVenue', descriptionKey: 'eventVenueDesc' },
  { slug: 'transport_facility', icon: 'Bus', labelKey: 'transportFacility', descriptionKey: 'transportFacilityDesc' },
  { slug: 'other', icon: 'MapPin', labelKey: 'other', descriptionKey: 'otherDesc' },
] as const;

export const PLACE_TYPE_SLUGS = PLACE_TYPES.map((t) => t.slug);

export function getPlaceTypeBySlug(slug: string | null | undefined): PlaceTypeDefinition | undefined {
  if (!slug) return undefined;
  return PLACE_TYPES.find((t) => t.slug === slug);
}

export function isPlaceTypeSlug(value: unknown): value is PlaceTypeSlug {
  return typeof value === 'string' && (PLACE_TYPE_SLUGS as readonly string[]).includes(value);
}

/** Category → available Place Types (initial product mapping). */
export const CATEGORY_PLACE_TYPES: Record<PlaceCategorySlug, readonly PlaceTypeSlug[]> = {
  nature: [
    'natural_feature',
    'natural_area',
    'water_feature',
    'outdoor_recreation',
    'trail_route',
    'viewpoint',
    'park_garden',
    'protected_area',
  ],
  attractions: [
    'cultural_venue',
    'entertainment_venue',
    'historic_site',
    'monument_memorial',
    'building',
    'viewpoint',
  ],
  'food-drink': ['food_drink_venue'],
  accommodation: ['accommodation'],
  'arts-culture': ['arts_venue', 'cultural_venue', 'historic_site'],
  wellness: ['wellness_facility'],
  nightlife: ['food_drink_venue', 'entertainment_venue'],
  shops: ['retail_store', 'market', 'shopping_centre'],
  services: ['service_facility', 'public_facility', 'transport_facility'],
  'work-study': ['educational_facility', 'workspace', 'public_facility'],
  housing: ['residential_property'],
};

export function placeTypesForCategory(
  categorySlug: string | null | undefined,
): readonly PlaceTypeDefinition[] {
  if (!categorySlug || !(categorySlug in CATEGORY_PLACE_TYPES)) {
    return PLACE_TYPES.filter((t) => t.slug === 'other');
  }
  const allowed = new Set(
    CATEGORY_PLACE_TYPES[categorySlug as PlaceCategorySlug],
  );
  return PLACE_TYPES.filter((t) => allowed.has(t.slug));
}

export function isPlaceTypeCompatibleWithCategory(
  placeType: string | null | undefined,
  categorySlug: string | null | undefined,
): boolean {
  if (!placeType || !categorySlug) return false;
  if (!isPlaceTypeSlug(placeType)) return false;
  const allowed = CATEGORY_PLACE_TYPES[categorySlug as PlaceCategorySlug];
  if (!allowed) return placeType === 'other';
  return allowed.includes(placeType);
}
