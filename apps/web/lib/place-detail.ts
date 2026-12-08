import type { Coordinates } from '@hiddengems/types';
import { isPlaceStillSaved } from '@/lib/collection-save';
import {
  isCollectionColorKey,
  isCollectionIconKey,
  type CollectionColorKey,
  type CollectionIconKey,
} from '@/lib/collection-style';
import {
  coordinatesAreApproximateOnly,
  isCoordinateVisibility,
  toPublicCoordinates,
  type CoordinateVisibility,
} from '@/lib/coordinate-visibility';
import { createClient as createBrowserClient } from '@/lib/supabase/client';
import { parseLocation } from '@/lib/places';
import type { PlacePerson } from '@/lib/places';

export type PlaceMediaItem = {
  id: string;
  url: string;
  width: number | null;
  height: number | null;
  altText: string | null;
  createdBy: string | null;
};

export type PlaceContribution = {
  id: string;
  title: string | null;
  body: string | null;
  createdAt: string;
  author: PlacePerson | null;
  media: PlaceMediaItem[];
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
};

export type PlaceComment = {
  id: string;
  postId: string;
  body: string;
  createdAt: string;
  parentId: string | null;
  author: PlacePerson | null;
};

export type RelatedPlaceCard = {
  id: string;
  slug: string;
  name: string;
  addressLine: string | null;
  locality: string | null;
  region: string | null;
  countryCode: string | null;
  primaryCategorySlug: string | null;
  coverMediaUrl: string | null;
};

export type PlaceDetailData = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  addressLine: string | null;
  locality: string | null;
  region: string | null;
  countryCode: string | null;
  status: string;
  coordinates: Coordinates | null;
  primaryCategorySlug: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: PlacePerson | null;
  updatedBy: PlacePerson | null;
  media: PlaceMediaItem[];
  contributions: PlaceContribution[];
  likeCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
  isOwner: boolean;
  related: RelatedPlaceCard[];
  verificationStatus: 'unverified' | 'verified' | 'needs_review';
  lastVerifiedAt: string | null;
  placeType: string | null;
  /** Public coordinate policy — exact coords only for owner/admin. */
  coordinateVisibility: 'exact' | 'approximate' | 'hidden';
  approximateAreaName: string | null;
  publicLocationNote: string | null;
  /** True when returned coordinates are grid-rounded, not a navigation pin. */
  coordinatesApproximate: boolean;
};

type ProfileRow = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
};

function toPerson(row: ProfileRow | undefined | null): PlacePerson | null {
  if (!row?.id) return null;
  const displayName = row.display_name?.trim() || row.username?.trim() || null;
  if (!displayName) return null;
  return {
    id: row.id,
    username: row.username?.trim() || null,
    displayName,
    avatarUrl: row.avatar_url?.trim() || null,
  };
}

type SupabaseLike = Awaited<ReturnType<typeof createBrowserClient>>;

async function loadProfiles(
  supabase: SupabaseLike,
  ids: Array<string | null | undefined>,
): Promise<Map<string, PlacePerson>> {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  const map = new Map<string, PlacePerson>();
  if (unique.length === 0) return map;
  const { data } = await supabase
    .from('profiles')
    .select('id, display_name, username, avatar_url')
    .in('id', unique);
  for (const row of (data ?? []) as ProfileRow[]) {
    const person = toPerson(row);
    if (person) map.set(person.id, person);
  }
  return map;
}

/** Full place payload for `/places/[slug]`. Works with server or browser client. */
export async function fetchPlaceDetailBySlug(
  supabase: SupabaseLike,
  slug: string,
  viewerId: string | null,
): Promise<PlaceDetailData | null> {
  const { data: place, error } = await supabase
    .from('places')
    .select(
      'id, slug, name, description, location, address_line, locality, region, country_code, status, created_by, updated_by, created_at, updated_at, verification_status, last_verified_at, place_type, coordinate_visibility, approximate_area_name, public_location_note',
    )
    .eq('slug', slug)
    .maybeSingle();

  if (error || !place) {
    // Retry without newer columns if migration not applied yet.
    if (
      error?.message?.includes('updated_by') ||
      error?.message?.includes('verification_status') ||
      error?.message?.includes('coordinate_visibility') ||
      error?.message?.includes('approximate_area_name')
    ) {
      const { data: fallback } = await supabase
        .from('places')
        .select(
          'id, slug, name, description, location, address_line, locality, region, country_code, status, created_by, created_at, updated_at',
        )
        .eq('slug', slug)
        .maybeSingle();
      if (!fallback) return null;
      return fetchPlaceDetailFromRow(
        supabase,
        {
          ...fallback,
          updated_by: null,
          verification_status: 'unverified',
          last_verified_at: null,
        },
        viewerId,
      );
    }
    return null;
  }

  return fetchPlaceDetailFromRow(supabase, place, viewerId);
}

