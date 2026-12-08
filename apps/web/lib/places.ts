import type { Coordinates, GeoBounds, PlaceSummary } from '@hiddengems/types';
import type { PlaceCategorySlug } from '@hiddengems/categories';
import type { SearchHit } from '@/components/layout/SearchField';
import {
  isCoordinateVisibility,
  toPublicCoordinates,
} from '@/lib/coordinate-visibility';
import { formatPlaceLocationLine } from '@/lib/format-place-location';
import { createClient } from '@/lib/supabase/client';
import {
  expandBounds,
  getExactViewportPlaces,
  isViewportCacheFresh,
  lookupViewportPlaces,
  readLatestViewportPlaces,
  rememberViewportPlaces,
  removePlaceFromViewportCache,
  toViewportCacheScope,
  upsertPlaceInViewportCache,
  type ViewportCacheScope,
} from '@/lib/viewport-places-cache';

export { readLatestViewportPlaces, toViewportCacheScope };
export type { ViewportCacheScope };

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
  verification_status?: string | null;
  created_by?: string | null;
  coordinate_visibility?: string | null;
};

function toVerificationStatus(
  value: string | null | undefined,
): NonNullable<PlaceSummary['verificationStatus']> | null {
  if (value === 'verified' || value === 'needs_review' || value === 'unverified') {
    return value;
  }
  return null;
}

function hexToBytes(hex: string): Uint8Array | null {
  const clean = hex.replace(/^\\x/i, '').trim();
  if (!/^[0-9a-fA-F]+$/.test(clean) || clean.length % 2 !== 0) return null;
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/** Decode PostGIS EWKB Point (optional SRID) returned by PostgREST as hex. */
function parseEwkbPoint(hex: string): Coordinates | null {
  const bytes = hexToBytes(hex);
  if (!bytes || bytes.length < 21) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const little = bytes[0] === 1;
  const readU32 = (offset: number) =>
    little ? view.getUint32(offset, true) : view.getUint32(offset, false);
  const readF64 = (offset: number) =>
    little ? view.getFloat64(offset, true) : view.getFloat64(offset, false);

  let type = readU32(1);
  let offset = 5;
  const hasSrid = (type & 0x2000_0000) !== 0;
  type &= 0x1fff_ffff;
  if (type !== 1) return null; // Point only
  if (hasSrid) offset += 4;
  if (bytes.length < offset + 16) return null;

  const longitude = readF64(offset);
  const latitude = readF64(offset + 8);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
  return { longitude, latitude };
}

export function parseLocation(raw: unknown): Coordinates | null {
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
    // PostgREST often returns geography/geometry as EWKB hex.
    if (/^(?:\\x)?[0-9a-fA-F]{42,}$/.test(raw.trim())) {
      return parseEwkbPoint(raw);
    }
  }

  return null;
}

function toSummary(
  row: PlaceRow,
  categorySlug: string | null = null,
  opts?: { redactPublic?: boolean; canSeeExact?: boolean },
): PlaceSummary | null {
  const raw = parseLocation(row.location);
  if (!raw) return null;
  const visibility = isCoordinateVisibility(row.coordinate_visibility)
    ? row.coordinate_visibility
    : 'exact';
  const coordinates = opts?.redactPublic
    ? toPublicCoordinates(raw, visibility, { canSeeExact: Boolean(opts.canSeeExact) })
    : raw;
  if (!coordinates) return null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    coordinates,
    addressLine:
      opts?.redactPublic && visibility !== 'exact' && !opts.canSeeExact
        ? null
        : (row.address_line ?? null),
    locality: row.locality,
    region: row.region ?? null,
    countryCode: row.country_code,
    status: row.status,
    primaryCategorySlug: categorySlug,
    coverMediaUrl: null,
    verificationStatus: toVerificationStatus(row.verification_status),
  };
}

/** In-memory summaries warmed from Place Details before "View on map". */
const placeSummaryFocusCache = new Map<string, PlaceSummary>();

export function cachePlaceSummaryForMap(summary: PlaceSummary): void {
  if (!summary?.id) return;
  if (
    !Number.isFinite(summary.coordinates.latitude) ||
    !Number.isFinite(summary.coordinates.longitude)
  ) {
    return;
  }
  placeSummaryFocusCache.set(summary.id, summary);
  upsertPlaceInViewportCache(summary);
}

