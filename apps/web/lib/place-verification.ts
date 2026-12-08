export type PlaceVerificationStatus = 'unverified' | 'verified' | 'needs_review';

export type PlaceVerificationAction = 'verify' | 'revoke' | 'reverify' | 'needs_review';

export function isPlaceVerificationStatus(value: unknown): value is PlaceVerificationStatus {
  return value === 'unverified' || value === 'verified' || value === 'needs_review';
}

export function verificationLabelKey(status: PlaceVerificationStatus): string {
  if (status === 'verified') return 'places:verificationVerified';
  if (status === 'needs_review') return 'places:verificationNeedsReview';
  return 'places:verificationUnverified';
}

/** Format a compact “Verified · Mar 2026” style line. */
export function formatVerifiedAt(iso: string | null | undefined, locale = 'en'): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric' }).format(date);
}