async function fetchPlaceDetailFromRow(
  supabase: SupabaseLike,
  place: Record<string, unknown>,
  viewerId: string | null,
): Promise<PlaceDetailData | null> {
  const placeId = place.id as string;
  const createdById = place.created_by as string | null;
  const updatedById = (place.updated_by as string | null) ?? null;

  const [{ data: categoryRows }, { data: mediaRows }, { data: postRows }] = await Promise.all([
    supabase
      .from('place_categories')
      .select('category_id, categories(slug)')
      .eq('place_id', placeId)
      .limit(1),
    supabase
      .from('media')
      .select('id, url, width, height, alt_text, created_by, sort_order')
      .eq('owner_type', 'place')
      .eq('owner_id', placeId)
      .eq('kind', 'image')
      .order('sort_order', { ascending: true }),
    supabase
      .from('posts')
      .select('id, title, body, created_at, author_id')
      .eq('place_id', placeId)
      .eq('status', 'published')
      .order('created_at', { ascending: false }),
  ]);

  const postIds = (postRows ?? []).map((p) => p.id as string);
  const authorIds = (postRows ?? []).map((p) => p.author_id as string);

  let postMediaByPost = new Map<string, PlaceMediaItem[]>();
  const likeCountByPost = new Map<string, number>();
  const likedPosts = new Set<string>();
  const commentCountByPost = new Map<string, number>();
  let placeLikeCount = 0;
  let likedByMe = false;
  let savedByMe = false;

  if (postIds.length > 0) {
    const { data: postMedia } = await supabase
      .from('media')
      .select('id, url, width, height, alt_text, created_by, owner_id, sort_order')
      .eq('owner_type', 'post')
      .in('owner_id', postIds)
      .eq('kind', 'image')
      .order('sort_order', { ascending: true });

    postMediaByPost = new Map();
    for (const row of postMedia ?? []) {
      const ownerId = row.owner_id as string;
      const list = postMediaByPost.get(ownerId) ?? [];
      list.push({
        id: row.id as string,
        url: row.url as string,
        width: (row.width as number | null) ?? null,
        height: (row.height as number | null) ?? null,
        altText: (row.alt_text as string | null) ?? null,
        createdBy: (row.created_by as string | null) ?? null,
      });
      postMediaByPost.set(ownerId, list);
    }
  }

  // Likes / saves / comments may be missing before migration — fail soft.
  const placeLikes = await supabase
    .from('likes')
    .select('*', { count: 'exact', head: true })
    .eq('target_type', 'place')
    .eq('target_id', placeId);

  if (!placeLikes.error) {
    placeLikeCount = placeLikes.count ?? 0;

    if (viewerId) {
      const { data: myPlaceLike } = await supabase
        .from('likes')
        .select('user_id')
        .eq('target_type', 'place')
        .eq('target_id', placeId)
        .eq('user_id', viewerId)
        .maybeSingle();
      likedByMe = Boolean(myPlaceLike);

      const { data: saved } = await supabase
        .from('saved_places')
        .select('place_id')
        .eq('place_id', placeId)
        .eq('user_id', viewerId)
        .maybeSingle();
      savedByMe = Boolean(saved);
    }

    if (postIds.length > 0) {
      const { data: postLikes } = await supabase
        .from('likes')
        .select('target_id, user_id')
        .eq('target_type', 'post')
        .in('target_id', postIds);

      for (const row of postLikes ?? []) {
        const id = row.target_id as string;
        likeCountByPost.set(id, (likeCountByPost.get(id) ?? 0) + 1);
        if (viewerId && row.user_id === viewerId) likedPosts.add(id);
      }

      const { data: comments } = await supabase
        .from('comments')
        .select('post_id')
        .in('post_id', postIds);
      for (const row of comments ?? []) {
        const id = row.post_id as string;
        commentCountByPost.set(id, (commentCountByPost.get(id) ?? 0) + 1);
      }
    }
  }

  const people = await loadProfiles(supabase, [
    createdById,
    updatedById,
    ...authorIds,
    ...((mediaRows ?? []).map((m) => m.created_by as string | null) ?? []),
  ]);

  const categorySlug =
    (
      categoryRows?.[0] as
        | { categories?: { slug?: string } | { slug?: string }[] | null }
        | undefined
    )?.categories;
  const primaryCategorySlug = Array.isArray(categorySlug)
    ? categorySlug[0]?.slug ?? null
    : categorySlug?.slug ?? null;

  const media: PlaceMediaItem[] = (mediaRows ?? []).map((row) => ({
    id: row.id as string,
    url: row.url as string,
    width: (row.width as number | null) ?? null,
    height: (row.height as number | null) ?? null,
    altText: (row.alt_text as string | null) ?? null,
    createdBy: (row.created_by as string | null) ?? null,
  }));

  const contributions: PlaceContribution[] = (postRows ?? []).map((row) => {
    const id = row.id as string;
    const authorId = row.author_id as string;
    return {
      id,
      title: (row.title as string | null) ?? null,
      body: (row.body as string | null) ?? null,
      createdAt: row.created_at as string,
      author: people.get(authorId) ?? null,
      media: postMediaByPost.get(id) ?? [],
      likeCount: likeCountByPost.get(id) ?? 0,
      likedByMe: likedPosts.has(id),
      commentCount: commentCountByPost.get(id) ?? 0,
    };
  });

  const rawCoordinates = parseLocation(place.location);
  const visibilityRaw = (place as { coordinate_visibility?: string }).coordinate_visibility;
  const coordinateVisibility: CoordinateVisibility = isCoordinateVisibility(visibilityRaw)
    ? visibilityRaw
    : 'exact';

  let canSeeExact = Boolean(viewerId && createdById === viewerId);
  if (!canSeeExact && viewerId) {
    const { data: viewerProfile } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', viewerId)
      .maybeSingle();
    canSeeExact = (viewerProfile as { role?: string } | null)?.role === 'admin';
  }

  const coordinates = toPublicCoordinates(rawCoordinates, coordinateVisibility, { canSeeExact });
  const coordinatesApproximate = coordinatesAreApproximateOnly(coordinateVisibility, {
    canSeeExact,
  });
  const publicAddressLine =
    canSeeExact || coordinateVisibility === 'exact'
      ? ((place.address_line as string | null) ?? null)
      : null;

  const related = await fetchRelatedPlaces(supabase, {
    placeId,
    coordinates,
    categorySlug: primaryCategorySlug,
    limit: 8,
  });

  return {
    id: placeId,
    slug: place.slug as string,
    name: place.name as string,
    description: (place.description as string | null) ?? null,
    addressLine: publicAddressLine,
    locality: (place.locality as string | null) ?? null,
    region: (place.region as string | null) ?? null,
    countryCode: (place.country_code as string | null) ?? null,
    status: place.status as string,
    coordinates,
    primaryCategorySlug,
    createdAt: (place.created_at as string | null) ?? null,
    updatedAt: (place.updated_at as string | null) ?? null,
    createdBy: createdById ? people.get(createdById) ?? null : null,
    updatedBy: updatedById ? people.get(updatedById) ?? null : null,
    media,
    contributions,
    likeCount: placeLikeCount,
    likedByMe,
    savedByMe,
    isOwner: Boolean(viewerId && createdById === viewerId),
    related,
    verificationStatus:
      place.verification_status === 'verified' || place.verification_status === 'needs_review'
        ? place.verification_status
        : 'unverified',
    lastVerifiedAt: (place.last_verified_at as string | null) ?? null,
    placeType: (place.place_type as string | null) ?? null,
    coordinateVisibility,
    approximateAreaName:
      ((place as { approximate_area_name?: string | null }).approximate_area_name as
        | string
        | null) ?? null,
    publicLocationNote:
      ((place as { public_location_note?: string | null }).public_location_note as
        | string
        | null) ?? null,
    coordinatesApproximate,
  };
}

