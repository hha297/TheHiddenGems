import type { PlaceCardData } from '@/components/place/PlaceCard';
import { createClient } from '@/lib/supabase/client';
import type { PublicProfile } from '@/lib/social/types';

export async function fetchPublicProfileByUsername(
  username: string,
): Promise<PublicProfile | null> {
  const supabase = createClient();
  const normalized = username.trim().toLowerCase();
  if (!normalized) return null;

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url, bio, created_at')
    .eq('username', normalized)
    .maybeSingle();

  if (error || !profile) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const viewerId = user?.id ?? null;
  const isOwnProfile = Boolean(viewerId && viewerId === profile.id);

  const [
    { count: placesCount },
    { count: followersCount },
    { count: followingCount },
    followingState,
    followerState,
    blockedState,
  ] = await Promise.all([
    supabase
      .from('places')
      .select('*', { count: 'exact', head: true })
      .eq('created_by', profile.id)
      .eq('status', 'published')
      .eq('moderation_status', 'approved'),
    supabase
      .from('user_follows')
      .select('*', { count: 'exact', head: true })
      .eq('following_id', profile.id),
    supabase
      .from('user_follows')
      .select('*', { count: 'exact', head: true })
      .eq('follower_id', profile.id),
    viewerId && !isOwnProfile
      ? supabase
          .from('user_follows')
          .select('id')
          .eq('follower_id', viewerId)
          .eq('following_id', profile.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    viewerId && !isOwnProfile
      ? supabase
          .from('user_follows')
          .select('id')
          .eq('follower_id', profile.id)
          .eq('following_id', viewerId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    viewerId && !isOwnProfile
      ? supabase
          .from('user_blocks')
          .select('id')
          .eq('blocker_id', viewerId)
          .eq('blocked_id', profile.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const usernameValue = (profile.username as string).trim();
  return {
    id: profile.id as string,
    username: usernameValue,
    displayName: (profile.display_name as string | null)?.trim() || usernameValue,
    avatarUrl: (profile.avatar_url as string | null)?.trim() || null,
    bio: (profile.bio as string | null)?.trim() || null,
    createdAt: (profile.created_at as string | null) ?? null,
    placesCount: placesCount ?? 0,
    followersCount: followersCount ?? 0,
    followingCount: followingCount ?? 0,
    isFollowing: Boolean(followingState.data),
    isFollower: Boolean(followerState.data),
    isOwnProfile,
    isBlockedByMe: Boolean(blockedState.data),
  };
}

export async function fetchPublicPlacesForUser(
  userId: string,
  options?: { limit?: number; offset?: number },
): Promise<{ places: PlaceCardData[]; total: number }> {
  const supabase = createClient();
  const limit = Math.min(Math.max(options?.limit ?? 12, 1), 48);
  const offset = Math.max(options?.offset ?? 0, 0);

  const { data, count, error } = await supabase
    .from('places')
    .select('id, slug, name, locality, region, country_code, created_at', {
      count: 'exact',
    })
    .eq('created_by', userId)
    .eq('status', 'published')
    .eq('moderation_status', 'approved')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw new Error(error.message || 'Failed to load places');
  const rows = data ?? [];
  if (rows.length === 0) return { places: [], total: count ?? 0 };

  const ids = rows.map((row) => row.id as string);
  const [{ data: cats }, { data: covers }, { data: likeRows }] = await Promise.all([
    supabase.from('place_categories').select('place_id, categories(slug)').in('place_id', ids),
    supabase
      .from('media')
      .select('owner_id, url, sort_order')
      .eq('owner_type', 'place')
      .eq('kind', 'image')
      .in('owner_id', ids)
      .order('sort_order', { ascending: true }),
    supabase.from('likes').select('target_id').eq('target_type', 'place').in('target_id', ids),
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

  const places: PlaceCardData[] = rows.map((row) => ({
    id: row.id as string,
    slug: row.slug as string,
    name: row.name as string,
    locality: (row.locality as string | null) ?? null,
    region: (row.region as string | null) ?? null,
    countryCode: (row.country_code as string | null) ?? null,
    primaryCategorySlug: catByPlace.get(row.id as string) ?? null,
    coverMediaUrl: coverByPlace.get(row.id as string) ?? null,
    createdAt: (row.created_at as string | null) ?? null,
    likeCount: likeCountByPlace.get(row.id as string) ?? 0,
  }));

  return { places, total: count ?? places.length };
}
