import {
  getPlaceTypeBySlug,
  type PlaceTypeSlug,
} from '@hiddengems/categories';

/**
 * Reusable verification profiles — Category → Place Type → Profile → fields.
 * Config lives in code so profiles stay reviewable; DB stores contributions by field_key.
 */

export const VERIFICATION_FIELD_KEYS = [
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
] as const;

export type VerificationFieldKey = (typeof VERIFICATION_FIELD_KEYS)[number];

export type VerificationProfileId =
  | 'natural'
  | 'business'
  | 'attraction'
  | 'trail'
  | 'generic';

export type VerificationProfileField = {
  key: VerificationFieldKey;
  required: boolean;
  /** i18n key under places: for confirm claim */
  claimKey: string;
  /** i18n key for issue option title */
  issueKey: string;
  /** i18n key for issue option hint */
  issueHintKey: string;
  freshnessDays: number;
};

export type VerificationProfile = {
  id: VerificationProfileId;
  /** Badge label i18n key */
  badgeKey: string;
  fields: readonly VerificationProfileField[];
};

const NATURAL_FIELDS: readonly VerificationProfileField[] = [
  {
    key: 'existence',
    required: true,
    claimKey: 'verifyClaimExists',
    issueKey: 'verifyIssueDoesNotExist',
    issueHintKey: 'verifyIssueDoesNotExistHint',
    freshnessDays: 365,
  },
  {
    key: 'location',
    required: true,
    claimKey: 'verifyClaimLocation',
    issueKey: 'verifyIssueLocation',
    issueHintKey: 'verifyIssueLocationHint',
    freshnessDays: 365,
  },
  {
    key: 'access_point',
    required: false,
    claimKey: 'verifyClaimAccessPoint',
    issueKey: 'verifyIssueAccessPoint',
    issueHintKey: 'verifyIssueAccessPointHint',
    freshnessDays: 180,
  },
  {
    key: 'access_info',
    required: false,
    claimKey: 'verifyClaimAccessInfo',
    issueKey: 'verifyIssueAccessInfo',
    issueHintKey: 'verifyIssueAccessInfoHint',
    freshnessDays: 180,
  },
  {
    key: 'accessible',
    required: false,
    claimKey: 'verifyClaimAccessible',
    issueKey: 'verifyIssueInaccessible',
    issueHintKey: 'verifyIssueInaccessibleHint',
    freshnessDays: 90,
  },
];

const BUSINESS_FIELDS: readonly VerificationProfileField[] = [
  {
    key: 'existence',
    required: true,
    claimKey: 'verifyClaimBusinessExists',
    issueKey: 'verifyIssueDoesNotExist',
    issueHintKey: 'verifyIssueDoesNotExistHint',
    freshnessDays: 365,
  },
  {
    key: 'name',
    required: true,
    claimKey: 'verifyClaimName',
    issueKey: 'verifyIssueName',
    issueHintKey: 'verifyIssueNameHint',
    freshnessDays: 180,
  },
  {
    key: 'location',
    required: true,
    claimKey: 'verifyClaimLocation',
    issueKey: 'verifyIssueLocation',
    issueHintKey: 'verifyIssueLocationHint',
    freshnessDays: 365,
  },
  {
    key: 'operational',
    required: true,
    claimKey: 'verifyClaimOperational',
    issueKey: 'verifyFieldClosed',
    issueHintKey: 'verifyClosedHint',
    freshnessDays: 90,
  },
  {
    key: 'address',
    required: false,
    claimKey: 'verifyClaimAddress',
    issueKey: 'verifyIssueAddress',
    issueHintKey: 'verifyIssueAddressHint',
    freshnessDays: 365,
  },
  {
    key: 'opening_hours',
    required: false,
    claimKey: 'verifyClaimHours',
    issueKey: 'verifyFieldOpeningHours',
    issueHintKey: 'verifyIssueHoursHint',
    freshnessDays: 60,
  },
  {
    key: 'website',
    required: false,
    claimKey: 'verifyClaimWebsite',
    issueKey: 'verifyFieldWebsite',
    issueHintKey: 'verifyIssueWebsiteHint',
    freshnessDays: 180,
  },
  {
    key: 'contact',
    required: false,
    claimKey: 'verifyClaimContact',
    issueKey: 'verifyFieldContact',
    issueHintKey: 'verifyIssueContactHint',
    freshnessDays: 180,
  },
];