async function fetchRelatedPlaces(
  supabase: SupabaseLike,
  opts: {
    placeId: string;
    coordinates: Coordinates | null;
    categorySlug: string | null;
    limit?: number;
  },
): Promise<RelatedPlaceCard[]> {
  const limit = Math.min(Math.max(opts.limit ?? 8, 1), 48);
  // Nearby via viewport around the place when coordinates exist.
  if (opts.coordinates) {
    const pad = 0.12;
    const { data } = await supabase.rpc('places_in_viewport', {
      min_lng: opts.coordinates.longitude - pad,
      min_lat: opts.coordinates.latitude - pad,
      max_lng: opts.coordinates.longitude + pad,
      max_lat: opts.coordinates.latitude + pad,
      result_limit: Math.max(limit * 2, 24),
    });
    const rows = (data ?? []) as Array<{
      id: string;
      slug: string;
      name: string;
      address_line: string | null;
      locality: string | null;
      region: string | null;
      country_code: string | null;
    }>;
    const others = rows.filter((r) => r.id !== opts.placeId);
    if (others.length === 0) return [];

    const ids = others.map((r) => r.id);
    const [{ data: cats }, { data: covers }] = await Promise.all([
      supabase
        .from('place_categories')
        .select('place_id, categories(slug)')
        .in('place_id', ids),
      supabase
        .from('media')
        .select('owner_id, url, sort_order')
        .eq('owner_type', 'place')
        .eq('kind', 'image')
        .in('owner_id', ids)
        .order('sort_order', { ascending: true }),
    ]);

    const catByPlace = new Map<string, string>();
    for (const row of cats ?? []) {
      const placeId = row.place_id as string;
      if (catByPlace.has(placeId)) continue;
      const raw = row.categories as { slug?: string } | { slug?: string }[] | null;
      const slug = Array.isArray(raw) ? raw[0]?.slug : raw?.slug;
      if (slug) catByPlace.set(placeId, slug);
    }

    const coverByPlace = new Map<string, string>();
    for (const row of covers ?? []) {
      const ownerId = row.owner_id as string;
      if (!coverByPlace.has(ownerId)) coverByPlace.set(ownerId, row.url as string);
    }

    // Prefer same category when available.
    const sorted = [...others].sort((a, b) => {
      const aMatch = opts.categorySlug && catByPlace.get(a.id) === opts.categorySlug ? 0 : 1;
      const bMatch = opts.categorySlug && catByPlace.get(b.id) === opts.categorySlug ? 0 : 1;
      return aMatch - bMatch;
    });

    return sorted.slice(0, limit).map((row) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      addressLine: row.address_line,
      locality: row.locality,
      region: row.region,
      countryCode: row.country_code,
      primaryCategorySlug: catByPlace.get(row.id) ?? null,
      coverMediaUrl: coverByPlace.get(row.id) ?? null,
    }));
  }

  return [];
}

