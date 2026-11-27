import type { ISODateString, UUID } from './common.js';

export type MediaKind = 'image' | 'video';
export type MediaOwnerType = 'user' | 'place' | 'post';

/**
 * Media metadata stored in Supabase.
 * Binary assets live in Cloudinary; this record links ownership and delivery IDs.
 */
export type Media = {
  id: UUID;
  ownerType: MediaOwnerType;
  ownerId: UUID;
  kind: MediaKind;
  cloudinaryPublicId: string;
  url: string;
  width: number | null;
  height: number | null;
  mimeType: string | null;
  bytes: number | null;
  altText: string | null;
  sortOrder: number;
  createdBy: UUID;
  createdAt: ISODateString;
};