export function getCachedPlaceSummaryForMap(placeId: string): PlaceSummary | null {
  const id = placeId.trim();
  if (!id) return null;
  return placeSummaryFocusCache.get(id) ?? null;
}

/** Load a single place for map deep-links (View on map). */
export async function fetchPlaceSummaryById(placeId: string): Promise<PlaceSummary | null> {
  const id = placeId.trim();
  if (!id) return null;

  const cached = placeSummaryFocusCache.get(id);
  if (cached) return cached;

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return null;
  }

  let supabase;
  try {
    supabase = createClient();
  } catch {
    return null;
  }

  const { data, error } = await supabase
    .from('places')
    .select(
      'id, slug, name, location, locality, region, country_code, status, verification_status, created_by, coordinate_visibility',
    )
    .eq('id', id)
    .maybeSingle();

  if (error || !data) {
    if (error) console.warn('fetchPlaceSummaryById failed', error.message);
    return null;
  }

  const summary = toSummary(data as PlaceRow, null, { redactPublic: true });
  if (!summary) return null;

  const { data: links } = await supabase
    .from('place_categories')
    .select('place_id, categories(slug)')
    .eq('place_id', summary.id)
    .limit(1);

  const link = links?.[0] as
    | { categories: { slug: string } | { slug: string }[] | null }
    | undefined;
  const categories = link?.categories;
  const slug = Array.isArray(categories) ? categories[0]?.slug : categories?.slug;

  const resolved: PlaceSummary = {
    ...summary,
    primaryCategorySlug: slug ?? null,
  };
  placeSummaryFocusCache.set(resolved.id, resolved);
  return resolved;
}

type MarkerViewportRow = {
  id: string;
  slug: string;
  name: string;
  longitude: number;
  latitude: number;
  address_line?: string | null;
  locality: string | null;
  region: string | null;
  country_code: string | null;
  status: PlaceSummary['status'];
  primary_category_slug: string | null;
  updated_at?: string;
  verification_status?: string | null;
};

export type FetchPlacesInViewportOptions = {
  limit?: number;
  zoom?: number | null;
  scope?: ViewportCacheScope;
  /** When true, skip network if an exact fresh cache cell exists. */
  allowCacheOnly?: boolean;
  /** Force network even when cache is fresh. */
  forceNetwork?: boolean;
  signal?: AbortSignal;
};

const viewportInflight = new Map<string, Promise<PlaceSummary[]>>();