/** Full related grid for `/places/[slug]/related`. */
export async function fetchRelatedPlacesBySlug(
  supabase: SupabaseLike,
  slug: string,
  limit = 24,
): Promise<{
  place: { id: string; slug: string; name: string };
  related: RelatedPlaceCard[];
} | null> {
  const { data: place } = await supabase
    .from('places')
    .select('id, slug, name, location')
    .eq('slug', slug)
    .maybeSingle();
  if (!place?.id) return null;

  const placeId = place.id as string;
  const coordinates = parseLocation(place.location);
  const { data: catRows } = await supabase
    .from('place_categories')
    .select('categories(slug)')
    .eq('place_id', placeId)
    .limit(1);
  const raw = catRows?.[0]?.categories as { slug?: string } | { slug?: string }[] | null;
  const categorySlug = (Array.isArray(raw) ? raw[0]?.slug : raw?.slug) ?? null;

  const related = await fetchRelatedPlaces(supabase, {
    placeId,
    coordinates,
    categorySlug,
    limit,
  });

  return {
    place: {
      id: placeId,
      slug: place.slug as string,
      name: place.name as string,
    },
    related,
  };
}

export async function togglePlaceLike(placeId: string, liked: boolean): Promise<boolean> {
  const supabase = createBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  if (liked) {
    const { error } = await supabase
      .from('likes')
      .delete()
      .eq('user_id', user.id)
      .eq('target_type', 'place')
      .eq('target_id', placeId);
    if (error) throw error;
    return false;
  }

  // ignoreDuplicates → ON CONFLICT DO NOTHING (insert-only; no UPDATE RLS needed).
  const { error } = await supabase.from('likes').upsert(
    { user_id: user.id, target_type: 'place', target_id: placeId },
    { onConflict: 'user_id,target_type,target_id', ignoreDuplicates: true },
  );
  if (error) throw error;
  return true;
}

