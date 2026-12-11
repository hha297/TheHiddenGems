import { rewritePublicUrlForNative } from '@/lib/env';
import { getMobileSupabaseClient } from '@/lib/supabase';

export type BrowseSort =
  | 'newest'
  | 'oldest'
  | 'updated'
  | 'popular'
  | 'trending'
  | 'most_saved'
  | 'most_contributed'
  | 'recommended'
  | 'recently_verified'
  | 'name_asc'
  | 'name_desc';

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

export type DiscoverPlaceAuthor = {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
};

export type DiscoverPlaceCard = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  addressLine: string | null;
  locality: string | null;
  region: string | null;
  countryCode: string | null;
  primaryCategorySlug: string | null;
  coverMediaUrl: string | null;
  /** All image URLs for the place (ordered). Empty when none. */
  mediaUrls: string[];
  likeCount: number;
  contributionCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
  createdAt: string | null;
  createdById: string | null;
  createdBy: DiscoverPlaceAuthor | null;
  verificationStatus: 'unverified' | 'verified' | 'needs_review' | null;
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
  created_at?: string | null;
  category_slug: string | null;
  cover_url: string | null;
  like_count: number | string | null;
  contribution_count: number | string | null;
  total_count: number | string | null;
  verification_status?: string | null;
};

function toCount(value: number | string | null | undefined): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}

function toVerificationStatus(
  value: string | null | undefined,
): DiscoverPlaceCard['verificationStatus'] {
  if (value === 'verified' || value === 'needs_review' || value === 'unverified') {
    return value;
  }
  return null;
}

export async function browsePlaces(input: {
  q?: string;
  categories?: string[];
  countryCode?: string | null;
  region?: string | null;
  locality?: string | null;
  hasPhotos?: boolean;
  hasContributions?: boolean;
  sort?: BrowseSort;
  page?: number;
  pageSize?: number;
}): Promise<{ places: DiscoverPlaceCard[]; total: number; page: number; pageCount: number }> {
  const page = Math.max(1, input.page ?? 1);
  const pageSize = Math.min(48, Math.max(1, input.pageSize ?? 10));
  const offset = (page - 1) * pageSize;
  const supabase = getMobileSupabaseClient();

  const { data, error } = await supabase.rpc('browse_places', {
    search_query: input.q?.trim() || null,
    category_slugs: input.categories?.length ? input.categories : null,
    country_code_filter: input.countryCode?.trim().toUpperCase() || null,
    region_filter: input.region?.trim() || null,
    locality_filter: input.locality?.trim() || null,
    has_photos: input.hasPhotos ? true : null,
    has_contributions: input.hasContributions ? true : null,
    sort_by: input.sort ?? 'recommended',
    page_offset: offset,
    page_limit: pageSize,
  });

  if (error) throw new Error(error.message);

  const rows = (data ?? []) as BrowseRpcRow[];
  const total = toCount(rows[0]?.total_count);
  const pageCount = total === 0 ? 0 : Math.ceil(total / pageSize);
  const ids = rows.map((row) => row.id);
  const userId = (await supabase.auth.getUser()).data.user?.id ?? null;

  const [likesResult, savesResult, ownersResult, mediaResult] = await Promise.all([
    userId && ids.length > 0
      ? supabase
          .from('likes')
          .select('target_id')
          .eq('target_type', 'place')
          .eq('user_id', userId)
          .in('target_id', ids)
      : Promise.resolve({ data: null as Array<{ target_id: string }> | null }),
    userId && ids.length > 0
      ? supabase.from('saved_places').select('place_id').eq('user_id', userId).in('place_id', ids)
      : Promise.resolve({ data: null as Array<{ place_id: string }> | null }),
    ids.length > 0
      ? supabase.from('places').select('id, created_by, created_at').in('id', ids)
      : Promise.resolve({
          data: null as Array<{
            id: string;
            created_by: string | null;
            created_at: string | null;
          }> | null,
        }),
    ids.length > 0
      ? supabase
          .from('media')
          .select('owner_id, url, sort_order, created_at, kind')
          .eq('owner_type', 'place')
          .in('owner_id', ids)
          .order('sort_order', { ascending: true })
          .order('created_at', { ascending: true })
      : Promise.resolve({
          data: null as Array<{ owner_id: string; url: string; kind: string | null }> | null,
        }),
  ]);

  const likedByMe = new Set((likesResult.data ?? []).map((row) => row.target_id as string));
  const savedByMe = new Set((savesResult.data ?? []).map((row) => row.place_id as string));

  const createdById = new Map<string, string | null>();
  const createdAtById = new Map<string, string | null>();
  for (const row of ownersResult.data ?? []) {
    createdById.set(row.id as string, (row.created_by as string | null) ?? null);
    createdAtById.set(row.id as string, (row.created_at as string | null) ?? null);
  }

  const ownerIds = [
    ...new Set(
      [...createdById.values()].filter((id): id is string => Boolean(id)),
    ),
  ];

  const profilesById = new Map<string, DiscoverPlaceAuthor>();
  if (ownerIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .in('id', ownerIds);
    for (const row of profiles ?? []) {
      const id = row.id as string;
      const username = (row.username as string | null)?.trim() || null;
      const displayName =
        (row.display_name as string | null)?.trim() || username;
      profilesById.set(id, {
        id,
        username,
        displayName,
        avatarUrl: rewritePublicUrlForNative(
          (row.avatar_url as string | null) ?? null,
        ),
      });
    }
  }

  const mediaUrlsById = new Map<string, string[]>();
  for (const row of mediaResult.data ?? []) {
    const ownerId = row.owner_id as string;
    if (row.kind && row.kind !== 'image') continue;
    const rewritten = rewritePublicUrlForNative(
      typeof row.url === 'string' ? row.url.trim() : null,
    );
    if (!rewritten) continue;
    const list = mediaUrlsById.get(ownerId) ?? [];
    if (!list.includes(rewritten)) list.push(rewritten);
    mediaUrlsById.set(ownerId, list);
  }

  return {
    total,
    page,
    pageCount,
    places: rows.map((row) => {
      const ownerId = createdById.get(row.id) ?? null;
      const fromMedia = mediaUrlsById.get(row.id) ?? [];
      const rpcCover = rewritePublicUrlForNative(row.cover_url ?? null);
      const mediaUrls =
        fromMedia.length > 0
          ? fromMedia
          : rpcCover
            ? [rpcCover]
            : [];
      return {
        id: row.id,
        slug: row.slug,
        name: row.name,
        description: row.description,
        addressLine: row.address_line ?? null,
        locality: row.locality,
        region: row.region,
        countryCode: row.country_code,
        primaryCategorySlug: row.category_slug,
        coverMediaUrl: mediaUrls[0] ?? null,
        mediaUrls,
        likeCount: toCount(row.like_count),
        contributionCount: toCount(row.contribution_count),
        likedByMe: likedByMe.has(row.id),
        savedByMe: savedByMe.has(row.id),
        createdAt: createdAtById.get(row.id) ?? row.created_at ?? null,
        createdById: ownerId,
        createdBy: ownerId ? profilesById.get(ownerId) ?? null : null,
        verificationStatus: toVerificationStatus(row.verification_status),
      };
    }),
  };
}
