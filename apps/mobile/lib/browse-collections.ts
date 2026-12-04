import { createMobileSupabaseClient } from '@/lib/supabase';

export type BrowseCollectionsSort =
  | 'recommended'
  | 'popular'
  | 'most_saved'
  | 'recent'
  | 'updated'
  | 'trending'
  | 'featured';

export type CollectionDiscoveryCard = {
  id: string;
  name: string;
  description: string | null;
  coverImageUrl: string | null;
  collageUrls: string[];
  ownerId: string;
  ownerUsername: string | null;
  ownerDisplayName: string | null;
  ownerAvatarUrl: string | null;
  placeCount: number;
  saveCount: number;
  featuredAt: string | null;
  primaryCategorySlug: string | null;
  geoLocality: string | null;
  geoRegion: string | null;
  geoCountryCode: string | null;
};

type BrowseRpcRow = {
  id: string;
  name: string;
  description: string | null;
  cover_image_url: string | null;
  owner_id: string;
  owner_username: string | null;
  owner_display_name: string | null;
  owner_avatar_url: string | null;
  place_count: number | string | null;
  save_count: number | string | null;
  featured_at: string | null;
  primary_category_slug: string | null;
  geo_locality: string | null;
  geo_region: string | null;
  geo_country_code: string | null;
  collage_urls: string[] | null;
  total_count: number | string | null;
};

function toCount(value: number | string | null | undefined): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function mapRow(row: BrowseRpcRow): CollectionDiscoveryCard {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    coverImageUrl: row.cover_image_url,
    collageUrls: (row.collage_urls ?? []).filter(Boolean),
    ownerId: row.owner_id,
    ownerUsername: row.owner_username,
    ownerDisplayName: row.owner_display_name,
    ownerAvatarUrl: row.owner_avatar_url,
    placeCount: toCount(row.place_count),
    saveCount: toCount(row.save_count),
    featuredAt: row.featured_at,
    primaryCategorySlug: row.primary_category_slug,
    geoLocality: row.geo_locality,
    geoRegion: row.geo_region,
    geoCountryCode: row.geo_country_code,
  };
}

export async function browseCollections(input: {
  q?: string;
  categories?: string[];
  country?: string | null;
  sort?: BrowseCollectionsSort;
  featuredOnly?: boolean;
  page?: number;
  pageSize?: number;
}): Promise<{ collections: CollectionDiscoveryCard[]; total: number }> {
  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, input.pageSize ?? 24));
  const supabase = createMobileSupabaseClient();
  const { data, error } = await supabase.rpc('browse_collections', {
    search_query: input.q?.trim() || null,
    category_slugs: input.categories?.length ? input.categories : null,
    country_code_filter: input.country?.trim() || null,
    locality_filter: null,
    min_place_count: null,
    featured_only: input.featuredOnly ?? false,
    near_lat: null,
    near_lng: null,
    near_radius_m: null,
    sort_by: input.sort ?? 'recommended',
    page_offset: (page - 1) * pageSize,
    page_limit: pageSize,
  });
  if (error) throw error;
  const rows = (data ?? []) as BrowseRpcRow[];
  return {
    collections: rows.map(mapRow),
    total: rows.length > 0 ? toCount(rows[0]?.total_count) : 0,
  };
}

export type CollectionDetail = {
  id: string;
  name: string;
  description: string | null;
  coverImageUrl: string | null;
  visibility: string;
  ownerId: string;
  ownerUsername: string | null;
  ownerDisplayName: string | null;
  ownerAvatarUrl: string | null;
  placeCount: number;
};

export type CollectionPlaceRow = {
  id: string;
  slug: string;
  name: string;
  locality: string | null;
  countryCode: string | null;
  coverMediaUrl: string | null;
};

export async function fetchPublicCollectionDetail(
  collectionId: string,
): Promise<{ collection: CollectionDetail; places: CollectionPlaceRow[] } | null> {
  const supabase = createMobileSupabaseClient();
  const { data: col, error } = await supabase
    .from('collections')
    .select('id, name, description, cover_image_url, visibility, owner_id')
    .eq('id', collectionId)
    .maybeSingle();
  if (error || !col) return null;

  const [{ data: owner }, { data: links }] = await Promise.all([
    supabase
      .from('profiles')
      .select('username, display_name, avatar_url')
      .eq('id', col.owner_id as string)
      .maybeSingle(),
    supabase
      .from('collection_places')
      .select('place_id, sort_order')
      .eq('collection_id', collectionId)
      .order('sort_order', { ascending: true }),
  ]);

  const placeIds = (links ?? []).map((row) => row.place_id as string);
  const { data: places } =
    placeIds.length === 0
      ? { data: [] as Array<Record<string, unknown>> }
      : await supabase
          .from('places')
          .select('id, slug, name, locality, country_code')
          .in('id', placeIds)
          .eq('status', 'published');

  const byId = new Map((places ?? []).map((p) => [p.id as string, p]));
  let covers: Array<{ owner_id: string; url: string }> = [];
  if (placeIds.length > 0) {
    const { data: media } = await supabase
      .from('media')
      .select('owner_id, url, sort_order')
      .eq('owner_type', 'place')
      .eq('kind', 'image')
      .in('owner_id', placeIds)
      .order('sort_order', { ascending: true });
    covers = (media ?? []) as Array<{ owner_id: string; url: string }>;
  }
  const coverByPlace = new Map<string, string>();
  for (const row of covers) {
    if (!coverByPlace.has(row.owner_id)) coverByPlace.set(row.owner_id, row.url);
  }

  const ordered: CollectionPlaceRow[] = placeIds
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((p) => {
      const place = p as {
        id: string;
        slug: string;
        name: string;
        locality: string | null;
        country_code: string | null;
      };
      return {
        id: place.id,
        slug: place.slug,
        name: place.name,
        locality: place.locality,
        countryCode: place.country_code,
        coverMediaUrl: coverByPlace.get(place.id) ?? null,
      };
    });

  return {
    collection: {
      id: col.id as string,
      name: col.name as string,
      description: (col.description as string | null) ?? null,
      coverImageUrl: (col.cover_image_url as string | null) ?? null,
      visibility: col.visibility as string,
      ownerId: col.owner_id as string,
      ownerUsername: (owner?.username as string | null) ?? null,
      ownerDisplayName: (owner?.display_name as string | null) ?? null,
      ownerAvatarUrl: (owner?.avatar_url as string | null) ?? null,
      placeCount: ordered.length,
    },
    places: ordered,
  };
}

export function formatCollectionGeoLine(card: {
  geoLocality: string | null;
  geoRegion: string | null;
  geoCountryCode: string | null;
}): string | null {
  if (card.geoLocality && card.geoCountryCode) {
    return `${card.geoLocality} · ${card.geoCountryCode}`;
  }
  const parts = [card.geoLocality, card.geoRegion, card.geoCountryCode].filter(Boolean);
  return parts.length ? parts.slice(0, 2).join(' · ') : null;
}