export async function togglePostLike(postId: string, liked: boolean): Promise<boolean> {
  const supabase = createBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  if (liked) {
    const { error } = await supabase
      .from('likes')
      .delete()
      .eq('user_id', user.id)
      .eq('target_type', 'post')
      .eq('target_id', postId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase.from('likes').upsert(
    { user_id: user.id, target_type: 'post', target_id: postId },
    { onConflict: 'user_id,target_type,target_id', ignoreDuplicates: true },
  );
  if (error) throw error;
  return true;
}

/**
 * @param currentlySaved - current UI state; when true, removes save + all collection links.
 */
export async function toggleSavedPlace(placeId: string, currentlySaved: boolean): Promise<boolean> {
  const supabase = createBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  if (currentlySaved) {
    const { error: delSaveError } = await supabase
      .from('saved_places')
      .delete()
      .eq('user_id', user.id)
      .eq('place_id', placeId);
    if (delSaveError) throw delSaveError;

    const { data: cols } = await supabase
      .from('collections')
      .select('id')
      .eq('owner_id', user.id);
    const ids = (cols ?? []).map((c) => c.id as string);
    if (ids.length > 0) {
      const { error: delLinksError } = await supabase
        .from('collection_places')
        .delete()
        .in('collection_id', ids)
        .eq('place_id', placeId);
      if (delLinksError) throw delLinksError;
    }
    return false;
  }

  const { error } = await supabase.from('saved_places').upsert(
    { user_id: user.id, place_id: placeId },
    { onConflict: 'user_id,place_id', ignoreDuplicates: true },
  );
  if (error) throw error;

  let { data: defaultCol } = await supabase
    .from('collections')
    .select('id')
    .eq('owner_id', user.id)
    .eq('is_default', true)
    .maybeSingle();

  if (!defaultCol) {
    const { data: created, error: createError } = await supabase
      .from('collections')
      .insert({
        owner_id: user.id,
        name: 'Saved Places',
        is_default: true,
      })
      .select('id')
      .single();
    if (createError) throw createError;
    defaultCol = created;
  }

  if (defaultCol?.id) {
    const { error: linkError } = await supabase.from('collection_places').upsert(
      { collection_id: defaultCol.id, place_id: placeId },
      { onConflict: 'collection_id,place_id', ignoreDuplicates: true },
    );
    if (linkError) throw linkError;
  }

  return true;
}

export type UserCollection = {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  isPublic: boolean;
  visibility: 'private' | 'unlisted' | 'public';
  iconKey: CollectionIconKey;
  colorKey: CollectionColorKey;
  containsPlace: boolean;
};

function mapCollectionRow(
  c: Record<string, unknown>,
  containsPlace = false,
): UserCollection {
  const iconRaw = (c.icon_key as string | null) ?? 'bookmark';
  const colorRaw = (c.color_key as string | null) ?? 'forest';
  const visibility =
    c.visibility === 'public' || c.visibility === 'unlisted' || c.visibility === 'private'
      ? c.visibility
      : c.is_public
        ? 'public'
        : 'private';
  return {
    id: c.id as string,
    name: c.name as string,
    description: (c.description as string | null) ?? null,
    isDefault: Boolean(c.is_default),
    isPublic: visibility === 'public',
    visibility,
    iconKey: isCollectionIconKey(iconRaw) ? iconRaw : 'bookmark',
    colorKey: isCollectionColorKey(colorRaw) ? colorRaw : 'forest',
    containsPlace,
  };
}

const userCollectionsCache = new Map<string, UserCollection[]>();
const userCollectionsInflight = new Map<string, Promise<UserCollection[]>>();

/** Synchronous read for Save dialog — returns null when cold. */
export function getCachedUserCollections(placeId: string): UserCollection[] | null {
  return userCollectionsCache.get(placeId) ?? null;
}

/** Drop cached Save-dialog collection lists. Pass a placeId or `'all'`. */
export function invalidateUserCollections(placeId: string | 'all' = 'all'): void {
  if (placeId === 'all') {
    userCollectionsCache.clear();
    userCollectionsInflight.clear();
    return;
  }
  userCollectionsCache.delete(placeId);
  userCollectionsInflight.delete(placeId);
}

async function fetchUserCollectionsUncached(placeId: string): Promise<UserCollection[]> {
  const supabase = createBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: cols } = await supabase
    .from('collections')
    .select('id, name, description, is_default, is_public, visibility, icon_key, color_key')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: true });

  const ids = (cols ?? []).map((c) => c.id as string);
  const containing = new Set<string>();
  if (ids.length > 0) {
    const { data: links } = await supabase
      .from('collection_places')
      .select('collection_id')
      .eq('place_id', placeId)
      .in('collection_id', ids);
    for (const row of links ?? []) containing.add(row.collection_id as string);
  }

  return (cols ?? []).map((c) =>
    mapCollectionRow(c as Record<string, unknown>, containing.has(c.id as string)),
  );
}

