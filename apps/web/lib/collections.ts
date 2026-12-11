import type { PlaceSummary } from '@hiddengems/types';
import type { PlaceCardData } from '@/components/place/PlaceCard';
import {
  isCollectionVisibility,
  type CollectionVisibility,
  buildCollectionMapHref,
  readMapCollectionId,
  stripMapCollectionParam,
  MAP_COLLECTION_PARAM,
} from '@/lib/collection-links';
import {
  isCollectionColorKey,
  isCollectionIconKey,
  type CollectionColorKey,
  type CollectionIconKey,
} from '@/lib/collection-style';
import { invalidateUserCollections } from '@/lib/place-detail';
import { parseLocation } from '@/lib/places';
import { createClient } from '@/lib/supabase/client';

export type { CollectionVisibility };
export {
  isCollectionVisibility,
  buildCollectionMapHref,
  readMapCollectionId,
  stripMapCollectionParam,
  MAP_COLLECTION_PARAM,
};

export type CollectionRecord = {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  isPublic: boolean;
  visibility: CollectionVisibility;
  iconKey: CollectionIconKey;
  colorKey: CollectionColorKey;
  coverImageUrl: string | null;
  placeCount: number;
  ownerId: string;
  updatedAt: string | null;
};

export type CollectionWithAccess = CollectionRecord & {
  isOwner: boolean;
  savedByMe: boolean;
  ownerUsername: string | null;
  ownerDisplayName: string | null;
  ownerAvatarUrl: string | null;
};

function resolveVisibility(row: Record<string, unknown>): CollectionVisibility {
  if (isCollectionVisibility(row.visibility)) return row.visibility;
  return row.is_public ? 'public' : 'private';
}

export function mapCollectionRecord(
  col: Record<string, unknown>,
  placeCount = 0,
): CollectionRecord {
  const iconRaw = (col.icon_key as string | null) ?? 'bookmark';
  const colorRaw = (col.color_key as string | null) ?? 'forest';
  const visibility = resolveVisibility(col);
  return {
    id: col.id as string,
    name: col.name as string,
    description: (col.description as string | null) ?? null,
    isDefault: Boolean(col.is_default),
    isPublic: visibility === 'public',
    visibility,
    iconKey: isCollectionIconKey(iconRaw) ? iconRaw : 'bookmark',
    colorKey: isCollectionColorKey(colorRaw) ? colorRaw : 'forest',
    coverImageUrl: (col.cover_image_url as string | null) ?? null,
    placeCount,
    ownerId: (col.owner_id as string) ?? '',
    updatedAt: (col.updated_at as string | null) ?? null,
  };
}

const COLLECTION_SELECT =
  'id, name, description, is_default, is_public, visibility, icon_key, color_key, cover_image_url, owner_id, updated_at';

type SupabaseClient = ReturnType<typeof createClient>;

