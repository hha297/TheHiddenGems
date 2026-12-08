import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/admin-access';
import { isPlaceFieldKey } from '@/lib/place-verification-policy';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

export type AdminVerificationQueueItem = {
  placeId: string;
  slug: string;
  name: string;
  overallStatus: string;
  lastVerifiedAt: string | null;
  locality: string | null;
  region: string | null;
  countryCode: string | null;
  riskScore: number;
  fields: Array<{
    fieldKey: string;
    status: string;
    eligibleConfirmCount: number;
    disagreeCount: number;
    lastConfirmedAt: string | null;
    lastChangedAt: string | null;
    adminOverride: string | null;
    adminOverrideNote: string | null;
  }>;
  openOutdatedReportCount: number;
  recentEventCount: number;
};

/**
 * Admin verification queue — prioritizes needs_review + conflict signals.
 */
export async function GET(request: Request) {
  const adminUser = await requireAdminUser();
  if (!adminUser.ok) {
    return NextResponse.json({ error: 'Forbidden' }, { status: adminUser.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Admin client not configured' }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const filter = searchParams.get('filter') ?? 'needs_review';
  const limit = Math.min(Number(searchParams.get('limit') ?? 50) || 50, 100);

  let placesQuery = admin
    .from('places')
    .select(
      'id, slug, name, verification_status, last_verified_at, locality, region, country_code',
    )
    .eq('status', 'published')
    .order('updated_at', { ascending: false })
    .limit(limit);

  if (filter === 'needs_review') {
    placesQuery = placesQuery.eq('verification_status', 'needs_review');
  } else if (filter === 'unverified') {
    placesQuery = placesQuery.eq('verification_status', 'unverified');
  } else if (filter === 'verified') {
    placesQuery = placesQuery.eq('verification_status', 'verified');
  }

  const { data: places, error: placesError } = await placesQuery;
  if (placesError) {
    console.error('[admin.field-verification] places', placesError.message);
    return NextResponse.json({ error: 'load_failed' }, { status: 500 });
  }

  const placeIds = (places ?? []).map((p) => p.id as string);
  if (placeIds.length === 0) {
    return NextResponse.json({ items: [] satisfies AdminVerificationQueueItem[] });
  }

  const [{ data: fields }, { data: reports }, { data: events }] = await Promise.all([
    admin
      .from('place_field_verification')
      .select(
        'place_id, field_key, status, eligible_confirm_count, disagree_count, last_confirmed_at, last_changed_at, admin_override, admin_override_note',
      )
      .in('place_id', placeIds),
    admin
      .from('reports')
      .select('target_id, reason, status')
      .eq('target_type', 'place')
      .in('target_id', placeIds)
      .in('status', ['open', 'reviewing'])
      .like('reason', 'outdated_%'),
    admin
      .from('place_verification_events')
      .select('place_id, created_at')
      .in('place_id', placeIds)
      .gte('created_at', new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString()),
  ]);

  const fieldsByPlace = new Map<string, NonNullable<typeof fields>>();
  for (const row of fields ?? []) {
    const pid = row.place_id as string;
    const list = fieldsByPlace.get(pid) ?? [];
    list.push(row);
    fieldsByPlace.set(pid, list);
  }

  const reportCountByPlace = new Map<string, number>();
  for (const row of reports ?? []) {
    const pid = row.target_id as string;
    reportCountByPlace.set(pid, (reportCountByPlace.get(pid) ?? 0) + 1);
  }

  const eventCountByPlace = new Map<string, number>();
  for (const row of events ?? []) {
    const pid = row.place_id as string;
    eventCountByPlace.set(pid, (eventCountByPlace.get(pid) ?? 0) + 1);
  }

  const items: AdminVerificationQueueItem[] = (places ?? []).map((place) => {
    const placeFields = fieldsByPlace.get(place.id as string) ?? [];
    const openOutdatedReportCount = reportCountByPlace.get(place.id as string) ?? 0;
    const recentEventCount = eventCountByPlace.get(place.id as string) ?? 0;
    const needsReviewFields = placeFields.filter((f) => f.status === 'needs_review').length;
    const disagreeHeavy = placeFields.filter((f) => (f.disagree_count ?? 0) >= 2).length;

    // Higher = more urgent for admin attention
    const riskScore =
      (place.verification_status === 'needs_review' ? 40 : 0) +
      needsReviewFields * 15 +
      openOutdatedReportCount * 10 +
      disagreeHeavy * 8 +
      Math.min(recentEventCount, 10);

    return {
      placeId: place.id as string,
      slug: place.slug as string,
      name: place.name as string,
      overallStatus: place.verification_status as string,
      lastVerifiedAt: (place.last_verified_at as string | null) ?? null,
      locality: (place.locality as string | null) ?? null,
      region: (place.region as string | null) ?? null,
      countryCode: (place.country_code as string | null) ?? null,
      riskScore,
      fields: placeFields.map((f) => ({
        fieldKey: f.field_key as string,
        status: f.status as string,
        eligibleConfirmCount: (f.eligible_confirm_count as number) ?? 0,
        disagreeCount: (f.disagree_count as number) ?? 0,
        lastConfirmedAt: (f.last_confirmed_at as string | null) ?? null,
        lastChangedAt: (f.last_changed_at as string | null) ?? null,
        adminOverride: (f.admin_override as string | null) ?? null,
        adminOverrideNote: (f.admin_override_note as string | null) ?? null,
      })),
      openOutdatedReportCount,
      recentEventCount,
    };
  });

  items.sort((a, b) => b.riskScore - a.riskScore || a.name.localeCompare(b.name));

  return NextResponse.json({ items });
}

/**
 * Admin field-level verify / revoke / needs_review.
 */
export async function POST(request: Request) {
  const adminUser = await requireAdminUser();
  if (!adminUser.ok) {
    return NextResponse.json({ error: 'Forbidden' }, { status: adminUser.status });
  }

  let body: {
    placeId?: string;
    fieldKey?: string;
    action?: string;
    note?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const placeId = body.placeId?.trim();
  const fieldKey = body.fieldKey?.trim();
  const action = body.action?.trim();
  if (
    !placeId ||
    !fieldKey ||
    !isPlaceFieldKey(fieldKey) ||
    (action !== 'verify' && action !== 'revoke' && action !== 'needs_review')
  ) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  // Use the authenticated user client so auth.uid() is available in the RPC.
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('admin_set_place_field_verification', {
    p_place_id: placeId,
    p_field_key: fieldKey,
    p_action: action,
    p_note: body.note?.trim() || null,
  });

  if (error) {
    const message = error.message || 'failed';
    if (message.includes('forbidden') || message.includes('unauthenticated')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    console.error('[admin.field-verification] rpc', message);
    return NextResponse.json({ error: 'update_failed' }, { status: 500 });
  }

  const admin = createAdminClient();
  if (admin) {
    await admin.from('moderation_audit_log').insert({
      actor_id: adminUser.userId,
      action: `place_field_verification_${action}`,
      target_type: 'place',
      target_id: placeId,
      public_reason: body.note?.trim() || null,
      metadata: { fieldKey, result: data },
    });
  }

  return NextResponse.json({ ok: true, result: data });
}
