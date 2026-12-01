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

/** Persist a quick-add draft as a place (+ inaugural post/media) without leaving the map. */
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

  if (!draft.name.trim() || !draft.categorySlug) {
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
  let uploaded: Awaited<ReturnType<typeof import('@/lib/cloudinary-upload').uploadImageFiles>> = [];
  if (photoFiles.length > 0) {
    try {
      const { uploadImageFiles } = await import('@/lib/cloudinary-upload');
      uploaded = await uploadImageFiles(photoFiles, `hiddengems/${user.id}/places`);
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

  const { data: place, error: insertError } = await supabase
    .from('places')
    .insert({
      slug,
      name: draft.name.trim(),
      description: draft.description.trim() || null,
      location: `SRID=4326;POINT(${longitude} ${latitude})`,
      address_line: draft.addressLine ?? null,
      locality: draft.locality ?? null,
      region: draft.region ?? null,
      country_code: countryCode,
      status,
      moderation_status: 'pending',
      created_by: user.id,
    })
    .select('id, slug')
    .single();

  if (insertError || !place) {
    const code = classifyPlaceWriteError(insertError?.message);
    return { ok: false, code, message: insertError?.message };
  }

  if (category?.id) {
    await supabase.from('place_categories').insert({
      place_id: place.id,
      category_id: category.id,
    });
  }

  const story = draft.story?.trim() || '';
  const tip = draft.tip?.trim() || '';
  const postBody = [story, tip ? `Tip: ${tip}` : ''].filter(Boolean).join('\n\n') || null;

  let postId: string | null = null;
  if (postBody || uploaded.length > 0) {
    const { data: post } = await supabase
      .from('posts')
      .insert({
        place_id: place.id,
        author_id: user.id,
        title: draft.name.trim(),
        body: postBody,
        visibility: 'public',
        status: status === 'published' ? 'published' : 'draft',
        moderation_status: 'pending',
      })
      .select('id')
      .single();
    postId = post?.id ?? null;
  }

  for (const [index, image] of uploaded.entries()) {
    await supabase.from('media').insert({
      owner_type: 'place',
      owner_id: place.id,
      kind: 'image',
      cloudinary_public_id: image.publicId,
      url: image.secureUrl,
      width: image.width,
      height: image.height,
      mime_type: image.format ? `image/${image.format}` : null,
      bytes: image.bytes,
      sort_order: index,
      created_by: user.id,
    });

    if (postId) {
      await supabase.from('media').insert({
        owner_type: 'post',
        owner_id: postId,
        kind: 'image',
        cloudinary_public_id: image.publicId,
        url: image.secureUrl,
        width: image.width,
        height: image.height,
        mime_type: image.format ? `image/${image.format}` : null,
        bytes: image.bytes,
        sort_order: index,
        created_by: user.id,
      });
    }
  }

  clearQuickAddDraft();
  return {
    ok: true,
    id: place.id,
    slug: place.slug,
    status,
    coverMediaUrl: uploaded[0]?.secureUrl ?? null,
  };
}

function distanceMeters(a: Coordinates, b: Coordinates): number {
  const dlat = (a.latitude - b.latitude) * 111_320;
  const dlng =
    (a.longitude - b.longitude) * 111_320 * Math.cos((a.latitude * Math.PI) / 180);
  return Math.sqrt(dlat * dlat + dlng * dlng);
}

/** Nearest community place within radius, or null. */
export function findNearestPlace(
  places: PlaceSummary[],
  coordinates: Coordinates,
  radiusMeters = 70,
): PlaceSummary | null {
  let best: PlaceSummary | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const place of places) {
    const distance = distanceMeters(place.coordinates, coordinates);
    if (distance <= radiusMeters && distance < bestDistance) {
      best = place;
      bestDistance = distance;
    }
  }
  return best;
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
    const distance = distanceMeters(place.coordinates, coordinates);
    if (distance > radiusMeters) return false;
    if (!normalized) return true;
    return place.name.toLowerCase().includes(normalized) || normalized.includes(place.name.toLowerCase());
  });
}

export type PlacePerson = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
};

export type PlacePreviewDetails = {
  coverMediaUrl: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: PlacePerson | null;
  updatedBy: PlacePerson | null;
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
  const displayName =
    profile.display_name?.trim() || profile.username?.trim() || null;
  if (!displayName) return null;
  return {
    id: profile.id,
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
export async function fetchPlacePreviewDetails(
  placeId: string,
): Promise<PlacePreviewDetails> {
  const empty: PlacePreviewDetails = {
    coverMediaUrl: null,
    createdAt: null,
    updatedAt: null,
    createdBy: null,
    updatedBy: null,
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
    .select('created_by, updated_by, created_at, updated_at')
    .eq('id', placeId)
    .maybeSingle();

  if (error || !place) {
    if (error) console.warn('fetchPlacePreviewDetails failed', error.message);
    // Column may be missing before migration — retry without updated_by.
    if (error?.message?.includes('updated_by')) {
      const { data: fallback } = await supabase
        .from('places')
        .select('created_by, created_at, updated_at')
        .eq('id', placeId)
        .maybeSingle();
      if (!fallback) return empty;
      const people = await fetchProfilesByIds(supabase, [
        fallback.created_by as string,
      ]);
      const { data: media } = await supabase
        .from('media')
        .select('url')
        .eq('owner_type', 'place')
        .eq('owner_id', placeId)
        .eq('kind', 'image')
        .order('sort_order', { ascending: true })
        .limit(1)
        .maybeSingle();
      return {
        coverMediaUrl: (media?.url as string | null) ?? null,
        createdAt: (fallback.created_at as string | null) ?? null,
        updatedAt: (fallback.updated_at as string | null) ?? null,
        createdBy: people.get(fallback.created_by as string) ?? null,
        updatedBy: null,
      };
    }
    return empty;
  }

  const createdById = place.created_by as string | null;
  const updatedById = (place.updated_by as string | null) ?? null;
  const people = await fetchProfilesByIds(
    supabase,
    [createdById, updatedById].filter((id): id is string => Boolean(id)),
  );

  const { data: media } = await supabase
    .from('media')
    .select('url')
    .eq('owner_type', 'place')
    .eq('owner_id', placeId)
    .eq('kind', 'image')
    .order('sort_order', { ascending: true })
    .limit(1)
    .maybeSingle();

  return {
    coverMediaUrl: (media?.url as string | null) ?? null,
    createdAt: (place.created_at as string | null) ?? null,
    updatedAt: (place.updated_at as string | null) ?? null,
    createdBy: createdById ? people.get(createdById) ?? null : null,
    updatedBy: updatedById ? people.get(updatedById) ?? null : null,
  };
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
