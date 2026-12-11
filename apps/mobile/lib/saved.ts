import { getMobileSupabaseClient } from '@/lib/supabase';

export type SavedPlaceItem = {
  id: string;
  slug: string;
  name: string;
  locality: string | null;
  countryCode: string | null;
  coverMediaUrl: string | null;
  primaryCategorySlug: string | null;
};

export type SavedCollectionItem = {
  id: string;
  name: string;
  description: string | null;
  coverImageUrl: string | null;
  placeCount: number;
  ownerUsername: string | null;
};

export async function listSavedPlaces(): Promise<SavedPlaceItem[]> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('saved_places')
    .select(
      'place_id, places(id, slug, name, locality, country_code, place_categories(categories(slug)))',
    )
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);

  const placeIds = ((data ?? []) as Array<{ place_id: string }>).map((row) => row.place_id);
  const { data: mediaRows } =
    placeIds.length > 0
      ? await supabase
          .from('media')
          .select('owner_id, url, created_at')
          .eq('owner_type', 'place')
          .in('owner_id', placeIds)
          .order('created_at', { ascending: false })
      : { data: [] as Array<{ owner_id: string; url: string }> };

  const coverByPlace = new Map<string, string>();
  for (const row of mediaRows ?? []) {
    if (!coverByPlace.has(row.owner_id as string)) {
      coverByPlace.set(row.owner_id as string, row.url as string);
    }
  }

  type PlaceJoin = {
    id: string;
    slug: string;
    name: string;
    locality: string | null;
    country_code: string | null;
    place_categories: Array<{ categories: { slug: string } | { slug: string }[] | null }> | null;
  };

  return ((data ?? []) as unknown as Array<{ places: PlaceJoin | PlaceJoin[] | null }>)
    .map((row) => {
      const place = Array.isArray(row.places) ? row.places[0] : row.places;
      return place ?? null;
    })
    .filter((place): place is PlaceJoin => Boolean(place))
    .map((place) => {
      const link = place.place_categories?.[0]?.categories;
      const slug = Array.isArray(link) ? link[0]?.slug ?? null : link?.slug ?? null;
      return {
        id: place.id,
        slug: place.slug,
        name: place.name,
        locality: place.locality,
        countryCode: place.country_code,
        coverMediaUrl: coverByPlace.get(place.id) ?? null,
        primaryCategorySlug: slug,
      };
    });
}

export async function listSavedCollections(): Promise<SavedCollectionItem[]> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('saved_collections')
    .select(
      'collection_id, collections(id, name, description, cover_image_url, owner_id, profiles:owner_id(username))',
    )
    .eq('user_id', user.id)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);

  type CollectionJoin = {
    id: string;
    name: string;
    description: string | null;
    cover_image_url: string | null;
    owner_id: string;
    profiles: { username: string | null } | { username: string | null }[] | null;
  };

  const collections = ((data ?? []) as unknown as Array<{
    collections: CollectionJoin | CollectionJoin[] | null;
  }>)
    .map((row) => {
      const collection = Array.isArray(row.collections) ? row.collections[0] : row.collections;
      return collection ?? null;
    })
    .filter((collection): collection is CollectionJoin => Boolean(collection));

  const ids = collections.map((collection) => collection.id);
  const { data: counts } =
    ids.length > 0
      ? await supabase.from('collection_places').select('collection_id').in('collection_id', ids)
      : { data: [] as Array<{ collection_id: string }> };

  const countMap = new Map<string, number>();
  for (const row of counts ?? []) {
    countMap.set(row.collection_id, (countMap.get(row.collection_id) ?? 0) + 1);
  }

  return collections.map((collection) => {
    const profile = Array.isArray(collection.profiles)
      ? collection.profiles[0]
      : collection.profiles;
    return {
      id: collection.id,
      name: collection.name,
      description: collection.description,
      coverImageUrl: collection.cover_image_url,
      placeCount: countMap.get(collection.id) ?? 0,
      ownerUsername: profile?.username ?? null,
    };
  });
}

export async function listOwnCollections(): Promise<SavedCollectionItem[]> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('collections')
    .select('id, name, description, cover_image_url')
    .eq('owner_id', user.id)
    .order('updated_at', { ascending: false });

  if (error) throw new Error(error.message);

  const ids = (data ?? []).map((row) => row.id as string);
  const { data: counts } =
    ids.length > 0
      ? await supabase.from('collection_places').select('collection_id').in('collection_id', ids)
      : { data: [] as Array<{ collection_id: string }> };
  const countMap = new Map<string, number>();
  for (const row of counts ?? []) {
    countMap.set(row.collection_id, (countMap.get(row.collection_id) ?? 0) + 1);
  }

  return ((data ?? []) as Array<{
    id: string;
    name: string;
    description: string | null;
    cover_image_url: string | null;
  }>).map((collection) => ({
    id: collection.id,
    name: collection.name,
    description: collection.description,
    coverImageUrl: collection.cover_image_url,
    placeCount: countMap.get(collection.id) ?? 0,
    ownerUsername: null,
  }));
}
