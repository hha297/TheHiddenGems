import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/admin-access';
import { notifyUser } from '@/lib/admin/notify';
import {
  isPlaceVerificationStatus,
  type PlaceVerificationAction,
  type PlaceVerificationStatus,
} from '@/lib/place-verification';
import { createAdminClient } from '@/lib/supabase/admin';

function nextStatus(
  action: PlaceVerificationAction,
  current: PlaceVerificationStatus,
): PlaceVerificationStatus | null {
  if (action === 'verify' || action === 'reverify') return 'verified';
  if (action === 'revoke') return 'unverified';
  if (action === 'needs_review') return 'needs_review';
  if (!isPlaceVerificationStatus(current)) return null;
  return null;
}

/**
 * Admin-only: verify / revoke / mark needs_review on a place.
 */
export async function POST(request: Request) {
  const adminUser = await requireAdminUser();
  if (!adminUser.ok) {
    return NextResponse.json({ error: 'Forbidden' }, { status: adminUser.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Admin client not configured' }, { status: 503 });
  }

  let body: { placeId?: string; action?: PlaceVerificationAction; note?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const placeId = body.placeId?.trim();
  const action = body.action;
  if (
    !placeId ||
    (action !== 'verify' &&
      action !== 'revoke' &&
      action !== 'reverify' &&
      action !== 'needs_review')
  ) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  const { data: place, error: placeError } = await admin
    .from('places')
    .select('id, slug, name, created_by, verification_status, last_verified_at')
    .eq('id', placeId)
    .maybeSingle();

  if (placeError || !place) {
    return NextResponse.json({ error: 'place_not_found' }, { status: 404 });
  }

  const fromStatus = isPlaceVerificationStatus(place.verification_status)
    ? place.verification_status
    : 'unverified';
  const toStatus = nextStatus(action, fromStatus);
  if (!toStatus) {
    return NextResponse.json({ error: 'invalid_action' }, { status: 400 });
  }

  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = {
    verification_status: toStatus,
  };
  if (toStatus === 'verified') {
    patch.last_verified_at = nowIso;
    patch.verified_by = adminUser.userId;
  } else if (toStatus === 'unverified') {
    patch.last_verified_at = null;
    patch.verified_by = null;
  }

  const { error: updateError } = await admin.from('places').update(patch).eq('id', placeId);
  if (updateError) {
    console.error('[admin.place-verification] update failed', updateError.message);
    return NextResponse.json({ error: 'update_failed' }, { status: 500 });
  }

  await admin.from('place_verification_events').insert({
    place_id: placeId,
    actor_id: adminUser.userId,
    action,
    from_status: fromStatus,
    to_status: toStatus,
    note: body.note?.trim() || null,
  });

  const { data: audit } = await admin
    .from('moderation_audit_log')
    .insert({
      actor_id: adminUser.userId,
      action: `place_verification_${action}`,
      target_type: 'place',
      target_id: placeId,
      public_reason: body.note?.trim() || null,
      metadata: { fromStatus, toStatus },
    })
    .select('id')
    .single();

  const ownerId = typeof place.created_by === 'string' ? place.created_by : null;
  if (audit?.id && ownerId) {
    const notifyType =
      toStatus === 'verified'
        ? 'place_verified'
        : toStatus === 'needs_review'
          ? 'place_needs_review'
          : 'place_verification_revoked';
    await notifyUser(admin, {
      recipientId: ownerId,
      type: notifyType,
      entityType: 'place',
      entityId: placeId,
      payload: {
        placeSlug: typeof place.slug === 'string' ? place.slug : undefined,
        placeName: typeof place.name === 'string' ? place.name : undefined,
      },
      sourceEventId: audit.id,
    });
  }

  return NextResponse.json({
    ok: true,
    verificationStatus: toStatus,
    lastVerifiedAt: toStatus === 'verified' ? nowIso : place.last_verified_at,
  });
}
