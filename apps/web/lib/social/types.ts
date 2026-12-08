export type PublicUserSummary = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  coverImageUrl?: string | null;
  bio?: string | null;
};

export type PublicProfile = PublicUserSummary & {
  createdAt: string | null;
  placesCount: number;
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  isFollower: boolean;
  isOwnProfile: boolean;
  isBlockedByMe: boolean;
};

export type FollowListKind = 'followers' | 'following';

export type ActivityFeedItem = {
  id: string;
  actorId: string;
  eventType: 'place_created' | 'post_created' | 'collection_published';
  entityType: 'place' | 'post' | 'collection';
  entityId: string;
  placeId: string | null;
  createdAt: string;
  actor: PublicUserSummary;
  place: {
    slug: string;
    name: string;
    locality: string | null;
    region: string | null;
    countryCode: string | null;
    coverUrl: string | null;
  } | null;
  collectionTitle?: string | null;
};

export type NotificationType =
  | 'new_follower'
  | 'followed_place'
  | 'followed_contribution'
  | 'contribution_liked'
  | 'contribution_commented'
  | 'place_contribution'
  | 'report_reviewed_action'
  | 'report_reviewed_no_action'
  | 'report_closed'
  | 'report_resolved'
  | 'report_dismissed'
  | 'content_hidden'
  | 'content_removed'
  | 'content_restored'
  | 'place_suggestion_received'
  | 'place_suggestion_approved'
  | 'place_suggestion_rejected'
  | 'place_suggestion_applied'
  | 'place_suggestion_declined'
  | 'place_suggestion_conflict'
  | 'place_suggestion_admin_review'
  | 'place_verified'
  | 'place_verification_revoked'
  | 'place_needs_review'
  | 'content_report_reviewed';

export type NotificationItem = {
  id: string;
  type: NotificationType;
  actor: PublicUserSummary | null;
  entityType: 'user' | 'place' | 'post' | 'comment' | 'report' | null;
  entityId: string | null;
  isRead: boolean;
  createdAt: string;
  /** Public-safe metadata only (admin message). Never reporter identity. */
  payload?: {
    message?: string;
    publicReason?: string;
    publicExplanation?: string;
    placeName?: string;
    placeSlug?: string;
    reviewPath?: string;
  };
};
