import type { Coordinates } from '@hiddengems/types';
import { rewritePublicUrlForNative } from '@/lib/env';
import { getMobileSupabaseClient } from '@/lib/supabase';

export type PlaceMediaItem = {
  id: string;
  url: string;
  altText: string | null;
};

export type PlaceContribution = {
  id: string;
  title: string | null;
  body: string | null;
  createdAt: string;
  authorUsername: string | null;
  authorDisplayName: string | null;
  authorAvatarUrl: string | null;
  media: PlaceMediaItem[];
  likeCount: number;
  likedByMe: boolean;
};

export type PlaceAuthor = {
  id: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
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
  coordinates: Coordinates | null;
  primaryCategorySlug: string | null;
  coverMediaUrl: string | null;
  media: PlaceMediaItem[];
  contributions: PlaceContribution[];
  likeCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
  isOwner: boolean;
  verificationStatus: 'unverified' | 'verified' | 'needs_review' | null;
  createdAt: string | null;
  createdBy: PlaceAuthor | null;
};

type PlaceRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  address_line: string | null;
  locality: string | null;
  region: string | null;
  country_code: string | null;
  created_at: string | null;
  created_by: string;
  verification_status: string | null;
  location: unknown;
};

function parseLocation(raw: unknown): Coordinates | null {
  if (!raw || typeof raw !== 'object') return null;
  const geo = raw as { type?: string; coordinates?: [number, number] };
  if (geo.type === 'Point' && Array.isArray(geo.coordinates) && geo.coordinates.length >= 2) {
    const longitude = geo.coordinates[0];
    const latitude = geo.coordinates[1];
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
    return { longitude, latitude };
  }
  return null;
}

function toVerificationStatus(
  value: string | null | undefined,
): PlaceDetailData['verificationStatus'] {
  if (value === 'verified' || value === 'needs_review' || value === 'unverified') return value;
  return null;
}

