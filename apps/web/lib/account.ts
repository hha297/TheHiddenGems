import type { PlaceCardData } from '@/components/place/PlaceCard';
import type { CollectionColorKey, CollectionIconKey } from '@/lib/collection-style';
import type { CollectionRecord, CollectionVisibility } from '@/lib/collections';
import { invalidateUserCollections, setPlaceInCollection } from '@/lib/place-detail';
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
    address_line?: string | null;
    status?: string;
    moderation_status?: string;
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

  return enrichPlaceCards(supabase, ordered, { savedByMe: true, userId: user.id });
}

export type AccountCollection = {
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
};

function toAccountCollection(col: CollectionRecord): AccountCollection {
  return {
    id: col.id,
    name: col.name,
    description: col.description,
    isDefault: col.isDefault,
    isPublic: col.isPublic,
    visibility: col.visibility,
    iconKey: col.iconKey,
    colorKey: col.colorKey,
    coverImageUrl: col.coverImageUrl,
    placeCount: col.placeCount,
  };
}

export async function listCollectionsForUser(): Promise<AccountCollection[]> {
  const { listOwnedCollections } = await import('@/lib/collections');
  const cols = await listOwnedCollections();
  return cols.map(toAccountCollection);
}

export async function listPlacesInCollection(collectionId: string): Promise<PlaceCardData[]> {
  const { listPlacesInCollection: listPlaces } = await import('@/lib/collections');
  return listPlaces(collectionId);
}

export async function getCollectionForUser(
  collectionId: string,
): Promise<(AccountCollection & { isOwner: boolean; savedByMe?: boolean }) | null> {
  const { getCollectionById } = await import('@/lib/collections');
  const col = await getCollectionById(collectionId);
  if (!col) return null;
  return {
    ...toAccountCollection(col),
    isOwner: col.isOwner,
    savedByMe: col.savedByMe,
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
    visibility?: CollectionVisibility;
    iconKey?: CollectionIconKey;
    colorKey?: CollectionColorKey;
    coverImageUrl?: string | null;
  },
): Promise<void> {
  const { updateCollectionMeta: updateMeta } = await import('@/lib/collections');
  await updateMeta(collectionId, input);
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
  invalidateUserCollections('all');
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
  coverImageUrl: string | null;
};

export async function fetchAccountProfile(): Promise<AccountProfile | null> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from('profiles')
    .select('id, username, display_name, bio, avatar_url, cover_image_url')
    .eq('id', user.id)
    .maybeSingle();
  if (!data) return null;

  return {
    id: data.id as string,
    username: data.username as string,
    displayName: (data.display_name as string | null) ?? null,
    bio: (data.bio as string | null) ?? null,
    avatarUrl: (data.avatar_url as string | null) ?? null,
    coverImageUrl: (data.cover_image_url as string | null) ?? null,
  };
}

export async function updateAccountProfile(input: {
  displayName?: string;
  bio?: string | null;
  avatarUrl?: string | null;
  coverImageUrl?: string | null;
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
  if (input.coverImageUrl !== undefined) {
    patch.cover_image_url = input.coverImageUrl;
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
