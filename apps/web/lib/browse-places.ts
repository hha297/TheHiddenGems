import type { PlaceCardData } from '@/components/place/PlaceCard';
import type { PlacePerson } from '@/lib/places';
import { createClient } from '@/lib/supabase/client';

export type BrowseSort =
  | 'newest'
  | 'oldest'
  | 'updated'
  | 'name_asc'
  | 'name_desc'
  | 'popular'
  | 'trending'
  | 'most_saved'
  | 'most_contributed'
  | 'recently_verified'
  | 'recommended';

export type BrowsePlacesQuery = {
  q?: string;
  categories?: string[];
  country?: string | null;
  region?: string | null;
  locality?: string | null;
  hasPhotos?: boolean;
  hasContributions?: boolean;
  sort?: BrowseSort;
  page?: number;
  pageSize?: number;
};

export type BrowsePlacesResult = {
  places: PlaceCardData[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export type BrowseFacetItem = { code?: string; name?: string; count: number };

export type BrowseFacets = {
  countries: Array<{ code: string; count: number }>;
  regions: Array<{ name: string; count: number }>;
  localities: Array<{ name: string; count: number }>;
};

type BrowseRpcRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  address_line?: string | null;
  locality: string | null;
  region: string | null;
  country_code: string | null;
  created_at: string;
  updated_at: string;
  category_slug: string | null;
  cover_url: string | null;
  like_count: number | string | null;
  contribution_count: number | string | null;
  total_count: number | string | null;
  verification_status?: string | null;
  has_pending_suggestion?: boolean | null;
};

function toVerificationStatus(
  value: string | null | undefined,
): 'unverified' | 'verified' | 'needs_review' | null {
  if (value === 'verified' || value === 'needs_review' || value === 'unverified') {
    return value;
  }
  return null;
}

type ProfileRow = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
};

function toCount(value: number | string | null | undefined): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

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