export async function listUserCollections(placeId: string): Promise<UserCollection[]> {
  const cached = userCollectionsCache.get(placeId);
  if (cached) return cached;

  const inflight = userCollectionsInflight.get(placeId);
  if (inflight) return inflight;

  const promise = fetchUserCollectionsUncached(placeId)
    .then((cols) => {
      userCollectionsCache.set(placeId, cols);
      userCollectionsInflight.delete(placeId);
      return cols;
    })
    .catch((error) => {
      userCollectionsInflight.delete(placeId);
      throw error;
    });

  userCollectionsInflight.set(placeId, promise);
  return promise;
}

/** Warm Save-dialog collection list before the modal opens. */
export function prefetchUserCollections(placeId: string): void {
  if (!placeId || userCollectionsCache.has(placeId) || userCollectionsInflight.has(placeId)) {
    return;
  }
  void listUserCollections(placeId).catch(() => {
    /* ignore warm failures */
  });
}

export async function createCollection(
  name: string,
  style?: {
    iconKey?: CollectionIconKey;
    colorKey?: CollectionColorKey;
    visibility?: 'private' | 'unlisted' | 'public';
    description?: string | null;
  },
): Promise<UserCollection> {
  const supabase = createBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  const trimmed = name.trim();
  if (!trimmed) throw new Error('empty_name');
  if (trimmed.length > 80) throw new Error('name_too_long');

  const visibility = style?.visibility ?? 'private';
  const description = style?.description?.trim() || null;

  const { data, error } = await supabase
    .from('collections')
    .insert({
      owner_id: user.id,
      name: trimmed,
      description,
      is_default: false,
      visibility,
      icon_key: style?.iconKey ?? 'bookmark',
      color_key: style?.colorKey ?? 'forest',
    })
    .select('id, name, description, is_default, is_public, visibility, icon_key, color_key')
    .single();
  if (error || !data) throw error ?? new Error('create_failed');

  invalidateUserCollections('all');
  return mapCollectionRow(data as Record<string, unknown>, false);
}

/**
 * Add/remove a place from one collection and keep `saved_places` in sync.
 * Returns whether the place remains saved in any of the user's collections.
 */
export async function setPlaceInCollection(
  collectionId: string,
  placeId: string,
  include: boolean,
): Promise<{ saved: boolean }> {
  const supabase = createBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  if (include) {
    const { error } = await supabase.from('collection_places').upsert(
      { collection_id: collectionId, place_id: placeId },
      { onConflict: 'collection_id,place_id', ignoreDuplicates: true },
    );
    if (error) throw error;
    const { error: saveError } = await supabase.from('saved_places').upsert(
      { user_id: user.id, place_id: placeId },
      { onConflict: 'user_id,place_id', ignoreDuplicates: true },
    );
    if (saveError) throw saveError;
    invalidateUserCollections(placeId);
    return { saved: true };
  }

  const { error } = await supabase
    .from('collection_places')
    .delete()
    .eq('collection_id', collectionId)
    .eq('place_id', placeId);
  if (error) throw error;

  const { data: owned } = await supabase.from('collections').select('id').eq('owner_id', user.id);
  const ownedIds = (owned ?? []).map((c) => c.id as string);
  let remainingCount = 0;
  if (ownedIds.length > 0) {
    const { data: remaining } = await supabase
      .from('collection_places')
      .select('collection_id')
      .eq('place_id', placeId)
      .in('collection_id', ownedIds);
    remainingCount = (remaining ?? []).length;
  }

  const saved = isPlaceStillSaved(remainingCount);
  if (!saved) {
    const { error: delSaveError } = await supabase
      .from('saved_places')
      .delete()
      .eq('user_id', user.id)
      .eq('place_id', placeId);
    if (delSaveError) throw delSaveError;
  }

  invalidateUserCollections(placeId);
  return { saved };
}