const ATTRACTION_FIELDS: readonly VerificationProfileField[] = [
  {
    key: 'existence',
    required: true,
    claimKey: 'verifyClaimExists',
    issueKey: 'verifyIssueDoesNotExist',
    issueHintKey: 'verifyIssueDoesNotExistHint',
    freshnessDays: 365,
  },
  {
    key: 'name',
    required: true,
    claimKey: 'verifyClaimName',
    issueKey: 'verifyIssueName',
    issueHintKey: 'verifyIssueNameHint',
    freshnessDays: 180,
  },
  {
    key: 'location',
    required: true,
    claimKey: 'verifyClaimLocation',
    issueKey: 'verifyIssueLocation',
    issueHintKey: 'verifyIssueLocationHint',
    freshnessDays: 365,
  },
  {
    key: 'description',
    required: false,
    claimKey: 'verifyClaimDescription',
    issueKey: 'verifyIssueDescription',
    issueHintKey: 'verifyIssueDescriptionHint',
    freshnessDays: 180,
  },
  {
    key: 'accessible',
    required: false,
    claimKey: 'verifyClaimAccessible',
    issueKey: 'verifyIssueInaccessible',
    issueHintKey: 'verifyIssueInaccessibleHint',
    freshnessDays: 90,
  },
];

const TRAIL_FIELDS: readonly VerificationProfileField[] = [
  {
    key: 'existence',
    required: true,
    claimKey: 'verifyClaimTrailExists',
    issueKey: 'verifyIssueDoesNotExist',
    issueHintKey: 'verifyIssueDoesNotExistHint',
    freshnessDays: 365,
  },
  {
    key: 'location',
    required: true,
    claimKey: 'verifyClaimLocation',
    issueKey: 'verifyIssueLocation',
    issueHintKey: 'verifyIssueLocationHint',
    freshnessDays: 365,
  },
  {
    key: 'trail_route',
    required: false,
    claimKey: 'verifyClaimTrailRoute',
    issueKey: 'verifyIssueTrailRoute',
    issueHintKey: 'verifyIssueTrailRouteHint',
    freshnessDays: 180,
  },
  {
    key: 'access_point',
    required: false,
    claimKey: 'verifyClaimAccessPoint',
    issueKey: 'verifyIssueAccessPoint',
    issueHintKey: 'verifyIssueAccessPointHint',
    freshnessDays: 180,
  },
  {
    key: 'accessible',
    required: false,
    claimKey: 'verifyClaimAccessible',
    issueKey: 'verifyIssueInaccessible',
    issueHintKey: 'verifyIssueInaccessibleHint',
    freshnessDays: 90,
  },
  {
    key: 'trail_condition',
    required: false,
    claimKey: 'verifyClaimTrailCondition',
    issueKey: 'verifyIssueTrailCondition',
    issueHintKey: 'verifyIssueTrailConditionHint',
    freshnessDays: 60,
  },
];

const GENERIC_FIELDS: readonly VerificationProfileField[] = [
  {
    key: 'existence',
    required: true,
    claimKey: 'verifyClaimExists',
    issueKey: 'verifyIssueDoesNotExist',
    issueHintKey: 'verifyIssueDoesNotExistHint',
    freshnessDays: 365,
  },
  {
    key: 'location',
    required: true,
    claimKey: 'verifyClaimLocation',
    issueKey: 'verifyIssueLocation',
    issueHintKey: 'verifyIssueLocationHint',
    freshnessDays: 365,
  },
  {
    key: 'name',
    required: false,
    claimKey: 'verifyClaimName',
    issueKey: 'verifyIssueName',
    issueHintKey: 'verifyIssueNameHint',
    freshnessDays: 180,
  },
  {
    key: 'description',
    required: false,
    claimKey: 'verifyClaimDescription',
    issueKey: 'verifyIssueDescription',
    issueHintKey: 'verifyIssueDescriptionHint',
    freshnessDays: 180,
  },
];