function markerRowToSummary(row: MarkerViewportRow): PlaceSummary | null {
  if (!Number.isFinite(row.longitude) || !Number.isFinite(row.latitude)) return null;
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

async function fetchPlacesInViewportNetwork(
  bounds: GeoBounds,
  limit: number,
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

  const padded = expandBounds(bounds, 0.12);
  const args = {
    min_lng: padded.southWest.longitude,
    min_lat: padded.southWest.latitude,
    max_lng: padded.northEast.longitude,
    max_lat: padded.northEast.latitude,
    result_limit: limit,
  };

  // Prefer slim one-round-trip RPC; fall back to legacy full-row + categories.
  const slim = await supabase.rpc('places_in_viewport_markers', args);
  if (!slim.error && Array.isArray(slim.data)) {
    return (slim.data as MarkerViewportRow[])
      .map(markerRowToSummary)
      .filter(Boolean) as PlaceSummary[];
  }
  if (slim.error) {
    console.warn('places_in_viewport_markers failed; falling back', slim.error.message);
  }

  const { data, error } = await supabase.rpc('places_in_viewport', args);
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

export async function fetchPlacesInViewport(
  bounds: GeoBounds,
  limitOrOptions: number | FetchPlacesInViewportOptions = 100,
): Promise<PlaceSummary[]> {
  const options: FetchPlacesInViewportOptions =
    typeof limitOrOptions === 'number' ? { limit: limitOrOptions } : limitOrOptions;
  const limit = options.limit ?? 100;
  const scope = options.scope ?? 'anon';
  const zoom = options.zoom ?? null;

  if (options.signal?.aborted) return [];

  const exact = getExactViewportPlaces(bounds, { zoom, scope });
  if (exact && isViewportCacheFresh(exact) && !options.forceNetwork) {
    return exact.places;
  }

  if (options.allowCacheOnly && exact) {
    return exact.places;
  }

  const cacheKey = `${scope}|${zoom ?? 'na'}|${bounds.southWest.latitude}|${bounds.southWest.longitude}|${bounds.northEast.latitude}|${bounds.northEast.longitude}|${limit}`;
  const inflight = viewportInflight.get(cacheKey);
  if (inflight) return inflight;

  const promise = fetchPlacesInViewportNetwork(bounds, limit)
    .then((places) => {
      if (!options.signal?.aborted) {
        rememberViewportPlaces(bounds, places, { zoom, scope });
      }
      return places;
    })
    .finally(() => {
      viewportInflight.delete(cacheKey);
    });

  viewportInflight.set(cacheKey, promise);
  return promise;
}

/** Sync cache hit for instant marker paint (exact or overlapping cells). */
export function peekPlacesInViewport(
  bounds: GeoBounds,
  options?: { zoom?: number | null; scope?: ViewportCacheScope },
): PlaceSummary[] {
  return lookupViewportPlaces(bounds, options).places;
}

export function filterPlaces(
  places: PlaceSummary[],
  options: {
    categories: PlaceCategorySlug[];
    query: string;
    requireLocality?: boolean;
    countryCode?: string | null;
    /** @deprecated Prefer countryCode */
    countryCodes?: string[];
    region?: string | null;
    locality?: string | null;
    /** When set, only places in this set are shown (Collections map filter). */
    collectionPlaceIds?: ReadonlySet<string> | null;
  },
): PlaceSummary[] {
  const q = options.query.trim().toLowerCase();
  const countryCode =
    options.countryCode?.trim().toUpperCase() ||
    options.countryCodes?.[0]?.trim().toUpperCase() ||
    null;
  const region = options.region?.trim().toLowerCase() || null;
  const locality = options.locality?.trim().toLowerCase() || null;
  const collectionIds = options.collectionPlaceIds;

  return places.filter((place) => {
    if (collectionIds && !collectionIds.has(place.id)) return false;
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
    return (
      place.name.toLowerCase().includes(q) ||
      (place.locality?.toLowerCase().includes(q) ?? false) ||
      (place.region?.toLowerCase().includes(q) ?? false) ||
      (place.countryCode?.toLowerCase().includes(q) ?? false)
    );
  });
}

export type QuickAddSessionDraft = {
  name: string;
  categorySlug: string;
  placeType?: string;
  description: string;
  story?: string;
  tip?: string;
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

function slugifyPlaceName(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

export type CreatePlaceFromDraftResult =
  | { ok: true; id: string; slug: string; status: 'draft' | 'published'; coverMediaUrl: string | null }
  | {
      ok: false;
      code: 'unauthenticated' | 'invalid' | 'insert' | 'upload' | 'permission' | 'profile';
      message?: string;
    };

function classifyPlaceWriteError(message?: string | null): 'permission' | 'profile' | 'insert' {
  const text = (message ?? '').toLowerCase();
  if (text.includes('permission denied') || text.includes('row-level security')) {
    return 'permission';
  }
  if (
    text.includes('profiles') ||
    text.includes('foreign key') ||
    text.includes('created_by') ||
    text.includes('author_id')
  ) {
    return 'profile';
  }
  return 'insert';
}

/**
 * Persist a quick-add draft as a place (+ inaugural post/media) without leaving the map.
 * Cloudinary uploads happen first (external); DB writes go through `create_place_bundle` atomically.
 * If the RPC fails after uploads, public IDs may be orphaned until a cleanup job runs.
 */
export async function createPlaceFromDraft(
  draft: QuickAddSessionDraft,
  status: 'draft' | 'published',
  options?: { photoFiles?: File[] },
): Promise<CreatePlaceFromDraftResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, code: 'unauthenticated' };
  }

  if (!draft.name.trim() || !draft.categorySlug || !draft.placeType) {
    return { ok: false, code: 'invalid' };
  }

  // Place.created_by references profiles — ensure a profile row exists for this auth user.
  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', user.id)
    .maybeSingle();
  if (!profile) {
    const usernameBase = (user.email?.split('@')[0] || 'explorer')
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, '_')
      .slice(0, 24);
    const { error: profileError } = await supabase.from('profiles').insert({
      id: user.id,
      username: `${usernameBase}_${Date.now().toString(36).slice(-4)}`.slice(0, 32),
      display_name:
        (user.user_metadata?.full_name as string | undefined) ||
        (user.user_metadata?.name as string | undefined) ||
        usernameBase,
    });
    if (profileError) {
      return {
        ok: false,
        code: classifyPlaceWriteError(profileError.message) === 'permission' ? 'permission' : 'profile',
        message: profileError.message,
      };
    }
  }

  const photoFiles = options?.photoFiles ?? [];
  let uploaded: Array<{
    publicId: string;
    secureUrl: string;
    width: number | null;
    height: number | null;
    bytes: number | null;
    format: string | null;
  }> = [];
  if (photoFiles.length > 0) {
    try {
      const { uploadImageFilesTracked } = await import('@/lib/cloudinary-upload');
      uploaded = await uploadImageFilesTracked(photoFiles, `hiddengems/${user.id}/places`);
    } catch (err) {
      return {
        ok: false,
        code: 'upload',
        message: err instanceof Error ? err.message : 'upload_failed',
      };
    }
  }

  const baseSlug = slugifyPlaceName(draft.name) || 'place';
  const slug = `${baseSlug}-${Date.now().toString(36)}`;
  const { longitude, latitude } = draft.coordinates;
  const countryCode =
    draft.countryCode && /^[A-Za-z]{2}$/.test(draft.countryCode.trim())
      ? draft.countryCode.trim().toUpperCase()
      : null;

  const { data: category } = await supabase
    .from('categories')
    .select('id')
    .eq('slug', draft.categorySlug)
    .maybeSingle();

  const story = draft.story?.trim() || '';
  const tip = draft.tip?.trim() || '';
  const postBody = [story, tip ? `Tip: ${tip}` : ''].filter(Boolean).join('\n\n') || null;

  const mediaPayload = uploaded.map((image) => ({
    publicId: image.publicId,
    url: image.secureUrl,
    width: image.width,
    height: image.height,
    mimeType: image.format ? `image/${image.format}` : null,
    bytes: image.bytes,
  }));

  const { data: bundle, error: bundleError } = await supabase.rpc('create_place_bundle', {
    p_name: draft.name.trim(),
    p_slug: slug,
    p_description: draft.description.trim() || null,
    p_lng: longitude,
    p_lat: latitude,
    p_address_line: draft.addressLine ?? null,
    p_locality: draft.locality ?? null,
    p_region: draft.region ?? null,
    p_country_code: countryCode,
    p_status: status,
    p_category_id: category?.id ?? null,
    p_post_title: draft.name.trim(),
    p_post_body: postBody,
    p_media: mediaPayload,
    p_place_type: draft.placeType ?? null,
  });

  if (bundleError || !bundle) {
    const publicIds = uploaded.map((image) => image.publicId);
    if (publicIds.length > 0) {
      const { destroyCloudinaryAssets } = await import('@/lib/cloudinary-upload');
      await destroyCloudinaryAssets(publicIds, { requireUnreferenced: true });
    }
    const orphanHint =
      publicIds.length > 0 ? ` orphan_media_cleanup_attempted=${publicIds.join(',')}` : '';
    const code = classifyPlaceWriteError(bundleError?.message);
    return {
      ok: false,
      code,
      message: `${bundleError?.message ?? 'create_place_bundle_failed'}${orphanHint}`,
    };
  }

  const result = bundle as { id?: string; slug?: string; status?: string };
  if (!result.id || !result.slug) {
    const publicIds = uploaded.map((image) => image.publicId);
    if (publicIds.length > 0) {
      const { destroyCloudinaryAssets } = await import('@/lib/cloudinary-upload');
      await destroyCloudinaryAssets(publicIds, { requireUnreferenced: true });
    }
    return { ok: false, code: 'insert', message: 'create_place_bundle_invalid_response' };
  }

  if (uploaded.length > 0) {
    const { commitPendingUploads } = await import('@/lib/cloudinary-upload');
    await commitPendingUploads(uploaded.map((image) => image.publicId));
  }

  clearQuickAddDraft();
  return {
    ok: true,
    id: result.id,
    slug: result.slug,
    status,
    coverMediaUrl: uploaded[0]?.secureUrl ?? null,
  };
}