export async function submitContribution(input: {
  placeId: string;
  body: string;
  files: File[];
}): Promise<PlaceContribution> {
  const supabase = createBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  const body = input.body.trim();
  if (!body && input.files.length === 0) throw new Error('empty');

  // Upload first (tracked as pending). Persist post/media only after uploads succeed so
  // cancel-before-submit never touches Cloudinary, and DB failures can destroy orphans.
  let uploaded: Array<{
    publicId: string;
    secureUrl: string;
    width: number | null;
    height: number | null;
    bytes: number | null;
    format: string | null;
  }> = [];
  if (input.files.length > 0) {
    const { uploadImageFilesTracked, destroyCloudinaryAssets } = await import(
      '@/lib/cloudinary-upload'
    );
    try {
      uploaded = await uploadImageFilesTracked(input.files, `hiddengems/${user.id}/posts`);
    } catch (err) {
      throw err instanceof Error ? err : new Error('upload_failed');
    }

    const { data: post, error } = await supabase
      .from('posts')
      .insert({
        place_id: input.placeId,
        author_id: user.id,
        body: body || null,
        visibility: 'public',
        status: 'published',
        moderation_status: 'pending',
      })
      .select('id, title, body, created_at, author_id')
      .single();

    if (error || !post) {
      await destroyCloudinaryAssets(
        uploaded.map((image) => image.publicId),
        { requireUnreferenced: true },
      );
      throw error ?? new Error('post_failed');
    }

    const media: PlaceMediaItem[] = [];
    const committedIds: string[] = [];
    for (const [index, image] of uploaded.entries()) {
      const { data: row, error: mediaError } = await supabase
        .from('media')
        .insert({
          owner_type: 'post',
          owner_id: post.id,
          kind: 'image',
          cloudinary_public_id: image.publicId,
          url: image.secureUrl,
          width: image.width,
          height: image.height,
          mime_type: image.format ? `image/${image.format}` : null,
          bytes: image.bytes,
          sort_order: index,
          created_by: user.id,
        })
        .select('id, url, width, height, alt_text, created_by')
        .single();
      if (mediaError || !row) {
        const orphans = uploaded
          .slice(index)
          .map((item) => item.publicId)
          .filter((id) => !committedIds.includes(id));
        await destroyCloudinaryAssets(orphans, { requireUnreferenced: true });
        break;
      }
      committedIds.push(image.publicId);
      media.push({
        id: row.id as string,
        url: row.url as string,
        width: (row.width as number | null) ?? null,
        height: (row.height as number | null) ?? null,
        altText: (row.alt_text as string | null) ?? null,
        createdBy: (row.created_by as string | null) ?? null,
      });
    }

    const { commitPendingUploads } = await import('@/lib/cloudinary-upload');
    await commitPendingUploads(committedIds);

    const people = await loadProfiles(supabase, [user.id]);
    return {
      id: post.id as string,
      title: (post.title as string | null) ?? null,
      body: (post.body as string | null) ?? null,
      createdAt: post.created_at as string,
      author: people.get(user.id) ?? null,
      media,
      likeCount: 0,
      likedByMe: false,
      commentCount: 0,
    };
  }

  const { data: post, error } = await supabase
    .from('posts')
    .insert({
      place_id: input.placeId,
      author_id: user.id,
      body: body || null,
      visibility: 'public',
      status: 'published',
      moderation_status: 'pending',
    })
    .select('id, title, body, created_at, author_id')
    .single();
  if (error || !post) throw error ?? new Error('post_failed');

  const media: PlaceMediaItem[] = [];

  const people = await loadProfiles(supabase, [user.id]);
  return {
    id: post.id as string,
    title: (post.title as string | null) ?? null,
    body: (post.body as string | null) ?? null,
    createdAt: post.created_at as string,
    author: people.get(user.id) ?? null,
    media,
    likeCount: 0,
    likedByMe: false,
    commentCount: 0,
  };
}

export async function fetchPostComments(postId: string): Promise<PlaceComment[]> {
  const supabase = createBrowserClient();
  const { data, error } = await supabase
    .from('comments')
    .select('id, post_id, body, created_at, parent_id, author_id')
    .eq('post_id', postId)
    .order('created_at', { ascending: true });
  if (error || !data) return [];

  const people = await loadProfiles(
    supabase,
    data.map((row) => row.author_id as string),
  );

  return data.map((row) => ({
    id: row.id as string,
    postId: row.post_id as string,
    body: row.body as string,
    createdAt: row.created_at as string,
    parentId: (row.parent_id as string | null) ?? null,
    author: people.get(row.author_id as string) ?? null,
  }));
}