async function enrichPlaceCards(
  supabase: SupabaseClient,
  rows: Array<{
    id: string;
    slug: string;
    name: string;
    locality: string | null;
    country_code: string | null;
    region?: string | null;
    address_line?: string | null;
    verification_status?: string | null;
    has_pending_suggestion?: boolean | null;
  }>,
  options?: { savedByMe?: boolean; userId?: string | null },
): Promise<PlaceCardData[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  const userId = options?.userId ?? null;

  const [{ data: cats }, { data: covers }, { data: likeRows }, { data: myLikes }] =
    await Promise.all([
      supabase.from('place_categories').select('place_id, categories(slug)').in('place_id', ids),
      supabase
        .from('media')
        .select('owner_id, url, sort_order')
        .eq('owner_type', 'place')
        .eq('kind', 'image')
        .in('owner_id', ids)
        .order('sort_order', { ascending: true }),
      supabase
        .from('likes')
        .select('target_id')
        .eq('target_type', 'place')
        .in('target_id', ids),
      userId
        ? supabase
            .from('likes')
            .select('target_id')
            .eq('target_type', 'place')
            .eq('user_id', userId)
            .in('target_id', ids)
        : Promise.resolve({ data: [] as Array<{ target_id: string }> }),
    ]);

  const catByPlace = new Map<string, string>();
  for (const row of cats ?? []) {
    const placeId = row.place_id as string;
    if (catByPlace.has(placeId)) continue;
    const raw = row.categories as { slug?: string } | { slug?: string }[] | null;
    const slug = Array.isArray(raw) ? raw[0]?.slug : raw?.slug;
    if (slug) catByPlace.set(placeId, slug);
  }

  const mediaUrlsByPlace = new Map<string, string[]>();
  for (const row of covers ?? []) {
    const ownerId = row.owner_id as string;
    const url = typeof row.url === 'string' ? row.url.trim() : '';
    if (!url) continue;
    const list = mediaUrlsByPlace.get(ownerId) ?? [];
    if (!list.includes(url)) list.push(url);
    mediaUrlsByPlace.set(ownerId, list);
  }

  const likeCountByPlace = new Map<string, number>();
  for (const row of likeRows ?? []) {
    const id = row.target_id as string;
    likeCountByPlace.set(id, (likeCountByPlace.get(id) ?? 0) + 1);
  }

  const likedByMe = new Set((myLikes ?? []).map((row) => row.target_id as string));

  return rows.map((row) => {
    const mediaUrls = mediaUrlsByPlace.get(row.id) ?? [];
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      locality: row.locality,
      countryCode: row.country_code,
      region: row.region ?? null,
      addressLine: row.address_line ?? null,
      primaryCategorySlug: catByPlace.get(row.id) ?? null,
      coverMediaUrl: mediaUrls[0] ?? null,
      mediaUrls,
      savedByMe: options?.savedByMe,
      likeCount: likeCountByPlace.get(row.id) ?? 0,
      likedByMe: likedByMe.has(row.id),
      verificationStatus:
        row.verification_status === 'verified' ||
        row.verification_status === 'needs_review' ||
        row.verification_status === 'unverified'
          ? row.verification_status
          : null,
      hasPendingSuggestion: Boolean(row.has_pending_suggestion),
    };
  });
}