export async function fetchPlaceDetailBySlug(slug: string): Promise<PlaceDetailData | null> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: place, error } = await supabase
    .from('places')
    .select(
      'id, slug, name, description, address_line, locality, region, country_code, created_at, created_by, verification_status, location',
    )
    .eq('slug', slug)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!place) return null;

  const row = place as PlaceRow;

  const [categoriesResult, placeMediaResult, postsResult, placeLikeCount] = await Promise.all([
    supabase.from('place_categories').select('categories(slug)').eq('place_id', row.id).limit(1),
    supabase
      .from('media')
      .select('id, url, alt_text, kind, sort_order, created_at')
      .eq('owner_type', 'place')
      .eq('owner_id', row.id)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
      .limit(24),
    supabase
      .from('posts')
      .select('id, title, body, created_at, author_id')
      .eq('place_id', row.id)
      .eq('status', 'published')
      .eq('visibility', 'public')
      .eq('moderation_status', 'approved')
      .order('created_at', { ascending: false })
      .limit(40),
    supabase
      .from('likes')
      .select('id', { count: 'exact', head: true })
      .eq('target_type', 'place')
      .eq('target_id', row.id),
  ]);

  if (placeMediaResult.error) {
    console.warn('place media query failed', placeMediaResult.error.message);
  }
  if (postsResult.error) {
    console.warn('place posts query failed', postsResult.error.message);
  }

  const posts = (postsResult.data ?? []) as Array<{
    id: string;
    title: string | null;
    body: string | null;
    created_at: string;
    author_id: string;
  }>;
  const postIds = posts.map((post) => post.id);
  const authorIds = [...new Set([row.created_by, ...posts.map((post) => post.author_id)])];

  const [authorsResult, postMediaResult, postLikesResult, myLikesResult, savedResult] =
    await Promise.all([
      authorIds.length > 0
        ? supabase
            .from('profiles')
            .select('id, username, display_name, avatar_url')
            .in('id', authorIds)
        : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
      postIds.length > 0
        ? supabase
            .from('media')
            .select('id, url, alt_text, owner_id')
            .eq('owner_type', 'post')
            .in('owner_id', postIds)
        : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
      postIds.length > 0
        ? supabase
            .from('likes')
            .select('target_id')
            .eq('target_type', 'post')
            .in('target_id', postIds)
        : Promise.resolve({ data: [] as Array<{ target_id: string }> }),
      user
        ? supabase
            .from('likes')
            .select('target_id, target_type')
            .eq('user_id', user.id)
            .in('target_type', ['place', 'post'])
        : Promise.resolve({ data: [] as Array<{ target_id: string; target_type: string }> }),
      user
        ? supabase
            .from('saved_places')
            .select('place_id')
            .eq('user_id', user.id)
            .eq('place_id', row.id)
        : Promise.resolve({ data: [] as Array<{ place_id: string }> }),
    ]);

  const authors = new Map(
    (
      (authorsResult.data ?? []) as Array<{
        id: string;
        username: string | null;
        display_name: string | null;
        avatar_url: string | null;
      }>
    ).map((profile) => [profile.id, profile]),
  );

  const mediaByPost = new Map<string, PlaceMediaItem[]>();
  for (const item of (postMediaResult.data ?? []) as Array<{
    id: string;
    url: string;
    alt_text: string | null;
    owner_id: string;
  }>) {
    const url = rewritePublicUrlForNative(item.url);
    if (!url) continue;
    const list = mediaByPost.get(item.owner_id) ?? [];
    list.push({ id: item.id, url, altText: item.alt_text });
    mediaByPost.set(item.owner_id, list);
  }

  const likeCountByPost = new Map<string, number>();
  for (const like of (postLikesResult.data ?? []) as Array<{ target_id: string }>) {
    likeCountByPost.set(like.target_id, (likeCountByPost.get(like.target_id) ?? 0) + 1);
  }

  const likedTargets = new Set(
    ((myLikesResult.data ?? []) as Array<{ target_id: string; target_type: string }>).map(
      (item) => `${item.target_type}:${item.target_id}`,
    ),
  );

  const categorySlug = (() => {
    const link = categoriesResult.data?.[0] as
      { categories: { slug: string } | { slug: string }[] | null } | undefined;
    const categories = link?.categories;
    return Array.isArray(categories) ? (categories[0]?.slug ?? null) : (categories?.slug ?? null);
  })();

  const media: PlaceMediaItem[] = (
    (placeMediaResult.data ?? []) as Array<{
      id: string;
      url: string;
      alt_text: string | null;
      kind: string | null;
    }>
  )
    .filter((item) => !item.kind || item.kind === 'image')
    .map((item) => {
      const url = rewritePublicUrlForNative(item.url);
      if (!url) return null;
      return { id: item.id, url, altText: item.alt_text };
    })
    .filter((item): item is PlaceMediaItem => item != null);

  const contributions: PlaceContribution[] = posts.map((post) => {
    const author = authors.get(post.author_id);
    return {
      id: post.id,
      title: post.title,
      body: post.body,
      createdAt: post.created_at,
      authorUsername: author?.username ?? null,
      authorDisplayName: author?.display_name ?? null,
      authorAvatarUrl: rewritePublicUrlForNative(author?.avatar_url ?? null),
      media: mediaByPost.get(post.id) ?? [],
      likeCount: likeCountByPost.get(post.id) ?? 0,
      likedByMe: likedTargets.has(`post:${post.id}`),
    };
  });

  const owner = authors.get(row.created_by);
  const createdBy: PlaceAuthor | null = owner
    ? {
        id: owner.id,
        username: owner.username ?? null,
        displayName: owner.display_name ?? null,
        avatarUrl: rewritePublicUrlForNative(owner.avatar_url ?? null),
      }
    : {
        id: row.created_by,
        username: null,
        displayName: null,
        avatarUrl: null,
      };

  // Cover = first place image; if none, first contribution image (same place may only have post media).
  const coverFromPosts =
    contributions.flatMap((item) => item.media).map((item) => item.url)[0] ?? null;

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    addressLine: row.address_line,
    locality: row.locality,
    region: row.region,
    countryCode: row.country_code,
    coordinates: parseLocation(row.location),
    primaryCategorySlug: categorySlug,
    coverMediaUrl: media[0]?.url ?? coverFromPosts,
    media,
    contributions,
    likeCount: placeLikeCount.count ?? 0,
    likedByMe: likedTargets.has(`place:${row.id}`),
    savedByMe: ((savedResult.data ?? []) as Array<{ place_id: string }>).length > 0,
    isOwner: user?.id === row.created_by,
    verificationStatus: toVerificationStatus(row.verification_status),
    createdAt: row.created_at,
    createdBy,
  };
}

export async function togglePlaceLike(placeId: string, currentlyLiked: boolean): Promise<boolean> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  if (currentlyLiked) {
    const { error } = await supabase
      .from('likes')
      .delete()
      .eq('user_id', user.id)
      .eq('target_type', 'place')
      .eq('target_id', placeId);
    if (error) throw new Error(error.message);
    return false;
  }

  const { error } = await supabase.from('likes').upsert(
    {
      user_id: user.id,
      target_type: 'place',
      target_id: placeId,
    },
    { onConflict: 'user_id,target_type,target_id' },
  );
  if (error) throw new Error(error.message);
  return true;
}

export async function toggleSavedPlace(placeId: string, currentlySaved: boolean): Promise<boolean> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  if (currentlySaved) {
    const { error } = await supabase
      .from('saved_places')
      .delete()
      .eq('user_id', user.id)
      .eq('place_id', placeId);
    if (error) throw new Error(error.message);
    return false;
  }

  const { error } = await supabase.from('saved_places').insert({
    user_id: user.id,
    place_id: placeId,
  });
  if (error) throw new Error(error.message);
  return true;
}

export async function deleteOwnedPlace(placeId: string): Promise<void> {
  const supabase = getMobileSupabaseClient();
  const { error } = await supabase.from('places').delete().eq('id', placeId);
  if (error) throw new Error(error.message);
}

export async function submitPlaceReport(
  placeId: string,
  reason = 'other',
  details?: string,
): Promise<void> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  const { error } = await supabase.rpc('submit_or_update_report', {
    p_target_type: 'place',
    p_target_id: placeId,
    p_reason: reason,
    p_details: details?.trim() || null,
  });
  if (error) {
    if (error.code === '23505' || error.message?.includes('reports_active_dedupe')) {
      throw new Error('report_duplicate');
    }
    throw new Error(error.message);
  }
}