export async function deleteOwnContribution(postId: string): Promise<void> {
  const supabase = createBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  const { error } = await supabase
    .from('posts')
    .delete()
    .eq('id', postId)
    .eq('author_id', user.id);
  if (error) throw error;
}

export async function deleteOwnComment(commentId: string): Promise<void> {
  const supabase = createBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  const { error } = await supabase
    .from('comments')
    .delete()
    .eq('id', commentId)
    .eq('author_id', user.id);
  if (error) throw error;
}

export async function submitComment(input: {
  postId: string;
  body: string;
  parentId?: string | null;
}): Promise<PlaceComment> {
  const supabase = createBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  const body = input.body.trim();
  if (!body) throw new Error('empty');

  const { data, error } = await supabase
    .from('comments')
    .insert({
      post_id: input.postId,
      author_id: user.id,
      body,
      parent_id: input.parentId ?? null,
    })
    .select('id, post_id, body, created_at, parent_id, author_id')
    .single();
  if (error || !data) throw error ?? new Error('comment_failed');

  const people = await loadProfiles(supabase, [user.id]);
  return {
    id: data.id as string,
    postId: data.post_id as string,
    body: data.body as string,
    createdAt: data.created_at as string,
    parentId: (data.parent_id as string | null) ?? null,
    author: people.get(user.id) ?? null,
  };
}

export type SubmitReportResult = {
  id: string;
  created: boolean;
  status: string;
};

export async function submitReport(input: {
  targetType: 'place' | 'post' | 'comment' | 'media' | 'user';
  targetId: string;
  reason: string;
  details?: string;
}): Promise<SubmitReportResult> {
  const supabase = createBrowserClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  // Hidden/deleted content cannot receive new reports (DB trigger also enforces).
  if (input.targetType === 'place' || input.targetType === 'post' || input.targetType === 'comment') {
    const table =
      input.targetType === 'place'
        ? 'places'
        : input.targetType === 'post'
          ? 'posts'
          : 'comments';
    const { data: target } = await supabase
      .from(table)
      .select('moderation_status')
      .eq('id', input.targetId)
      .maybeSingle();
    const status = (target as { moderation_status?: string } | null)?.moderation_status;
    if (status === 'flagged' || status === 'rejected') {
      throw new Error('report_target_not_reportable');
    }
  }

  // Comments are not in submit_or_update_report target enum — keep insert path.
  if (input.targetType === 'comment') {
    const { data, error } = await supabase
      .from('reports')
      .insert({
        reporter_id: user.id,
        target_type: input.targetType,
        target_id: input.targetId,
        reason: input.reason,
        details: input.details?.trim() || null,
      })
      .select('id, status')
      .single();
    if (error) {
      if (error.message?.includes('report_target_not_reportable')) {
        throw new Error('report_target_not_reportable');
      }
      throw error;
    }
    return {
      id: data.id as string,
      created: true,
      status: (data.status as string) ?? 'open',
    };
  }

  const { data, error } = await supabase.rpc('submit_or_update_report', {
    p_target_type: input.targetType,
    p_target_id: input.targetId,
    p_reason: input.reason,
    p_details: input.details?.trim() || null,
  });

  if (error) {
    if (error.message?.includes('report_target_not_reportable')) {
      throw new Error('report_target_not_reportable');
    }
    // Unique-violation fallback if RPC missing pre-migration.
    if (error.code === '23505' || error.message?.includes('reports_active_dedupe')) {
      throw new Error('report_duplicate');
    }
    throw error;
  }

  const payload = data as {
    id?: string;
    created?: boolean;
    status?: string;
  } | null;

  return {
    id: payload?.id ?? '',
    created: Boolean(payload?.created),
    status: payload?.status ?? 'open',
  };
}

export function buildExternalMapsUrl(coordinates: Coordinates): string {
  const { latitude, longitude } = coordinates;
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
}

export function buildMapboxStaticUrl(
  coordinates: Coordinates,
  accessToken: string,
  width = 800,
  height = 360,
): string {
  const { longitude, latitude } = coordinates;
  const pin = `pin-s+174C3C(${longitude},${latitude})`;
  return `https://api.mapbox.com/styles/v1/mapbox/outdoors-v12/static/${pin}/${longitude},${latitude},14,0/${width}x${height}@2x?access_token=${accessToken}`;
}