export async function getCollectionById(
  collectionId: string,
): Promise<CollectionWithAccess | null> {
  const supabase = createClient();

  const [userResult, colResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from('collections').select(COLLECTION_SELECT).eq('id', collectionId).maybeSingle(),
  ]);

  const user = userResult.data.user;
  const { data: col, error } = colResult;
  if (error || !col) return null;

  const ownerId = col.owner_id as string;
  const isOwner = Boolean(user && ownerId === user.id);

  const [{ count }, { data: owner }, savedResult] = await Promise.all([
    supabase
      .from('collection_places')
      .select('place_id', { count: 'exact', head: true })
      .eq('collection_id', collectionId),
    supabase
      .from('profiles')
      .select('username, display_name, avatar_url')
      .eq('id', ownerId)
      .maybeSingle(),
    user && !isOwner
      ? supabase
          .from('saved_collections')
          .select('collection_id')
          .eq('user_id', user.id)
          .eq('collection_id', collectionId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return {
    ...mapCollectionRecord(col as Record<string, unknown>, count ?? 0),
    isOwner,
    savedByMe: Boolean(savedResult.data),
    ownerUsername: (owner?.username as string | null) ?? null,
    ownerDisplayName: (owner?.display_name as string | null) ?? null,
    ownerAvatarUrl: (owner?.avatar_url as string | null) ?? null,
  };
}

export async function listPlacesInCollection(
  collectionId: string,
): Promise<PlaceCardData[]> {
  const supabase = createClient();

  const [userResult, colResult, linksResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from('collections').select('id').eq('id', collectionId).maybeSingle(),
    supabase
      .from('collection_places')
      .select('place_id, sort_order')
      .eq('collection_id', collectionId)
      .order('sort_order', { ascending: true }),
  ]);

  const user = userResult.data.user;
  if (!colResult.data) return [];
  const links = linksResult.data;
  if (!links?.length) return [];

  const ids = links.map((link) => link.place_id as string);
  const { data: places } = await supabase
    .from('places')
    .select(
      'id, slug, name, locality, country_code, region, address_line, verification_status, has_pending_suggestion',
    )
    .in('id', ids);
  if (!places?.length) return [];

  const byId = new Map(places.map((place) => [place.id as string, place]));
  const ordered = ids
    .map((id) => byId.get(id))
    .filter(Boolean) as Array<{
    id: string;
    slug: string;
    name: string;
    locality: string | null;
    country_code: string | null;
    region: string | null;
    address_line: string | null;
  }>;

  if (user) {
    const { data: saved } = await supabase
      .from('saved_places')
      .select('place_id')
      .eq('user_id', user.id)
      .in('place_id', ids);
    const savedSet = new Set((saved ?? []).map((row) => row.place_id as string));
    const cards = await enrichPlaceCards(supabase, ordered, {
      savedByMe: true,
      userId: user.id,
    });
    return cards.map((card) => ({ ...card, savedByMe: savedSet.has(card.id) }));
  }

  return enrichPlaceCards(supabase, ordered, { savedByMe: false, userId: null });
}

export async function fetchCollectionMapPlaces(
  collectionId: string,
): Promise<PlaceSummary[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc('collection_map_places', {
    p_collection_id: collectionId,
  });
  if (error) {
    console.warn('collection_map_places failed', error.message);
    return [];
  }

  const rows = (data ?? []) as Array<{
    id: string;
    slug: string;
    name: string;
    description: string | null;
    location: unknown;
    locality: string | null;
    region: string | null;
    country_code: string | null;
    status: PlaceSummary['status'];
  }>;

  const summaries: PlaceSummary[] = [];
  for (const row of rows) {
    const coordinates = parseLocation(row.location);
    if (!coordinates) continue;
    summaries.push({
      id: row.id,
      slug: row.slug,
      name: row.name,
      coordinates,
      locality: row.locality,
      region: row.region,
      countryCode: row.country_code,
      status: row.status,
      primaryCategorySlug: null,
      coverMediaUrl: null,
    });
  }

  if (summaries.length === 0) return summaries;

  const ids = summaries.map((place) => place.id);
  const [{ data: cats }, { data: covers }] = await Promise.all([
    supabase.from('place_categories').select('place_id, categories(slug)').in('place_id', ids),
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

  return summaries.map((place) => ({
    ...place,
    primaryCategorySlug: catByPlace.get(place.id) ?? null,
    coverMediaUrl: coverByPlace.get(place.id) ?? null,
  }));
}

export async function listOwnedCollections(): Promise<CollectionRecord[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: cols } = await supabase
    .from('collections')
    .select(COLLECTION_SELECT)
    .eq('owner_id', user.id)
    .order('created_at', { ascending: true });
  if (!cols?.length) return [];

  const ids = cols.map((col) => col.id as string);
  const { data: links } = await supabase
    .from('collection_places')
    .select('collection_id')
    .in('collection_id', ids);

  const counts = new Map<string, number>();
  for (const link of links ?? []) {
    const id = link.collection_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  return cols.map((col) =>
    mapCollectionRecord(col as Record<string, unknown>, counts.get(col.id as string) ?? 0),
  );
}

export async function listSavedCollections(): Promise<
  Array<CollectionRecord & { ownerUsername: string | null; ownerDisplayName: string | null }>
> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: saved } = await supabase
    .from('saved_collections')
    .select('collection_id, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });
  if (!saved?.length) return [];

  const ids = saved.map((row) => row.collection_id as string);
  const { data: cols } = await supabase
    .from('collections')
    .select(COLLECTION_SELECT)
    .in('id', ids)
    .eq('visibility', 'public');
  if (!cols?.length) return [];

  const ownerIds = [...new Set(cols.map((col) => col.owner_id as string))];
  const [{ data: links }, { data: profiles }] = await Promise.all([
    supabase.from('collection_places').select('collection_id').in('collection_id', ids),
    supabase.from('profiles').select('id, username, display_name').in('id', ownerIds),
  ]);

  const counts = new Map<string, number>();
  for (const link of links ?? []) {
    const id = link.collection_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  const profileById = new Map(
    (profiles ?? []).map((row) => [
      row.id as string,
      {
        username: (row.username as string | null) ?? null,
        displayName: (row.display_name as string | null) ?? null,
      },
    ]),
  );

  const byId = new Map(
    cols.map((col) => [
      col.id as string,
      mapCollectionRecord(col as Record<string, unknown>, counts.get(col.id as string) ?? 0),
    ]),
  );

  return ids
    .map((id) => {
      const col = byId.get(id);
      if (!col) return null;
      const owner = profileById.get(col.ownerId);
      return {
        ...col,
        ownerUsername: owner?.username ?? null,
        ownerDisplayName: owner?.displayName ?? null,
      };
    })
    .filter(Boolean) as Array<
    CollectionRecord & { ownerUsername: string | null; ownerDisplayName: string | null }
  >;
}

export async function updateCollectionMeta(
  collectionId: string,
  input: {
    name?: string;
    description?: string | null;
    visibility?: CollectionVisibility;
    /** @deprecated Prefer visibility */
    isPublic?: boolean;
    iconKey?: CollectionIconKey;
    colorKey?: CollectionColorKey;
    coverImageUrl?: string | null;
  },
): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  const patch: Record<string, unknown> = {};
  if (typeof input.name === 'string') {
    const trimmed = input.name.trim();
    if (!trimmed) throw new Error('empty_name');
    if (trimmed.length > 80) throw new Error('name_too_long');
    patch.name = trimmed;
  }
  if (input.description !== undefined) {
    const next = input.description?.trim() || null;
    if (next && next.length > 500) throw new Error('description_too_long');
    patch.description = next;
  }
  if (isCollectionVisibility(input.visibility)) {
    patch.visibility = input.visibility;
  } else if (typeof input.isPublic === 'boolean') {
    patch.visibility = input.isPublic ? 'public' : 'private';
  }
  if (input.iconKey) patch.icon_key = input.iconKey;
  if (input.colorKey) patch.color_key = input.colorKey;
  if (input.coverImageUrl !== undefined) {
    patch.cover_image_url = input.coverImageUrl?.trim() || null;
  }

  const { error } = await supabase
    .from('collections')
    .update(patch)
    .eq('id', collectionId)
    .eq('owner_id', user.id);
  if (error) throw error;
  invalidateUserCollections('all');
}

export async function reorderCollectionPlaces(
  collectionId: string,
  placeIds: string[],
): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  const { data: col } = await supabase
    .from('collections')
    .select('id')
    .eq('id', collectionId)
    .eq('owner_id', user.id)
    .maybeSingle();
  if (!col) throw new Error('forbidden');

  const unique = [...new Set(placeIds.map((id) => id.trim()).filter(Boolean))];
  await Promise.all(
    unique.map((placeId, index) =>
      supabase
        .from('collection_places')
        .update({ sort_order: index })
        .eq('collection_id', collectionId)
        .eq('place_id', placeId),
    ),
  );
}

export async function toggleSavedCollection(
  collectionId: string,
  currentlySaved: boolean,
): Promise<boolean> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  if (currentlySaved) {
    const { error } = await supabase
      .from('saved_collections')
      .delete()
      .eq('user_id', user.id)
      .eq('collection_id', collectionId);
    if (error) throw error;
    return false;
  }

  const { error } = await supabase.from('saved_collections').insert({
    user_id: user.id,
    collection_id: collectionId,
  });
  if (error) throw error;
  return true;
}

