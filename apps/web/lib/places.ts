import type { Coordinates, GeoBounds, PlaceSummary } from '@hiddengems/types';
import type { PlaceCategorySlug } from '@hiddengems/categories';
import { createClient } from '@/lib/supabase/client';

type PlaceRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  location: unknown;
  locality: string | null;
  country_code: string | null;
  status: PlaceSummary['status'];
  address_line?: string | null;
  region?: string | null;
};

function parseLocation(raw: unknown): Coordinates | null {
  if (!raw) return null;

  if (typeof raw === 'object' && raw !== null) {
    const geo = raw as { type?: string; coordinates?: [number, number] };
    if (geo.type === 'Point' && Array.isArray(geo.coordinates) && geo.coordinates.length >= 2) {
      return { longitude: geo.coordinates[0], latitude: geo.coordinates[1] };
    }
  }

  if (typeof raw === 'string') {
    const match = raw.match(/POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/i);
    if (match) {
      return { longitude: Number(match[1]), latitude: Number(match[2]) };
    }
  }

  return null;
}

function toSummary(row: PlaceRow, categorySlug: string | null = null): PlaceSummary | null {
  const coordinates = parseLocation(row.location);
  if (!coordinates) return null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    coordinates,
    locality: row.locality,
    countryCode: row.country_code,
    status: row.status,
    primaryCategorySlug: categorySlug,
    coverMediaUrl: null,
  };
}

export async function fetchPlacesInViewport(
  bounds: GeoBounds,
  limit = 100,
): Promise<PlaceSummary[]> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return [];
  }

  let supabase;
  try {
    supabase = createClient();
  } catch {
    return [];
  }

  const { data, error } = await supabase.rpc('places_in_viewport', {
    min_lng: bounds.southWest.longitude,
    min_lat: bounds.southWest.latitude,
    max_lng: bounds.northEast.longitude,
    max_lat: bounds.northEast.latitude,
    result_limit: limit,
  });

  if (error) {
    console.warn('places_in_viewport failed', error.message);
    return [];
  }

  const rows = (data ?? []) as PlaceRow[];
  const summaries = rows.map((row) => toSummary(row)).filter(Boolean) as PlaceSummary[];

  if (summaries.length === 0) return [];

  const ids = summaries.map((place) => place.id);
  const { data: links } = await supabase
    .from('place_categories')
    .select('place_id, categories(slug)')
    .in('place_id', ids);

  const categoryByPlace = new Map<string, string>();
  for (const link of links ?? []) {
    const placeId = (link as { place_id: string }).place_id;
    const categories = (link as { categories: { slug: string } | { slug: string }[] | null })
      .categories;
    const slug = Array.isArray(categories) ? categories[0]?.slug : categories?.slug;
    if (slug && !categoryByPlace.has(placeId)) categoryByPlace.set(placeId, slug);
  }

  return summaries.map((place) => ({
    ...place,
    primaryCategorySlug: categoryByPlace.get(place.id) ?? null,
  }));
}

export function filterPlaces(
  places: PlaceSummary[],
  options: {
    categories: PlaceCategorySlug[];
    query: string;
    requireLocality?: boolean;
    countryCodes?: string[];
  },
): PlaceSummary[] {
  const q = options.query.trim().toLowerCase();
  const countryCodes = options.countryCodes ?? [];
  return places.filter((place) => {
    if (options.categories.length > 0) {
      const slug = place.primaryCategorySlug;
      if (!slug || !options.categories.includes(slug as PlaceCategorySlug)) return false;
    }
    if (options.requireLocality && !place.locality) return false;
    if (countryCodes.length > 0) {
      if (!place.countryCode || !countryCodes.includes(place.countryCode.toUpperCase())) {
        return false;
      }
    }
    if (!q) return true;
    return (
      place.name.toLowerCase().includes(q) ||
      (place.locality?.toLowerCase().includes(q) ?? false) ||
      (place.countryCode?.toLowerCase().includes(q) ?? false)
    );
  });
}

export type QuickAddSessionDraft = {
  name: string;
  categorySlug: string;
  description: string;
  coordinates: Coordinates;
  addressLine?: string | null;
  locality?: string | null;
  region?: string | null;
  countryCode?: string | null;
  featureName?: string | null;
};

const QUICK_ADD_KEY = 'hiddengems.quickAddDraft';

export function persistQuickAddDraft(draft: QuickAddSessionDraft) {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(QUICK_ADD_KEY, JSON.stringify(draft));
}

export function readQuickAddDraft(): QuickAddSessionDraft | null {
  if (typeof window === 'undefined') return null;
  const raw = window.sessionStorage.getItem(QUICK_ADD_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as QuickAddSessionDraft;
  } catch {
    return null;
  }
}

export function clearQuickAddDraft() {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(QUICK_ADD_KEY);
}

/** Rough proximity duplicate check using already-loaded viewport places. */
export function findNearbyDuplicates(
  places: PlaceSummary[],
  name: string,
  coordinates: Coordinates,
  radiusMeters = 80,
): PlaceSummary[] {
  const normalized = name.trim().toLowerCase();
  return places.filter((place) => {
    const dlat = (place.coordinates.latitude - coordinates.latitude) * 111_320;
    const dlng =
      (place.coordinates.longitude - coordinates.longitude) *
      111_320 *
      Math.cos((coordinates.latitude * Math.PI) / 180);
    const distance = Math.sqrt(dlat * dlat + dlng * dlng);
    if (distance > radiusMeters) return false;
    if (!normalized) return true;
    return place.name.toLowerCase().includes(normalized) || normalized.includes(place.name.toLowerCase());
  });
}
