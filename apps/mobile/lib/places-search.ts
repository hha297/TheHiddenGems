import type { PlaceSummary, PlaceVerificationStatus } from '@hiddengems/types';
import { getMobileSupabaseClient } from '@/lib/supabase';

type SearchRow = {
  id: string;
  slug: string;
  name: string;
  longitude?: number | null;
  latitude?: number | null;
  address_line?: string | null;
  locality: string | null;
  region?: string | null;
  country_code: string | null;
  status: PlaceSummary['status'];
  primary_category_slug?: string | null;
  verification_status?: string | null;
};

function toVerificationStatus(
  value: string | null | undefined,
): PlaceVerificationStatus | null {
  if (value === 'verified' || value === 'needs_review' || value === 'unverified') {
    return value;
  }
  return null;
}

/**
 * Community place search via `search_places`.
 * Coordinates on search rows may be unredacted — do not plot as public map pins
 * without the same policy as web; use for list selection / fly-to owned or known places carefully.
 * For map selection we fly to coordinates only when finite; preview uses the returned summary.
 */
export async function searchCommunityPlaces(
  query: string,
  options?: { limit?: number; categorySlug?: string | null; signal?: AbortSignal },
): Promise<PlaceSummary[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  if (options?.signal?.aborted) return [];

  const supabase = getMobileSupabaseClient();
  // Supabase JS doesn't take AbortSignal on rpc — bail early if already cancelled.
  const rpcPromise = supabase.rpc('search_places', {
    search_query: q,
    result_limit: options?.limit ?? 20,
    category_slug: options?.categorySlug ?? null,
  });

  const { data, error } = await rpcPromise;

  if (options?.signal?.aborted) return [];
  if (error) throw new Error(error.message);

  const places: PlaceSummary[] = [];
  for (const row of (data ?? []) as SearchRow[]) {
    const lng = row.longitude;
    const lat = row.latitude;
    if (lng == null || lat == null || !Number.isFinite(lng) || !Number.isFinite(lat)) {
      continue;
    }
    places.push({
      id: row.id,
      slug: row.slug,
      name: row.name,
      coordinates: { longitude: lng, latitude: lat },
      addressLine: row.address_line ?? null,
      locality: row.locality,
      region: row.region ?? null,
      countryCode: row.country_code,
      status: row.status,
      primaryCategorySlug: row.primary_category_slug ?? null,
      coverMediaUrl: null,
      verificationStatus: toVerificationStatus(row.verification_status),
    });
  }
  return places;
}
