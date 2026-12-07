import type { ISODateString, UUID } from './common.js';

export type Profile = {
  id: UUID;
  username: string;
  displayName: string | null;
  bio: string | null;
  avatarUrl: string | null;
  coverImageUrl: string | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
};
