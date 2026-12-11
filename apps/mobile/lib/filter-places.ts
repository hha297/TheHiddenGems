import type { PlaceCategorySlug } from '@hiddengems/categories';
import type { PlaceSummary } from '@hiddengems/types';

/** Client-side place filtering — mirrors web `filterPlaces` for Explore. */
export function filterPlaces(
  places: PlaceSummary[],
  options: {
    categories: PlaceCategorySlug[];
    query?: string;
    requireLocality?: boolean;
    countryCode?: string | null;
    region?: string | null;
    locality?: string | null;
  },
): PlaceSummary[] {
  const q = options.query?.trim().toLowerCase() ?? '';
  const countryCode = options.countryCode?.trim().toUpperCase() || null;
  const region = options.region?.trim().toLowerCase() || null;
  const locality = options.locality?.trim().toLowerCase() || null;

  return places.filter((place) => {
    if (options.categories.length > 0) {
      const slug = place.primaryCategorySlug;
      if (!slug || !options.categories.includes(slug as PlaceCategorySlug)) return false;
    }
    if (options.requireLocality && !place.locality) return false;
    if (countryCode) {
      if (!place.countryCode || place.countryCode.toUpperCase() !== countryCode) return false;
    }
    if (region) {
      if (!place.region || place.region.trim().toLowerCase() !== region) return false;
    }
    if (locality) {
      if (!place.locality || place.locality.trim().toLowerCase() !== locality) return false;
    }
    if (!q) return true;
    const haystack = [
      place.name,
      place.locality,
      place.region,
      place.countryCode,
      place.addressLine,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export type AdvancedMapFilters = {
  requireLocality: boolean;
  countryCode: string | null;
  region: string | null;
  locality: string | null;
};

export const EMPTY_ADVANCED_FILTERS: AdvancedMapFilters = {
  requireLocality: false,
  countryCode: null,
  region: null,
  locality: null,
};

export function advancedFiltersActive(filters: AdvancedMapFilters): boolean {
  return Boolean(
    filters.requireLocality ||
      filters.countryCode ||
      filters.region ||
      filters.locality,
  );
}
