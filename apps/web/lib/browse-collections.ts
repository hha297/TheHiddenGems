import { createClient } from '@/lib/supabase/client';
import {
  isCollectionColorKey,
  isCollectionIconKey,
  type CollectionColorKey,
  type CollectionIconKey,
} from '@/lib/collection-style';

export type BrowseCollectionsSort =
  | 'recommended'
  | 'popular'
  | 'most_saved'
  | 'recent'
  | 'updated'
  | 'trending'
  | 'featured';

export const BROWSE_COLLECTIONS_SORT_OPTIONS: Array<{
  value: BrowseCollectionsSort;
  labelKey: string;
}> = [
  { value: 'recommended', labelKey: 'collectionsSortRecommended' },
  { value: 'trending', labelKey: 'collectionsSortTrending' },
  { value: 'popular', labelKey: 'collectionsSortPopular' },
  { value: 'most_saved', labelKey: 'collectionsSortMostSaved' },
  { value: 'recent', labelKey: 'collectionsSortRecent' },
  { value: 'updated', labelKey: 'collectionsSortUpdated' },
];

export type BrowseCollectionsQuery = {
  q?: string;
  categories?: string[];
  country?: string | null;
  locality?: string | null;
  minPlaces?: number | null;
  featuredOnly?: boolean;
  nearLat?: number | null;
  nearLng?: number | null;
  nearRadiusM?: number | null;
  sort?: BrowseCollectionsSort;
  page?: number;
  pageSize?: number;
};

export type CollectionDiscoveryCard = {
  id: string;
  name: string;
  description: string | null;
  coverImageUrl: string | null;
  collageUrls: string[];
  iconKey: CollectionIconKey;
  colorKey: CollectionColorKey;
  ownerId: string;
  ownerUsername: string | null;
  ownerDisplayName: string | null;
  ownerAvatarUrl: string | null;
  placeCount: number;
  saveCount: number;
  featuredAt: string | null;
  publishedAt: string | null;
  updatedAt: string | null;
  primaryCategorySlug: string | null;
  geoLocality: string | null;
  geoRegion: string | null;
  geoCountryCode: string | null;
  savedByMe: boolean;
};

export type BrowseCollectionsResult = {
  collections: CollectionDiscoveryCard[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

type BrowseRpcRow = {
  id: string;
  name: string;
  description: string | null;
  cover_image_url: string | null;
  icon_key: string | null;
  color_key: string | null;
  owner_id: string;
  owner_username: string | null;
  owner_display_name: string | null;
  owner_avatar_url: string | null;
  place_count: number | string | null;
  save_count: number | string | null;
  featured_at: string | null;
  published_at: string | null;
  updated_at: string | null;
  created_at: string | null;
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

function mapRow(row: BrowseRpcRow, savedIds: Set<string>): CollectionDiscoveryCard {
  const iconRaw = row.icon_key ?? 'bookmark';
  const colorRaw = row.color_key ?? 'forest';
  const collage = (row.collage_urls ?? []).filter((url): url is string => Boolean(url));
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    coverImageUrl: row.cover_image_url,
    collageUrls: collage,
    iconKey: isCollectionIconKey(iconRaw) ? iconRaw : 'bookmark',
    colorKey: isCollectionColorKey(colorRaw) ? colorRaw : 'forest',
    ownerId: row.owner_id,
    ownerUsername: row.owner_username,
    ownerDisplayName: row.owner_display_name,
    ownerAvatarUrl: row.owner_avatar_url,
    placeCount: toCount(row.place_count),
    saveCount: toCount(row.save_count),
    featuredAt: row.featured_at,
    publishedAt: row.published_at,
    updatedAt: row.updated_at,
    primaryCategorySlug: row.primary_category_slug,
    geoLocality: row.geo_locality,
    geoRegion: row.geo_region,
    geoCountryCode: row.geo_country_code,
    savedByMe: savedIds.has(row.id),
  };
}

async function fetchSavedIds(
  supabase: ReturnType<typeof createClient>,
  collectionIds: string[],
): Promise<Set<string>> {
  if (collectionIds.length === 0) return new Set();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Set();

  const { data } = await supabase
    .from('saved_collections')
    .select('collection_id')
    .eq('user_id', user.id)
    .in('collection_id', collectionIds);

  return new Set((data ?? []).map((row) => row.collection_id as string));
}

export async function browseCollections(
  query: BrowseCollectionsQuery = {},
): Promise<BrowseCollectionsResult> {
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, query.pageSize ?? 24));
  const sort = query.sort ?? 'recommended';
  const supabase = createClient();

  const { data, error } = await supabase.rpc('browse_collections', {
    search_query: query.q?.trim() || null,
    category_slugs: query.categories?.length ? query.categories : null,
    country_code_filter: query.country?.trim() || null,
    locality_filter: query.locality?.trim() || null,
    min_place_count: query.minPlaces ?? null,
    featured_only: query.featuredOnly ?? false,
    near_lat: query.nearLat ?? null,
    near_lng: query.nearLng ?? null,
    near_radius_m: query.nearRadiusM ?? null,
    sort_by: sort,
    page_offset: (page - 1) * pageSize,
    page_limit: pageSize,
  });

  if (error) {
    console.warn('browse_collections failed', error.message);
    throw error;
  }

  const rows = (data ?? []) as BrowseRpcRow[];
  const total = rows.length > 0 ? toCount(rows[0]?.total_count) : 0;
  const savedIds = await fetchSavedIds(
    supabase,
    rows.map((row) => row.id),
  );

  return {
    collections: rows.map((row) => mapRow(row, savedIds)),
    total,
    page,
    pageSize,
    pageCount: total === 0 ? 0 : Math.ceil(total / pageSize),
  };
}

export async function fetchFeaturedCollections(
  limit = 4,
): Promise<CollectionDiscoveryCard[]> {
  const result = await browseCollections({
    featuredOnly: true,
    sort: 'featured',
    page: 1,
    pageSize: limit,
  });
  return result.collections;
}

export async function fetchCollectionCountryFacets(input?: {
  q?: string;
  categories?: string[];
}): Promise<Array<{ code: string; count: number }>> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc('browse_collection_country_facets', {
    search_query: input?.q?.trim() || null,
    category_slugs: input?.categories?.length ? input.categories : null,
  });
  if (error) {
    console.warn('browse_collection_country_facets failed', error.message);
    return [];
  }
  return ((data ?? []) as Array<{ country_code: string; collection_count: number | string }>).map(
    (row) => ({
      code: row.country_code,
      count: toCount(row.collection_count),
    }),
  );
}

export { formatCollectionGeoLine } from '@/lib/collection-discovery-themes';
