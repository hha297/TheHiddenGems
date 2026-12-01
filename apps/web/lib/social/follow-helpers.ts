import type { FollowListKind, PublicUserSummary } from '@/lib/social/types';

export function followListQueryColumns(kind: FollowListKind): {
  edgeColumn: 'follower_id' | 'following_id';
  filterColumn: 'follower_id' | 'following_id';
} {
  return kind === 'followers'
    ? { edgeColumn: 'follower_id', filterColumn: 'following_id' }
    : { edgeColumn: 'following_id', filterColumn: 'follower_id' };
}

export function toPublicUserSummary(row: {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  bio?: string | null;
}): PublicUserSummary | null {
  const username = row.username?.trim();
  if (!username) return null;
  return {
    id: row.id,
    username,
    displayName: row.display_name?.trim() || username,
    avatarUrl: row.avatar_url?.trim() || null,
    bio: row.bio?.trim() || null,
  };
}