import { createClient } from '@/lib/supabase/client';
import { followListQueryColumns, toPublicUserSummary } from '@/lib/social/follow-helpers';
import type { FollowListKind, PublicUserSummary } from '@/lib/social/types';

export { followListQueryColumns, toPublicUserSummary } from '@/lib/social/follow-helpers';

function toSummary(row: Parameters<typeof toPublicUserSummary>[0]): PublicUserSummary | null {
  return toPublicUserSummary(row);
}

export async function followUser(userId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc('follow_user', { target_user_id: userId });
  if (error) throw new Error(error.message || 'Failed to follow');
}

export async function unfollowUser(userId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc('unfollow_user', { target_user_id: userId });
  if (error) throw new Error(error.message || 'Failed to unfollow');
}

export async function isFollowingUser(userId: string): Promise<boolean> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase
    .from('user_follows')
    .select('id')
    .eq('follower_id', user.id)
    .eq('following_id', userId)
    .maybeSingle();
  return Boolean(data);
}

/** Which of `userIds` the current viewer already follows. */
export async function listViewerFollowingAmong(userIds: string[]): Promise<Set<string>> {
  const unique = [...new Set(userIds.filter(Boolean))];
  if (unique.length === 0) return new Set();
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Set();
  const { data, error } = await supabase
    .from('user_follows')
    .select('following_id')
    .eq('follower_id', user.id)
    .in('following_id', unique);
  if (error) throw new Error(error.message || 'Failed to load follow state');
  return new Set((data ?? []).map((row) => row.following_id as string));
}

export async function getFollowCounts(userId: string): Promise<{
  followers: number;
  following: number;
}> {
  const supabase = createClient();
  const [{ count: followers }, { count: following }] = await Promise.all([
    supabase
      .from('user_follows')
      .select('*', { count: 'exact', head: true })
      .eq('following_id', userId),
    supabase
      .from('user_follows')
      .select('*', { count: 'exact', head: true })
      .eq('follower_id', userId),
  ]);
  return { followers: followers ?? 0, following: following ?? 0 };
}

export async function listFollowUsers(params: {
  userId: string;
  kind: FollowListKind;
  query?: string;
  limit?: number;
  offset?: number;
}): Promise<{ users: PublicUserSummary[]; total: number }> {
  const supabase = createClient();
  const limit = Math.min(Math.max(params.limit ?? 24, 1), 48);
  const offset = Math.max(params.offset ?? 0, 0);
  const q = params.query?.trim().toLowerCase() ?? '';

  const { edgeColumn: column, filterColumn: filterCol } = followListQueryColumns(params.kind);

  const { data: edges, count, error } = await supabase
    .from('user_follows')
    .select(`${column}`, { count: 'exact' })
    .eq(filterCol, params.userId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw new Error(error.message || 'Failed to load list');

  const ids = (edges ?? [])
    .map((row) => row[column as keyof typeof row] as string | undefined)
    .filter((id): id is string => Boolean(id));

  if (ids.length === 0) return { users: [], total: count ?? 0 };

  let profileQuery = supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url, bio')
    .in('id', ids);

  if (q) {
    profileQuery = profileQuery.or(
      `username.ilike.%${q}%,display_name.ilike.%${q}%`,
    );
  }

  const { data: profiles } = await profileQuery;
  const byId = new Map(
    (profiles ?? [])
      .map((row) => toSummary(row as Parameters<typeof toSummary>[0]))
      .filter((u): u is PublicUserSummary => Boolean(u))
      .map((u) => [u.id, u]),
  );

  const users = ids.map((id) => byId.get(id)).filter((u): u is PublicUserSummary => Boolean(u));
  return { users, total: count ?? users.length };
}

export async function listSuggestedPeople(limit = 8): Promise<
  Array<PublicUserSummary & { placesCount: number }>
> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc('suggested_people', {
    limit_count: limit,
  });
  if (error) throw new Error(error.message || 'Failed to load suggestions');
  return (data ?? []).map(
    (row: {
      id: string;
      username: string;
      display_name: string;
      avatar_url: string | null;
      bio: string | null;
      places_count: number | string;
    }) => ({
      id: row.id,
      username: row.username,
      displayName: row.display_name,
      avatarUrl: row.avatar_url,
      bio: row.bio,
      placesCount: Number(row.places_count) || 0,
    }),
  );
}