export const VERIFICATION_PROFILES: Record<VerificationProfileId, VerificationProfile> = {
  natural: { id: 'natural', badgeKey: 'verifyProfileNatural', fields: NATURAL_FIELDS },
  business: { id: 'business', badgeKey: 'verifyProfileBusiness', fields: BUSINESS_FIELDS },
  attraction: { id: 'attraction', badgeKey: 'verifyProfileAttraction', fields: ATTRACTION_FIELDS },
  trail: { id: 'trail', badgeKey: 'verifyProfileTrail', fields: TRAIL_FIELDS },
  generic: { id: 'generic', badgeKey: 'verifyProfileGeneric', fields: GENERIC_FIELDS },
};

const PLACE_TYPE_PROFILE: Record<PlaceTypeSlug, VerificationProfileId> = {
  natural_feature: 'natural',
  natural_area: 'natural',
  water_feature: 'natural',
  outdoor_recreation: 'trail',
  trail_route: 'trail',
  viewpoint: 'natural',
  park_garden: 'natural',
  protected_area: 'trail',
  building: 'attraction',
  historic_site: 'attraction',
  monument_memorial: 'attraction',
  cultural_venue: 'attraction',
  arts_venue: 'attraction',
  entertainment_venue: 'attraction',
  food_drink_venue: 'business',
  accommodation: 'business',
  retail_store: 'business',
  market: 'business',
  shopping_centre: 'business',
  wellness_facility: 'business',
  sports_facility: 'business',
  public_facility: 'generic',
  service_facility: 'business',
  educational_facility: 'generic',
  workspace: 'generic',
  residential_property: 'generic',
  event_venue: 'attraction',
  transport_facility: 'generic',
  other: 'generic',
};

export function isVerificationFieldKey(value: unknown): value is VerificationFieldKey {
  return (
    typeof value === 'string' &&
    (VERIFICATION_FIELD_KEYS as readonly string[]).includes(value)
  );
}

export function profileIdForPlaceType(
  placeType: string | null | undefined,
): VerificationProfileId {
  if (!placeType || !(placeType in PLACE_TYPE_PROFILE)) return 'generic';
  return PLACE_TYPE_PROFILE[placeType as PlaceTypeSlug];
}

export function verificationProfileForPlace(input: {
  placeType?: string | null;
  categorySlug?: string | null;
}): VerificationProfile {
  // If type missing, lightly bias from category without inventing a type.
  if (!input.placeType) {
    if (input.categorySlug === 'nature') return VERIFICATION_PROFILES.natural;
    if (input.categorySlug === 'food-drink' || input.categorySlug === 'shops') {
      return VERIFICATION_PROFILES.business;
    }
    if (input.categorySlug === 'attractions' || input.categorySlug === 'arts-culture') {
      return VERIFICATION_PROFILES.attraction;
    }
    return VERIFICATION_PROFILES.generic;
  }
  return VERIFICATION_PROFILES[profileIdForPlaceType(input.placeType)];
}

export function requiredFieldsForProfile(profile: VerificationProfile): VerificationFieldKey[] {
  return profile.fields.filter((f) => f.required).map((f) => f.key);
}

export function applicableFieldsForProfile(profile: VerificationProfile): VerificationFieldKey[] {
  return profile.fields.map((f) => f.key);
}

export function profileBadgeLabelKey(placeType: string | null | undefined): string {
  const type = getPlaceTypeBySlug(placeType ?? null);
  if (type) return `placeTypes:${type.labelKey}`;
  return 'places:verifyProfileGeneric';
}
