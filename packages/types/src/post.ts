import type { ISODateString, UUID } from './common.js';

export type PostVisibility = 'public' | 'followers' | 'private';
export type PostStatus = 'draft' | 'published' | 'archived' | 'removed';

export type Post = {
  id: UUID;
  placeId: UUID;
  authorId: UUID;
  title: string | null;
  body: string | null;
  visibility: PostVisibility;
  status: PostStatus;
  moderationStatus: 'pending' | 'approved' | 'flagged' | 'rejected';
  createdAt: ISODateString;
  updatedAt: ISODateString;
};
