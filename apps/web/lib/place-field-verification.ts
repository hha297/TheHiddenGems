import { createClient } from '@/lib/supabase/server';
import {
  applicableFieldsForPlace,
  COMMUNITY_CONFIRMATION_THRESHOLD,
  FIELD_FRESHNESS_DAYS,
  isPlaceFieldKey,
  requiredFieldsForPlace,
  type PlaceFieldKey,
  type PlaceFieldVerificationStatus,
} from '@/lib/place-verification-policy';

export type FieldVerificationPublic = {
  fieldKey: PlaceFieldKey;
  status: PlaceFieldVerificationStatus;
  eligibleConfirmCount: number;
  threshold: number;
  freshnessDays: number;
  lastConfirmedAt: string | null;
  required: boolean;
  myStance: 'confirm' | 'disagree' | null;
};

export type PlaceFieldVerificationSummary = {
  placeId: string;
  overallStatus: PlaceFieldVerificationStatus;
  lastVerifiedAt: string | null;
  fields: FieldVerificationPublic[];
  threshold: number;
};

type PlaceRow = {
  id: string;
  name: string;
  description: string | null;
  address_line: string | null;
  locality: string | null;
  region: string | null;
  country_code: string | null;
  place_type: string | null;
  verification_status: string;
  last_verified_at: string | null;
};

export async function loadPlaceFieldVerificationSummary(
  placeId: string,
  viewerId?: string | null,
): Promise<PlaceFieldVerificationSummary | null> {
  const supabase = await createClient();
  const { data: place, error } = await supabase
    .from('places')
    .select(
      'id, name, description, address_line, locality, region, country_code, place_type, verification_status, last_verified_at',
    )
    .eq('id', placeId)
    .maybeSingle();

  if (error || !place) return null;
  const row = place as PlaceRow;

  const { data: categoryRow } = await supabase
    .from('place_categories')
    .select('categories(slug)')
    .eq('place_id', placeId)
    .limit(1)
    .maybeSingle();
  const catRel = categoryRow?.categories as
    | { slug?: string }
    | { slug?: string }[]
    | null
    | undefined;
  const categorySlug = Array.isArray(catRel)
    ? (catRel[0]?.slug ?? null)
    : (catRel?.slug ?? null);

  const applicability = {
    name: row.name,
    addressLine: row.address_line,
    locality: row.locality,
    region: row.region,
    countryCode: row.country_code,
    hasCoordinates: true,
    description: row.description,
    categorySlug,
    placeType: row.place_type,
  };
  const applicable = applicableFieldsForPlace(applicability);
  const required = new Set(requiredFieldsForPlace(applicability));

  const { data: fieldRows } = await supabase
    .from('place_field_verification')
    .select(
      'field_key, status, eligible_confirm_count, last_confirmed_at',
    )
    .eq('place_id', placeId);

  const byKey = new Map(
    (fieldRows ?? []).map((r) => [
      r.field_key as string,
      r as {
        field_key: string;
        status: string;
        eligible_confirm_count: number;
        last_confirmed_at: string | null;
      },
    ]),
  );

  const myStances = new Map<string, 'confirm' | 'disagree'>();
  if (viewerId) {
    const { data: mine } = await supabase
      .from('place_field_confirmations')
      .select('field_key, stance')
      .eq('place_id', placeId)
      .eq('user_id', viewerId)
      .eq('is_active', true);
    for (const rowMine of mine ?? []) {
      if (rowMine.stance === 'confirm' || rowMine.stance === 'disagree') {
        myStances.set(rowMine.field_key as string, rowMine.stance);
      }
    }
  }

  const fields: FieldVerificationPublic[] = applicable.map((fieldKey) => {
    const existing = byKey.get(fieldKey);
    const status =
      existing?.status === 'verified' || existing?.status === 'needs_review'
        ? existing.status
        : 'unverified';
    return {
      fieldKey,
      status,
      eligibleConfirmCount: existing?.eligible_confirm_count ?? 0,
      threshold: COMMUNITY_CONFIRMATION_THRESHOLD,
      freshnessDays: FIELD_FRESHNESS_DAYS[fieldKey],
      lastConfirmedAt: existing?.last_confirmed_at ?? null,
      required: required.has(fieldKey),
      myStance: myStances.get(fieldKey) ?? null,
    };
  });

  const overall =
    row.verification_status === 'verified' ||
    row.verification_status === 'needs_review'
      ? row.verification_status
      : 'unverified';

  return {
    placeId: row.id,
    overallStatus: overall,
    lastVerifiedAt: row.last_verified_at,
    fields,
    threshold: COMMUNITY_CONFIRMATION_THRESHOLD,
  };
}

export async function submitFieldConfirmation(input: {
  placeId: string;
  fieldKey: string;
  stance: 'confirm' | 'disagree';
}): Promise<
  | { ok: true; fieldStatus: string }
  | { ok: false; error: string; status: number }
> {
  if (!isPlaceFieldKey(input.fieldKey)) {
    return { ok: false, error: 'invalid_field_key', status: 400 };
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('submit_place_field_confirmation', {
    p_place_id: input.placeId,
    p_field_key: input.fieldKey,
    p_stance: input.stance,
  });

  if (error) {
    const message = error.message || 'submit_failed';
    if (message.includes('unauthenticated')) {
      return { ok: false, error: 'unauthorized', status: 401 };
    }
    if (message.includes('owner_cannot_confirm')) {
      return { ok: false, error: 'owner_cannot_confirm', status: 400 };
    }
    if (message.includes('field_not_applicable')) {
      return { ok: false, error: 'field_not_applicable', status: 400 };
    }
    if (message.includes('place_not_eligible') || message.includes('place_not_found')) {
      return { ok: false, error: 'place_not_eligible', status: 400 };
    }
    if (message.includes('rate_limited')) {
      return { ok: false, error: 'rate_limited', status: 429 };
    }
    console.error('[field-verification] submit failed', message);
    return { ok: false, error: 'submit_failed', status: 500 };
  }

  const payload = data as { fieldStatus?: string } | null;
  return { ok: true, fieldStatus: payload?.fieldStatus ?? 'unverified' };
}