export { findNearbyDuplicates, findNearestPlace } from './places-duplicates';
import { findNearbyDuplicates } from './places-duplicates';

type SearchPlaceRpcRow = {
  id: string;
  slug: string;
  name: string;
  address_line?: string | null;
  locality: string | null;
  region: string | null;
  country_code: string | null;
  longitude: number;
  latitude: number;
};

/** Community place search across the database (not Mapbox). */
export async function searchCommunityPlaces(
  query: string,
  options?: {
    limit?: number;
    categorySlug?: string | null;
    signal?: AbortSignal;
    locale?: string;
  },
): Promise<SearchHit[]> {
  const term = query.trim();
  if (term.length < 2) return [];

  // AbortSignal is honored by the caller via cancellation; PostgREST client has no signal here.
  void options?.signal;
  const locale = options?.locale ?? 'en';

  try {
    const supabase = createClient();
    const { data, error } = await supabase.rpc('search_places', {
      search_query: term,
      result_limit: options?.limit ?? 8,
      category_slug: options?.categorySlug ?? null,
    });
    if (error) {
      console.warn('search_places failed', error.message);
      return [];
    }

    return ((data ?? []) as SearchPlaceRpcRow[])
      .filter((row) => Number.isFinite(row.longitude) && Number.isFinite(row.latitude))
      .map((row) => {
        const subtitle =
          formatPlaceLocationLine(
            {
              addressLine: row.address_line ?? null,
              locality: row.locality,
              region: row.region,
              countryCode: row.country_code,
            },
            locale,
          ) || null;
        return {
          id: `place:${row.id}`,
          name: row.name,
          subtitle,
          coordinates: { longitude: row.longitude, latitude: row.latitude },
          slug: row.slug,
          source: 'community' as const,
        };
      });
  } catch (err) {
    console.warn('search_places unavailable', err);
    return [];
  }
}

