import type { ISODateString, UUID } from './common.js';
import type { Coordinates } from './geo.js';

export type PlaceStatus = 'draft' | 'published' | 'archived' | 'hidden';
export type ModerationStatus = 'pending' | 'approved' | 'flagged' | 'rejected';
export type PlaceVerificationStatus = 'unverified' | 'verified' | 'needs_review';

export type Place = {
  id: UUID;
  slug: string;
  name: string;
  description: string | null;
  coordinates: Coordinates;
  addressLine: string | null;
  locality: string | null;
  region: string | null;
  countryCode: string | null;
  status: PlaceStatus;
  moderationStatus: ModerationStatus;
  /** Independent of moderation — community/admin confirmation of real-world details. */
  verificationStatus: PlaceVerificationStatus;
  lastVerifiedAt: ISODateString | null;
  verifiedBy: UUID | null;
  createdBy: UUID;
  /** Who last modified core place fields; null until a meaningful edit. */
  updatedBy: UUID | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
};

export type PlaceSummary = Pick<
  Place,
  | 'id'
  | 'slug'
  | 'name'
  | 'coordinates'
  | 'locality'
  | 'region'
  | 'countryCode'
  | 'status'
> & {
  /** Street / formatted address when known — preferred over locality-only lines. */
  addressLine?: string | null;
  primaryCategorySlug: string | null;
  coverMediaUrl: string | null;
  verificationStatus?: PlaceVerificationStatus | null;
};

export type Category = {
  id: UUID;
  slug: string;
  name: string;
  description: string | null;
  parentId: UUID | null;
};
