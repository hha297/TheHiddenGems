import type { PlaceCardData } from '@/components/place/PlaceCard';
import {
  isCollectionColorKey,
  isCollectionIconKey,
  type CollectionColorKey,
  type CollectionIconKey,
} from '@/lib/collection-style';
import { setPlaceInCollection } from '@/lib/place-detail';
import { createClient } from '@/lib/supabase/client';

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
    status?: string;
    moderation_status?: string;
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

  const coverByPlace = new Map<string, string>();
  for (const row of covers ?? []) {
    const ownerId = row.owner_id as string;
    if (!coverByPlace.has(ownerId)) coverByPlace.set(ownerId, row.url as string);
  }

  const likeCountByPlace = new Map<string, number>();
  for (const row of likeRows ?? []) {
    const id = row.target_id as string;
    likeCountByPlace.set(id, (likeCountByPlace.get(id) ?? 0) + 1);
  }

  const likedByMe = new Set((myLikes ?? []).map((row) => row.target_id as string));

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    locality: row.locality,
    countryCode: row.country_code,
    region: row.region ?? null,
    primaryCategorySlug: catByPlace.get(row.id) ?? null,
    coverMediaUrl: coverByPlace.get(row.id) ?? null,
    savedByMe: options?.savedByMe,
    likeCount: likeCountByPlace.get(row.id) ?? 0,
    likedByMe: likedByMe.has(row.id),
  }));
}

export async function listSavedPlacesForUser(): Promise<PlaceCardData[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: saved, error } = await supabase
    .from('saved_places')
    .select('place_id, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });
  if (error || !saved?.length) return [];

  const ids = saved.map((row) => row.place_id as string);
  const { data: places } = await supabase
    .from('places')
    .select('id, slug, name, locality, country_code, region')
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
  }>;

  return enrichPlaceCards(supabase, ordered, { savedByMe: true, userId: user.id });
}

export type AccountCollection = {
  id: string;
  name: string;
  description: string | null;
  isDefault: boolean;
  isPublic: boolean;
  iconKey: CollectionIconKey;
  colorKey: CollectionColorKey;
  placeCount: number;
};

function mapAccountCollection(
  col: Record<string, unknown>,
  placeCount: number,
): AccountCollection {
  const iconRaw = (col.icon_key as string | null) ?? 'bookmark';
  const colorRaw = (col.color_key as string | null) ?? 'forest';
  return {
    id: col.id as string,
    name: col.name as string,
    description: (col.description as string | null) ?? null,
    isDefault: Boolean(col.is_default),
    isPublic: Boolean(col.is_public),
    iconKey: isCollectionIconKey(iconRaw) ? iconRaw : 'bookmark',
    colorKey: isCollectionColorKey(colorRaw) ? colorRaw : 'forest',
    placeCount,
  };
}

export async function listCollectionsForUser(): Promise<AccountCollection[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: cols } = await supabase
    .from('collections')
    .select('id, name, description, is_default, is_public, icon_key, color_key')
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
    mapAccountCollection(col as Record<string, unknown>, counts.get(col.id as string) ?? 0),
  );
}

export async function listPlacesInCollection(collectionId: string): Promise<PlaceCardData[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: col } = await supabase
    .from('collections')
    .select('id')
    .eq('id', collectionId)
    .eq('owner_id', user.id)
    .maybeSingle();
  if (!col) return [];

  const { data: links } = await supabase
    .from('collection_places')
    .select('place_id, sort_order')
    .eq('collection_id', collectionId)
    .order('sort_order', { ascending: true });
  if (!links?.length) return [];

  const ids = links.map((link) => link.place_id as string);
  const { data: places } = await supabase
    .from('places')
    .select('id, slug, name, locality, country_code, region')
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
  }>;

  return enrichPlaceCards(supabase, ordered, { savedByMe: true, userId: user.id });
}

export async function getCollectionForUser(
  collectionId: string,
): Promise<(AccountCollection & { isOwner: boolean }) | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: col } = await supabase
    .from('collections')
    .select('id, name, description, is_default, is_public, icon_key, color_key, owner_id')
    .eq('id', collectionId)
    .or(`owner_id.eq.${user.id},is_public.eq.true`)
    .maybeSingle();
  if (!col) return null;

  const { count } = await supabase
    .from('collection_places')
    .select('place_id', { count: 'exact', head: true })
    .eq('collection_id', collectionId);

  return {
    ...mapAccountCollection(col as Record<string, unknown>, count ?? 0),
    isOwner: (col.owner_id as string) === user.id,
  };
}

export async function removePlaceFromCollection(
  collectionId: string,
  placeId: string,
): Promise<{ saved: boolean }> {
  return setPlaceInCollection(collectionId, placeId, false);
}