type NearbyPlaceRpcRow = {
  id: string;
  slug: string;
  name: string;
  distance_meters: number;
  longitude: number;
  latitude: number;
  locality: string | null;
  country_code: string | null;
  status: PlaceSummary['status'];
};

/**
 * Server-side spatial duplicate suggestions via PostGIS `find_nearby_places`.
 * Falls back to viewport-loaded places when the RPC is unavailable.
 */
export async function findNearbyDuplicatesRemote(
  name: string,
  coordinates: Coordinates,
  options?: {
    radiusMeters?: number;
    fallbackPlaces?: PlaceSummary[];
    limit?: number;
  },
): Promise<PlaceSummary[]> {
  const radiusMeters = options?.radiusMeters ?? 80;
  const limit = options?.limit ?? 10;
  const fallbackPlaces = options?.fallbackPlaces ?? [];

  try {
    const supabase = createClient();
    const { data, error } = await supabase.rpc('find_nearby_places', {
      center_lng: coordinates.longitude,
      center_lat: coordinates.latitude,
      radius_meters: radiusMeters,
      name_query: name.trim() || null,
      result_limit: limit,
    });

    if (error) {
      console.warn('find_nearby_places failed', error.message);
      return findNearbyDuplicates(fallbackPlaces, name, coordinates, radiusMeters);
    }

    const rows = (data ?? []) as NearbyPlaceRpcRow[];
    return rows
      .filter(
        (row) =>
          Number.isFinite(row.longitude) &&
          Number.isFinite(row.latitude) &&
          typeof row.id === 'string' &&
          typeof row.slug === 'string',
      )
      .map((row) => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        coordinates: { longitude: row.longitude, latitude: row.latitude },
        locality: row.locality,
        region: null,
        countryCode: row.country_code,
        status: row.status,
        primaryCategorySlug: null,
        coverMediaUrl: null,
      }));
  } catch (err) {
    console.warn('find_nearby_places unavailable', err);
    return findNearbyDuplicates(fallbackPlaces, name, coordinates, radiusMeters);
  }
}

export type PlacePerson = {
  id: string;
  username: string | null;
  displayName: string;
  avatarUrl: string | null;
};

export type PlacePreviewDetails = {
  coverMediaUrl: string | null;
  addressLine: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: PlacePerson | null;
  updatedBy: PlacePerson | null;
  likeCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
  isOwner: boolean;
};

export type PlacePostPreview = {
  id: string;
  title: string | null;
  body: string | null;
  createdAt: string;
  authorId: string | null;
  authorName: string | null;
  authorAvatarUrl: string | null;
};

type ProfileRow = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
};

function toPlacePerson(profile: ProfileRow | undefined | null): PlacePerson | null {
  if (!profile?.id) return null;
  const username = profile.username?.trim() || null;
  const displayName = profile.display_name?.trim() || username;
  if (!displayName) return null;
  return {
    id: profile.id,
    username,
    displayName,
    avatarUrl: profile.avatar_url?.trim() || null,
  };
}

