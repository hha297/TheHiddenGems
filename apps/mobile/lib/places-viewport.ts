import type { GeoBounds, PlaceSummary, PlaceVerificationStatus } from '@hiddengems/types';
import { rewritePublicUrlForNative } from '@/lib/env';
import { getMobileSupabaseClient } from '@/lib/supabase';

type MarkerViewportRow = {
  id: string;
  slug: string;
  name: string;
  longitude: number | null;
  latitude: number | null;
  address_line?: string | null;
  locality: string | null;
  region: string | null;
  country_code: string | null;
  status: PlaceSummary['status'];
  primary_category_slug: string | null;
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

function expandBounds(bounds: GeoBounds, padRatio: number): GeoBounds {
  const lngSpan = bounds.northEast.longitude - bounds.southWest.longitude;
  const latSpan = bounds.northEast.latitude - bounds.southWest.latitude;
  const padLng = lngSpan * padRatio;
  const padLat = latSpan * padRatio;
  return {
    southWest: {
      longitude: bounds.southWest.longitude - padLng,
      latitude: bounds.southWest.latitude - padLat,
    },
    northEast: {
      longitude: bounds.northEast.longitude + padLng,
      latitude: bounds.northEast.latitude + padLat,
    },
  };
}

/**
 * PostGIS geography envelopes spanning ~180°+ throw
 * "Antipodal (180 degrees long) edge detected!" — skip those queries.
 */
export function isViewportQueryable(bounds: GeoBounds): boolean {
  const lngSpan = bounds.northEast.longitude - bounds.southWest.longitude;
  const latSpan = bounds.northEast.latitude - bounds.southWest.latitude;
  if (!Number.isFinite(lngSpan) || !Number.isFinite(latSpan)) return false;
  if (lngSpan <= 0 || latSpan <= 0) return false;
  // Keep clear of antipodal geography envelopes (and absurd world views).
  if (lngSpan >= 160 || latSpan >= 140) return false;
  return true;
}

function markerRowToSummary(row: MarkerViewportRow): PlaceSummary | null {
  if (
    row.longitude == null ||
    row.latitude == null ||
    !Number.isFinite(row.longitude) ||
    !Number.isFinite(row.latitude)
  ) {
    return null;
  }

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    coordinates: { longitude: row.longitude, latitude: row.latitude },
    addressLine: row.address_line ?? null,
    locality: row.locality,
    region: row.region ?? null,
    countryCode: row.country_code,
    status: row.status,
    primaryCategorySlug: row.primary_category_slug ?? null,
    coverMediaUrl: null,
    verificationStatus: toVerificationStatus(row.verification_status),
  };
}

const inflight = new Map<string, Promise<PlaceSummary[]>>();

/**
 * Fetch Places for the visible map viewport via `places_in_viewport_markers`
 * (coordinate redaction applied server-side).
 */
export async function fetchPlacesInViewport(
  bounds: GeoBounds,
  options?: { limit?: number; signal?: AbortSignal },
): Promise<PlaceSummary[]> {
  if (options?.signal?.aborted) return [];

  const limit = options?.limit ?? 120;
  if (!isViewportQueryable(bounds)) {
    return [];
  }

  const padded = expandBounds(bounds, 0.12);
  if (!isViewportQueryable(padded)) {
    return [];
  }

  const cacheKey = [
    padded.southWest.latitude,
    padded.southWest.longitude,
    padded.northEast.latitude,
    padded.northEast.longitude,
    limit,
  ].join('|');

  const existing = inflight.get(cacheKey);
  if (existing) return existing;

  const promise = (async () => {
    const supabase = getMobileSupabaseClient();
    const rpcPromise = supabase.rpc('places_in_viewport_markers', {
      min_lng: padded.southWest.longitude,
      min_lat: padded.southWest.latitude,
      max_lng: padded.northEast.longitude,
      max_lat: padded.northEast.latitude,
      result_limit: limit,
    });

    const timed = await Promise.race([
      rpcPromise,
      new Promise<never>((_, reject) => {
        const timer = setTimeout(() => reject(new Error('viewport timeout')), 6000);
        options?.signal?.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new Error('aborted'));
        });
      }),
    ]);

    if (options?.signal?.aborted) return [];
    const { data, error } = timed;
    if (error) {
      // Soft-fail antipodal / geometry errors — caller should not toast these.
      if (/antipodal|geography|envelope/i.test(error.message)) {
        return [];
      }
      throw new Error(error.message);
    }

    const places = ((data ?? []) as MarkerViewportRow[])
      .map(markerRowToSummary)
      .filter((place): place is PlaceSummary => place != null);

    // Marker RPC is slim (no media). Attach first uploaded place image so preview can show it.
    const ids = places.map((place) => place.id);
    if (ids.length === 0) return places;

    const { data: mediaRows, error: mediaError } = await supabase
      .from('media')
      .select('owner_id, url, kind, sort_order, created_at')
      .eq('owner_type', 'place')
      .in('owner_id', ids);

    if (mediaError) {
      console.warn('viewport place media hydrate failed', mediaError.message);
    }

    const sorted = [...(mediaRows ?? [])].sort((a, b) => {
      const sortA = typeof a.sort_order === 'number' ? a.sort_order : 0;
      const sortB = typeof b.sort_order === 'number' ? b.sort_order : 0;
      if (sortA !== sortB) return sortA - sortB;
      const createdA = typeof a.created_at === 'string' ? a.created_at : '';
      const createdB = typeof b.created_at === 'string' ? b.created_at : '';
      return createdA.localeCompare(createdB);
    });

    const coverByPlace = new Map<string, string>();
    for (const row of sorted) {
      const ownerId = row.owner_id as string;
      if (coverByPlace.has(ownerId)) continue;
      if (row.kind && row.kind !== 'image') continue;
      const url = rewritePublicUrlForNative(
        typeof row.url === 'string' ? row.url : null,
      );
      if (!url) continue;
      coverByPlace.set(ownerId, url);
    }

    return places.map((place) => ({
      ...place,
      coverMediaUrl: coverByPlace.get(place.id) ?? null,
    }));
  })().finally(() => {
    inflight.delete(cacheKey);
  });

  inflight.set(cacheKey, promise);
  return promise;
}

export { formatPlaceLocationLine as formatPlaceLocation } from '@/lib/format-place-location';
