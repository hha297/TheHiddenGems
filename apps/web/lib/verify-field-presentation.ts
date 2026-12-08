/**
 * Presentation helpers for Verify Place UX.
 * Separates data availability from community verification status.
 */

import type { PlaceFieldVerificationStatus } from '@/lib/place-verification-policy';
import type {
  VerificationFieldKey,
  VerificationProfileField,
} from '@/lib/verification-profiles';

export type FieldDataAvailability = 'provided' | 'not_provided' | 'claim_only';

/** Fields that are confirmable claims without a stored place column. */
export const CLAIM_ONLY_FIELDS = new Set<VerificationFieldKey>([
  'existence',
  'operational',
  'accessible',
]);

/** Fields that can be contributed when missing (Section B). */
export const CONTRIBUTABLE_MISSING_FIELDS = new Set<VerificationFieldKey>([
  'name',
  'description',
  'address',
  'location',
  'opening_hours',
  'website',
  'contact',
  'access_point',
  'access_info',
  'trail_route',
  'trail_condition',
  'photos',
]);

export type PlaceValueSnapshot = {
  name?: string | null;
  description?: string | null;
  addressLine?: string | null;
  locality?: string | null;
  region?: string | null;
  countryCode?: string | null;
  coordinates?: { latitude: number; longitude: number } | null;
};

export function fieldDataAvailability(
  key: VerificationFieldKey,
  place: PlaceValueSnapshot,
): FieldDataAvailability {
  if (CLAIM_ONLY_FIELDS.has(key)) return 'claim_only';

  switch (key) {
    case 'name':
      return place.name?.trim() ? 'provided' : 'not_provided';
    case 'description':
      return place.description?.trim() ? 'provided' : 'not_provided';
    case 'address':
      return place.addressLine?.trim() ||
        place.locality?.trim() ||
        place.region?.trim() ||
        place.countryCode?.trim()
        ? 'provided'
        : 'not_provided';
    case 'location':
      return place.coordinates ? 'provided' : 'not_provided';
    default:
      // No dedicated place columns yet for hours/website/access/trail/photos.
      return 'not_provided';
  }
}

export type VerifyUiStatus =
  | 'not_verified'
  | 'community_verified'
  | 'needs_review'
  | 'not_provided';

export function verifyUiStatus(input: {
  availability: FieldDataAvailability;
  verificationStatus?: PlaceFieldVerificationStatus | null;
}): VerifyUiStatus {
  if (input.availability === 'not_provided') return 'not_provided';
  if (input.verificationStatus === 'verified') return 'community_verified';
  if (input.verificationStatus === 'needs_review') return 'needs_review';
  return 'not_verified';
}

export const VERIFY_UI_STATUS_I18N: Record<VerifyUiStatus, string> = {
  not_verified: 'verifyStatusNotVerified',
  community_verified: 'verifyStatusCommunityVerified',
  needs_review: 'verifyStatusNeedsReview',
  not_provided: 'verifyStatusNotProvided',
};

export const VERIFY_QUESTION_I18N: Partial<Record<VerificationFieldKey, string>> = {
  existence: 'verifyQuestionExists',
  name: 'verifyQuestionName',
  location: 'verifyQuestionLocation',
  address: 'verifyQuestionAddress',
  description: 'verifyQuestionDescription',
  accessible: 'verifyQuestionAccessible',
  operational: 'verifyQuestionOperational',
  opening_hours: 'verifyQuestionHours',
  website: 'verifyQuestionWebsite',
  contact: 'verifyQuestionContact',
  access_point: 'verifyQuestionAccessPoint',
  access_info: 'verifyQuestionAccessInfo',
  trail_route: 'verifyQuestionTrailRoute',
  trail_condition: 'verifyQuestionTrailCondition',
};

export const VERIFY_CORRECT_ACTION_I18N: Partial<Record<VerificationFieldKey, string>> = {
  existence: 'verifyActionExists',
  accessible: 'verifyActionAccessible',
  operational: 'verifyActionOperational',
};

export const VERIFY_SUGGEST_ACTION_I18N: Partial<Record<VerificationFieldKey, string>> = {
  existence: 'verifyActionReportMissing',
  location: 'verifyActionSuggestLocation',
  description: 'verifyActionSuggestDescription',
  accessible: 'verifyActionReportAccess',
  operational: 'verifyActionReportClosed',
};

export const VERIFY_ADD_ACTION_I18N: Partial<Record<VerificationFieldKey, string>> = {
  description: 'verifyAddDescription',
  opening_hours: 'verifyAddOpeningHours',
  website: 'verifyAddWebsite',
  contact: 'verifyAddContact',
  access_point: 'verifyAddAccessPoint',
  access_info: 'verifyAddAccessInfo',
  location: 'verifyAddLocation',
  name: 'verifyAddName',
  address: 'verifyAddAddress',
  trail_route: 'verifyAddTrailRoute',
  trail_condition: 'verifyAddTrailCondition',
};

export function splitProfileFields(
  fields: readonly VerificationProfileField[],
  place: PlaceValueSnapshot,
): {
  confirmable: VerificationProfileField[];
  missing: VerificationProfileField[];
} {
  const confirmable: VerificationProfileField[] = [];
  const missing: VerificationProfileField[] = [];

  for (const field of fields) {
    const availability = fieldDataAvailability(field.key, place);
    if (availability === 'provided' || availability === 'claim_only') {
      confirmable.push(field);
    } else if (CONTRIBUTABLE_MISSING_FIELDS.has(field.key)) {
      missing.push(field);
    }
  }

  return { confirmable, missing };
}
