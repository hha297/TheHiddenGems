'use client';

import { FollowButton } from '@/components/social/FollowButton';
import { UserIdentity } from '@/components/social/UserIdentity';
import type { PublicUserSummary } from '@/lib/social/types';

type UserListItemProps = {
  user: PublicUserSummary;
  initialFollowing?: boolean;
  showFollow?: boolean;
  onFollowChange?: (following: boolean) => void;
};

export function UserListItem({
  user,
  initialFollowing = false,
  showFollow = true,
  onFollowChange,
}: UserListItemProps) {
  return (
    <div className="flex items-center gap-3 py-3">
      <UserIdentity
        className="min-w-0 flex-1"
        username={user.username}
        displayName={user.displayName}
        avatarUrl={user.avatarUrl}
        subtitle={user.bio ? user.bio : `@${user.username}`}
        size="md"
      />
      {showFollow ? (
        <FollowButton
          userId={user.id}
          initialFollowing={initialFollowing}
          compact
          onChange={onFollowChange}
        />
      ) : null}
    </div>
  );
}