export async function updateCollectionMeta(
  collectionId: string,
  input: {
    name?: string;
    description?: string | null;
    isPublic?: boolean;
    iconKey?: CollectionIconKey;
    colorKey?: CollectionColorKey;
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
    patch.name = trimmed;
  }
  if (input.description !== undefined) {
    patch.description = input.description?.trim() || null;
  }
  if (typeof input.isPublic === 'boolean') {
    patch.is_public = input.isPublic;
  }
  if (input.iconKey) patch.icon_key = input.iconKey;
  if (input.colorKey) patch.color_key = input.colorKey;

  const { error } = await supabase
    .from('collections')
    .update(patch)
    .eq('id', collectionId)
    .eq('owner_id', user.id);
  if (error) throw error;
}

export async function deleteCollection(collectionId: string): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  const { data: col } = await supabase
    .from('collections')
    .select('id, is_default')
    .eq('id', collectionId)
    .eq('owner_id', user.id)
    .maybeSingle();
  if (!col) throw new Error('not_found');
  if (col.is_default) throw new Error('default_locked');

  const { error } = await supabase.from('collections').delete().eq('id', collectionId);
  if (error) throw error;
}

export type AccountContribution = {
  id: string;
  title: string | null;
  body: string | null;
  createdAt: string;
  status: string;
  moderationStatus: string;
  placeId: string;
  placeSlug: string;
  placeName: string;
};

export type AccountOwnedPlace = {
  id: string;
  slug: string;
  name: string;
  locality: string | null;
  countryCode: string | null;
  status: string;
  moderationStatus: string;
  createdAt: string;
  coverMediaUrl: string | null;
  primaryCategorySlug: string | null;
};

export async function listContributionsForUser(): Promise<AccountContribution[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: posts } = await supabase
    .from('posts')
    .select(
      'id, title, body, created_at, status, moderation_status, place_id, places(slug, name)',
    )
    .eq('author_id', user.id)
    .order('created_at', { ascending: false })
    .limit(100);

  return (posts ?? []).map((row) => {
    const place = row.places as { slug?: string; name?: string } | { slug?: string; name?: string }[] | null;
    const placeRow = Array.isArray(place) ? place[0] : place;
    return {
      id: row.id as string,
      title: (row.title as string | null) ?? null,
      body: (row.body as string | null) ?? null,
      createdAt: row.created_at as string,
      status: row.status as string,
      moderationStatus: row.moderation_status as string,
      placeId: row.place_id as string,
      placeSlug: placeRow?.slug ?? '',
      placeName: placeRow?.name ?? 'Place',
    };
  });
}

export async function listPlacesCreatedByUser(): Promise<AccountOwnedPlace[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: places } = await supabase
    .from('places')
    .select('id, slug, name, locality, country_code, status, moderation_status, created_at')
    .eq('created_by', user.id)
    .order('created_at', { ascending: false })
    .limit(100);
  if (!places?.length) return [];

  const cards = await enrichPlaceCards(
    supabase,
    places.map((place) => ({
      id: place.id as string,
      slug: place.slug as string,
      name: place.name as string,
      locality: (place.locality as string | null) ?? null,
      country_code: (place.country_code as string | null) ?? null,
    })),
    { userId: user.id },
  );
  const coverById = new Map(cards.map((card) => [card.id, card]));

  return places.map((place) => {
    const card = coverById.get(place.id as string);
    return {
      id: place.id as string,
      slug: place.slug as string,
      name: place.name as string,
      locality: (place.locality as string | null) ?? null,
      countryCode: (place.country_code as string | null) ?? null,
      status: place.status as string,
      moderationStatus: place.moderation_status as string,
      createdAt: place.created_at as string,
      coverMediaUrl: card?.coverMediaUrl ?? null,
      primaryCategorySlug: card?.primaryCategorySlug ?? null,
    };
  });
}

export type AccountProfile = {
  id: string;
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
};

export async function fetchAccountProfile(): Promise<AccountProfile | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('profiles')
    .select('id, username, display_name, bio, avatar_url')
    .eq('id', user.id)
    .maybeSingle();
  if (!data) return null;

  return {
    id: data.id as string,
    username: data.username as string,
    displayName: (data.display_name as string | null) ?? null,
    bio: (data.bio as string | null) ?? null,
    avatarUrl: (data.avatar_url as string | null) ?? null,
  };
}

export async function updateAccountProfile(input: {
  displayName?: string;
  bio?: string | null;
  avatarUrl?: string | null;
  username?: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: 'unauthenticated' };

  const patch: Record<string, unknown> = {};
  if (typeof input.displayName === 'string') {
    patch.display_name = input.displayName.trim() || null;
  }
  if (input.bio !== undefined) {
    patch.bio = input.bio?.trim() || null;
  }
  if (input.avatarUrl !== undefined) {
    patch.avatar_url = input.avatarUrl;
  }
  if (typeof input.username === 'string') {
    const username = input.username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,32}$/.test(username)) {
      return { ok: false, message: 'invalid_username' };
    }
    patch.username = username;
  }

  const { error } = await supabase.from('profiles').update(patch).eq('id', user.id);
  if (error) {
    if (error.message.toLowerCase().includes('duplicate') || error.code === '23505') {
      return { ok: false, message: 'username_taken' };
    }
    return { ok: false, message: error.message };
  }
  return { ok: true };
}