async function fetchOwnersByPlaceIds(
  supabase: ReturnType<typeof createClient>,
  placeIds: string[],
): Promise<Map<string, PlacePerson>> {
  const map = new Map<string, PlacePerson>();
  if (placeIds.length === 0) return map;

  const { data: ownership } = await supabase
    .from('places')
    .select('id, created_by')
    .in('id', placeIds);

  const ownerIds = [
    ...new Set(
      (ownership ?? [])
        .map((row) => row.created_by as string | null)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  if (ownerIds.length === 0) return map;

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, display_name, username, avatar_url')
    .in('id', ownerIds);

  const people = new Map<string, PlacePerson>();
  for (const row of (profiles ?? []) as ProfileRow[]) {
    const person = toPlacePerson(row);
    if (person) people.set(person.id, person);
  }

  for (const row of ownership ?? []) {
    const placeId = row.id as string;
    const ownerId = row.created_by as string | null;
    if (!ownerId) continue;
    const person = people.get(ownerId);
    if (person) map.set(placeId, person);
  }

  return map;
}

export async function browsePlaces(query: BrowsePlacesQuery): Promise<BrowsePlacesResult> {
  const pageSize = Math.min(Math.max(query.pageSize ?? 24, 1), 48);
  const page = Math.max(query.page ?? 1, 1);
  const offset = (page - 1) * pageSize;
  const supabase = createClient();

  const { data, error } = await supabase.rpc('browse_places', {
    search_query: query.q?.trim() || null,
    category_slugs: query.categories?.length ? query.categories : null,
    country_code_filter: query.country?.trim() || null,
    region_filter: query.region?.trim() || null,
    locality_filter: query.locality?.trim() || null,
    has_photos: query.hasPhotos ? true : null,
    has_contributions: query.hasContributions ? true : null,
    sort_by: query.sort ?? 'newest',
    page_offset: offset,
    page_limit: pageSize,
  });

  if (error) {
    throw new Error(error.message || 'Failed to browse places');
  }

  const rows = (data ?? []) as BrowseRpcRow[];
  const total = toCount(rows[0]?.total_count);
  const pageCount = total === 0 ? 0 : Math.ceil(total / pageSize);

  const userId = (await supabase.auth.getUser()).data.user?.id ?? null;
  const ids = rows.map((row) => row.id);
  let likedByMe = new Set<string>();
  let savedByMe = new Set<string>();

  const rpcHasAddress = rows.some((row) => typeof row.address_line !== 'undefined');

  const [owners, likesResult, savesResult, addressResult, mediaResult] = await Promise.all([
    fetchOwnersByPlaceIds(supabase, ids),
    userId && ids.length > 0
      ? supabase
          .from('likes')
          .select('target_id')
          .eq('target_type', 'place')
          .eq('user_id', userId)
          .in('target_id', ids)
      : Promise.resolve({ data: null }),
    userId && ids.length > 0
      ? supabase.from('saved_places').select('place_id').eq('user_id', userId).in('place_id', ids)
      : Promise.resolve({ data: null }),
    // Hydrate street address until browse_places always returns address_line.
    !rpcHasAddress && ids.length > 0
      ? supabase.from('places').select('id, address_line').in('id', ids)
      : Promise.resolve({ data: null }),
    ids.length > 0
      ? supabase
          .from('media')
          .select('owner_id, url, sort_order, created_at, kind')
          .eq('owner_type', 'place')
          .in('owner_id', ids)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true })
      : Promise.resolve({ data: null }),
  ]);

  likedByMe = new Set((likesResult.data ?? []).map((row) => row.target_id as string));
  savedByMe = new Set((savesResult.data ?? []).map((row) => row.place_id as string));

  const addressById = new Map<string, string | null>();
  for (const row of addressResult.data ?? []) {
    addressById.set(row.id as string, (row.address_line as string | null) ?? null);
  }

  const mediaUrlsById = new Map<string, string[]>();
  for (const row of mediaResult.data ?? []) {
    const ownerId = row.owner_id as string;
    if (row.kind && row.kind !== 'image') continue;
    const url = typeof row.url === 'string' ? row.url.trim() : '';
    if (!url) continue;
    const list = mediaUrlsById.get(ownerId) ?? [];
    if (!list.includes(url)) list.push(url);
    mediaUrlsById.set(ownerId, list);
  }

  const toSecureCover = (raw: string | null | undefined): string | null => {
    const value = raw?.trim() || null;
    if (!value) return null;
    if (/^http:\/\/([^/]*\.)?cloudinary\.com\//i.test(value)) {
      return `https://${value.slice('http://'.length)}`;
    }
    return value;
  };

  const places: PlaceCardData[] = rows.map((row) => {
    const fromMedia = (mediaUrlsById.get(row.id) ?? [])
      .map(toSecureCover)
      .filter((u): u is string => Boolean(u));
    const rpcCover = toSecureCover(row.cover_url);
    const mediaUrls = fromMedia.length > 0 ? fromMedia : rpcCover ? [rpcCover] : [];
    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      addressLine: row.address_line ?? addressById.get(row.id) ?? null,
      locality: row.locality,
      region: row.region,
      countryCode: row.country_code,
      primaryCategorySlug: row.category_slug,
      coverMediaUrl: mediaUrls[0] ?? null,
      mediaUrls,
      createdAt: row.created_at,
      createdBy: owners.get(row.id) ?? null,
      likeCount: toCount(row.like_count),
      contributionCount: toCount(row.contribution_count),
      likedByMe: likedByMe.has(row.id),
      savedByMe: savedByMe.has(row.id),
      verificationStatus: toVerificationStatus(row.verification_status),
      hasPendingSuggestion: Boolean(row.has_pending_suggestion),
    };
  });

  return { places, total, page, pageSize, pageCount };
}

export async function browsePlaceFacets(options?: {
  country?: string | null;
  region?: string | null;
}): Promise<BrowseFacets> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc('browse_place_facets', {
    country_code_filter: options?.country?.trim() || null,
    region_filter: options?.region?.trim() || null,
  });

  if (error) {
    throw new Error(error.message || 'Failed to load place facets');
  }

  const payload = (data ?? {}) as {
    countries?: Array<{ code: string; count: number }>;
    regions?: Array<{ name: string; count: number }>;
    localities?: Array<{ name: string; count: number }>;
  };

  return {
    countries: payload.countries ?? [],
    regions: payload.regions ?? [],
    localities: payload.localities ?? [],
  };
}

export const BROWSE_SORT_OPTIONS: Array<{ value: BrowseSort; labelKey: string }> = [
  { value: 'recommended', labelKey: 'browseSortRecommended' },
  { value: 'trending', labelKey: 'browseSortTrending' },
  { value: 'newest', labelKey: 'browseSortNewest' },
  { value: 'updated', labelKey: 'browseSortUpdated' },
  { value: 'popular', labelKey: 'browseSortPopular' },
  { value: 'most_saved', labelKey: 'browseSortMostSaved' },
  { value: 'most_contributed', labelKey: 'browseSortMostContributed' },
  { value: 'recently_verified', labelKey: 'browseSortRecentlyVerified' },
  { value: 'oldest', labelKey: 'browseSortOldest' },
  { value: 'name_asc', labelKey: 'browseSortNameAsc' },
  { value: 'name_desc', labelKey: 'browseSortNameDesc' },
];
