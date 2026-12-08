/**
 * Central verification policy — thresholds + profile-driven applicable/required fields.
 */

import {
  applicableFieldsForProfile,
  requiredFieldsForProfile,
  verificationProfileForPlace,
  type VerificationFieldKey,
  type VerificationProfile,
} from '@/lib/verification-profiles';

export type PlaceFieldKey = VerificationFieldKey;
export type PlaceFieldVerificationStatus = 'unverified' | 'verified' | 'needs_review';
export type FieldConfirmationStance = 'confirm' | 'disagree';

export const COMMUNITY_CONFIRMATION_THRESHOLD = 5;
export const OUTDATED_REPORT_THRESHOLD = 3;

/**
 * Rolling window for distinct outdated reporters (C3).
 * 90 days ≈ seasonal visitor cadence without letting ancient reports keep Needs Review alive.
 * Mirrored in SQL as `outdated_report_window_interval()` = interval '90 days'.
 */
export const OUTDATED_REPORT_WINDOW_DAYS = 90;

export const OUTDATED_REASON_FIELD: Record<string, PlaceFieldKey | null> = {
  outdated_closed: 'operational',
  outdated_address: 'address',
  outdated_location: 'location',
  outdated_description: 'description',
  outdated_category: 'category',
  outdated_other: null,
};

export function isPlaceFieldKey(value: unknown): value is PlaceFieldKey {
  return (
    typeof value === 'string' &&
    (
      [
        'existence',
        'name',
        'address',
        'location',
        'access_point',
        'access_info',
        'accessible',
        'opening_hours',
        'website',
        'contact',
        'description',
        'category',
        'operational',
        'trail_route',
        'trail_condition',
        'photos',
      ] as string[]
    ).includes(value)
  );
}

export type PlaceFieldApplicabilityInput = {
  name?: string | null;
  addressLine?: string | null;
  locality?: string | null;
  region?: string | null;
  countryCode?: string | null;
  hasCoordinates?: boolean;
  description?: string | null;
  categorySlug?: string | null;
  placeType?: string | null;
};

export function profileForPlace(place: PlaceFieldApplicabilityInput): VerificationProfile {
  return verificationProfileForPlace({
    placeType: place.placeType,
    categorySlug: place.categorySlug,
  });
}

/** Which fields participate for this place (from verification profile). */
export function applicableFieldsForPlace(
  place: PlaceFieldApplicabilityInput,
): PlaceFieldKey[] {
  return [...applicableFieldsForProfile(profileForPlace(place))];
}

/** Core fields that must be verified for overall place Verified. */
export function requiredFieldsForPlace(
  place: PlaceFieldApplicabilityInput,
): PlaceFieldKey[] {
  return [...requiredFieldsForProfile(profileForPlace(place))];
}

export const FIELD_FRESHNESS_DAYS: Record<PlaceFieldKey, number> = {
  existence: 365,
  name: 180,
  address: 365,
  location: 365,
  access_point: 180,
  access_info: 180,
  accessible: 90,
  opening_hours: 60,
  website: 180,
  contact: 180,
  description: 180,
  category: 180,
  operational: 90,
  trail_route: 180,
  trail_condition: 60,
  photos: 180,
};

export function freshnessCutoffIso(field: PlaceFieldKey, now = new Date()): string {
  const days = FIELD_FRESHNESS_DAYS[field] ?? 180;
  const ms = days * 24 * 60 * 60 * 1000;
  return new Date(now.getTime() - ms).toISOString();
}

export function evaluateFieldVerification(input: {
  eligibleConfirmCount: number;
  disagreeCount: number;
  openOutdatedReportCount: number;
  recentlyChanged: boolean;
  adminOverride?: PlaceFieldVerificationStatus | null;
}): PlaceFieldVerificationStatus {
  if (input.adminOverride === 'verified' || input.adminOverride === 'needs_review') {
    return input.adminOverride;
  }
  if (input.openOutdatedReportCount >= OUTDATED_REPORT_THRESHOLD) {
    return 'needs_review';
  }
  if (input.disagreeCount >= 2 && input.eligibleConfirmCount < COMMUNITY_CONFIRMATION_THRESHOLD) {
    return 'needs_review';
  }
  if (input.recentlyChanged) return 'unverified';
  if (input.eligibleConfirmCount >= COMMUNITY_CONFIRMATION_THRESHOLD) {
    return 'verified';
  }
  return 'unverified';
}

export function deriveOverallVerification(input: {
  requiredFieldStatuses: PlaceFieldVerificationStatus[];
}): PlaceFieldVerificationStatus {
  if (input.requiredFieldStatuses.length === 0) return 'unverified';
  if (input.requiredFieldStatuses.some((s) => s === 'needs_review')) {
    return 'needs_review';
  }
  if (input.requiredFieldStatuses.every((s) => s === 'verified')) {
    return 'verified';
  }
  return 'unverified';
}
