import { createClient } from '@/lib/supabase/client';
import { toPublicUserSummary } from '@/lib/social/follows';
import type { PublicUserSummary } from '@/lib/social/types';

/**
 * People the viewer follows who also follow `profileUserId` (Instagram-style mutual line).
 */
export async function getMutualFollowersSummary(
  profileUserId: string,
  sampleLimit = 3,
): Promise<{ count: number; users: PublicUserSummary[] }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || user.id === profileUserId) {
    return { count: 0, users: [] };
  }

  const { data: profileFollowers, error: followersError } = await supabase
    .from('user_follows')
    .select('follower_id')
    .eq('following_id', profileUserId);

  if (followersError) throw new Error(followersError.message || 'Failed to load mutuals');

  const followerIds = (profileFollowers ?? [])
    .map((row) => row.follower_id as string)
    .filter(Boolean);

  if (followerIds.length === 0) return { count: 0, users: [] };

  const { data: viewerFollowing, error: followingError } = await supabase
    .from('user_follows')
    .select('following_id')
    .eq('follower_id', user.id)
    .in('following_id', followerIds);

  if (followingError) throw new Error(followingError.message || 'Failed to load mutuals');

  const mutualIds = (viewerFollowing ?? [])
    .map((row) => row.following_id as string)
    .filter(Boolean);

  const count = mutualIds.length;
  if (count === 0) return { count: 0, users: [] };

  const sampleIds = mutualIds.slice(0, sampleLimit);
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url, bio')
    .in('id', sampleIds);

  const byId = new Map(
    (profiles ?? [])
      .map((row) => toPublicUserSummary(row as Parameters<typeof toPublicUserSummary>[0]))
      .filter((u): u is PublicUserSummary => Boolean(u))
      .map((u) => [u.id, u]),
  );

  const users = sampleIds.map((id) => byId.get(id)).filter((u): u is PublicUserSummary => Boolean(u));
  return { count, users };
}