async function fetchProfilesByIds(
  supabase: ReturnType<typeof createClient>,
  ids: string[],
): Promise<Map<string, PlacePerson>> {
  const unique = [...new Set(ids.filter(Boolean))];
  const map = new Map<string, PlacePerson>();
  if (unique.length === 0) return map;

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, display_name, username, avatar_url')
    .in('id', unique);

  for (const row of (profiles ?? []) as ProfileRow[]) {
    const person = toPlacePerson(row);
    if (person) map.set(person.id, person);
  }
  return map;
}

/**
 * Cover image + creation/update attribution for the map Place card.
 * Does not invent people or timestamps when historical data is missing.
 */
async function fetchPlaceLikeState(
  supabase: ReturnType<typeof createClient>,
  placeId: string,
): Promise<{
  likeCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
  viewerId: string | null;
}> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const viewerId = user?.id ?? null;

  const [countResult, myLikeResult, mySaveResult] = await Promise.all([
    supabase
      .from('likes')
      .select('*', { count: 'exact', head: true })
      .eq('target_type', 'place')
      .eq('target_id', placeId),
    viewerId
      ? supabase
          .from('likes')
          .select('user_id')
          .eq('target_type', 'place')
          .eq('target_id', placeId)
          .eq('user_id', viewerId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    viewerId
      ? supabase
          .from('saved_places')
          .select('place_id')
          .eq('place_id', placeId)
          .eq('user_id', viewerId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return {
    likeCount: countResult.count ?? 0,
    likedByMe: Boolean(myLikeResult.data),
    savedByMe: Boolean(mySaveResult.data),
    viewerId,
  };
}

export async function fetchPlacePreviewDetails(
  placeId: string,
): Promise<PlacePreviewDetails> {
  const empty: PlacePreviewDetails = {
    coverMediaUrl: null,
    addressLine: null,
    createdAt: null,
    updatedAt: null,
    createdBy: null,
    updatedBy: null,
    likeCount: 0,
    likedByMe: false,
    savedByMe: false,
    isOwner: false,
  };

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return empty;
  }

  let supabase;
  try {
    supabase = createClient();
  } catch {
    return empty;
  }

  const { data: place, error } = await supabase
    .from('places')
    .select('address_line, created_by, updated_by, created_at, updated_at')
    .eq('id', placeId)
    .maybeSingle();

  if (error || !place) {
    if (error) console.warn('fetchPlacePreviewDetails failed', error.message);
    // Column may be missing before migration — retry without updated_by.
    if (error?.message?.includes('updated_by')) {
      const { data: fallback } = await supabase
        .from('places')
        .select('address_line, created_by, created_at, updated_at')
        .eq('id', placeId)
        .maybeSingle();
      if (!fallback) return empty;
      const createdById = fallback.created_by as string;
      const [people, media, likeState] = await Promise.all([
        fetchProfilesByIds(supabase, [createdById]),
        supabase
          .from('media')
          .select('url')
          .eq('owner_type', 'place')
          .eq('owner_id', placeId)
          .eq('kind', 'image')
          .order('sort_order', { ascending: true })
          .limit(1)
          .maybeSingle(),
        fetchPlaceLikeState(supabase, placeId),
      ]);
      return {
        coverMediaUrl: (media.data?.url as string | null) ?? null,
        addressLine: (fallback.address_line as string | null) ?? null,
        createdAt: (fallback.created_at as string | null) ?? null,
        updatedAt: (fallback.updated_at as string | null) ?? null,
        createdBy: people.get(createdById) ?? null,
        updatedBy: null,
        likeCount: likeState.likeCount,
        likedByMe: likeState.likedByMe,
        savedByMe: likeState.savedByMe,
        isOwner: Boolean(likeState.viewerId && createdById === likeState.viewerId),
      };
    }
    return empty;
  }

  const createdById = place.created_by as string | null;
  const updatedById = (place.updated_by as string | null) ?? null;
  const [people, mediaResult, likeState] = await Promise.all([
    fetchProfilesByIds(
      supabase,
      [createdById, updatedById].filter((id): id is string => Boolean(id)),
    ),
    supabase
      .from('media')
      .select('url')
      .eq('owner_type', 'place')
      .eq('owner_id', placeId)
      .eq('kind', 'image')
      .order('sort_order', { ascending: true })
      .limit(1)
      .maybeSingle(),
    fetchPlaceLikeState(supabase, placeId),
  ]);

  return {
    coverMediaUrl: (mediaResult.data?.url as string | null) ?? null,
    addressLine: (place.address_line as string | null) ?? null,
    createdAt: (place.created_at as string | null) ?? null,
    updatedAt: (place.updated_at as string | null) ?? null,
    createdBy: createdById ? people.get(createdById) ?? null : null,
    updatedBy: updatedById ? people.get(updatedById) ?? null : null,
    likeCount: likeState.likeCount,
    likedByMe: likeState.likedByMe,
    savedByMe: likeState.savedByMe,
    isOwner: Boolean(likeState.viewerId && createdById === likeState.viewerId),
  };
}

export type PlacePreviewBundle = {
  posts: PlacePostPreview[];
  details: PlacePreviewDetails;
};

const placePreviewCache = new Map<string, PlacePreviewBundle>();
const placePreviewInflight = new Map<string, Promise<PlacePreviewBundle>>();

export function getCachedPlacePreview(placeId: string): PlacePreviewBundle | null {
  return placePreviewCache.get(placeId) ?? null;
}

export function patchCachedPlacePreview(
  placeId: string,
  detailsPatch: Partial<PlacePreviewDetails>,
): void {
  const existing = placePreviewCache.get(placeId);
  if (!existing) return;
  placePreviewCache.set(placeId, {
    ...existing,
    details: { ...existing.details, ...detailsPatch },
  });
}

export function invalidatePlacePreview(placeId: string): void {
  placePreviewCache.delete(placeId);
  placePreviewInflight.delete(placeId);
}

/** Hard-delete own place (RLS: places_delete_own). Cascades posts/categories. */
export async function deleteOwnedPlace(placeId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from('places').delete().eq('id', placeId);
  if (error) throw error;
  invalidatePlacePreview(placeId);
  removePlaceFromViewportCache(placeId);
}

/** Shared loader with in-memory cache — used by map preview + viewport prefetch. */
export async function loadPlacePreview(placeId: string): Promise<PlacePreviewBundle> {
  const cached = placePreviewCache.get(placeId);
  // Require like fields so older cache entries refresh after the likes wiring landed.
  if (cached && typeof cached.details.likeCount === 'number') return cached;

  const inflight = placePreviewInflight.get(placeId);
  if (inflight) return inflight;

  const promise = Promise.all([fetchPlacePosts(placeId), fetchPlacePreviewDetails(placeId)])
    .then(([posts, details]) => {
      const bundle: PlacePreviewBundle = { posts, details };
      placePreviewCache.set(placeId, bundle);
      placePreviewInflight.delete(placeId);
      return bundle;
    })
    .catch((error) => {
      placePreviewInflight.delete(placeId);
      throw error;
    });

  placePreviewInflight.set(placeId, promise);
  return promise;
}

/** Warm preview cache for nearby markers so hover/click can paint without a loading flash. */
export function prefetchPlacePreviews(placeIds: string[], concurrency = 3): void {
  const queue = placeIds.filter(
    (id) => id && !placePreviewCache.has(id) && !placePreviewInflight.has(id),
  );
  if (queue.length === 0) return;

  let index = 0;
  const workers = Math.min(concurrency, queue.length);

  const runNext = (): void => {
    const placeId = queue[index++];
    if (!placeId) return;
    void loadPlacePreview(placeId).finally(() => {
      runNext();
    });
  };

  for (let i = 0; i < workers; i += 1) runNext();
}

/** Recent published posts for a place — used as community notes on the map preview. */
export async function fetchPlacePosts(placeId: string, limit = 5): Promise<PlacePostPreview[]> {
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

  const { data, error } = await supabase
    .from('posts')
    .select('id, title, body, created_at, author_id')
    .eq('place_id', placeId)
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error || !data) {
    if (error) console.warn('fetchPlacePosts failed', error.message);
    return [];
  }

  const authorIds = data
    .map((row) => row.author_id as string | null)
    .filter((id): id is string => Boolean(id));
  const people = await fetchProfilesByIds(supabase, authorIds);

  return data.map((row) => {
    const authorId = (row.author_id as string | null) ?? null;
    const person = authorId ? people.get(authorId) ?? null : null;
    return {
      id: row.id as string,
      title: (row.title as string | null) ?? null,
      body: (row.body as string | null) ?? null,
      createdAt: row.created_at as string,
      authorId,
      authorName: person?.displayName ?? null,
      authorAvatarUrl: person?.avatarUrl ?? null,
    };
  });
}
