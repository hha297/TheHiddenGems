import { NextResponse } from 'next/server';
import { requireAdminUser } from '@/lib/admin-access';
import { enrichPlaceSuggestions } from '@/lib/admin/enrich-place-suggestions';
import { notifyMany } from '@/lib/admin/notify';
import {
  dbPatchFromSuggestion,
  placeSuggestionPatchSchema,
  suggestionHasApplyableChanges,
  type PlaceSuggestionPatch,
} from '@/lib/place-suggestions';
import { createAdminClient } from '@/lib/supabase/admin';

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
  const status = searchParams.get('status') ?? 'pending';

  let query = admin
    .from('place_edit_suggestions')
    .select(
      'id, place_id, submitted_by, status, proposed_changes, base_snapshot, created_at',
    )
    .order('created_at', { ascending: true })
    .limit(100);

  if (status !== 'all') {
    query = query.eq('status', status);
  }

  const { data, error } = await query;
  if (error) {
    console.error('[admin.place-suggestions] list failed', error.message);
    return NextResponse.json({ error: 'load_failed' }, { status: 500 });
  }

  const suggestions = await enrichPlaceSuggestions(admin, data ?? []);
  return NextResponse.json({ suggestions });
}

export async function POST(request: Request) {
  const adminUser = await requireAdminUser();
  if (!adminUser.ok) {
    return NextResponse.json({ error: 'Forbidden' }, { status: adminUser.status });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Admin client not configured' }, { status: 503 });
  }

  let body: {
    suggestionId?: string;
    action?: 'approve' | 'reject';
    note?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const suggestionId = body.suggestionId?.trim();
  const action = body.action;
  if (!suggestionId || (action !== 'approve' && action !== 'reject')) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  const { data: suggestion, error: loadError } = await admin
    .from('place_edit_suggestions')
    .select('*')
    .eq('id', suggestionId)
    .maybeSingle();

  if (loadError || !suggestion) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  if (suggestion.status !== 'pending') {
    return NextResponse.json({ error: 'already_reviewed' }, { status: 409 });
  }
  if (suggestion.submitted_by === adminUser.userId) {
    return NextResponse.json({ error: 'cannot_review_own' }, { status: 403 });
  }

  const nowIso = new Date().toISOString();
  const note = body.note?.trim() || null;

  if (action === 'reject') {
    const { error } = await admin
      .from('place_edit_suggestions')
      .update({
        status: 'rejected',
        reviewer_id: adminUser.userId,
        reviewed_at: nowIso,
        review_note: note,
      })
      .eq('id', suggestionId)
      .eq('status', 'pending');
    if (error) {
      return NextResponse.json({ error: 'reject_failed' }, { status: 500 });
    }

    const { data: placeMeta } = await admin
      .from('places')
      .select('slug, name, created_by')
      .eq('id', suggestion.place_id)
      .maybeSingle();

    const { data: audit } = await admin
      .from('moderation_audit_log')
      .insert({
        actor_id: adminUser.userId,
        action: 'place_suggestion_rejected',
        target_type: 'place',
        target_id: suggestion.place_id,
        public_reason: note,
        metadata: { suggestionId },
      })
      .select('id')
      .single();

    if (audit?.id) {
      const payload = {
        placeSlug: typeof placeMeta?.slug === 'string' ? placeMeta.slug : undefined,
        placeName: typeof placeMeta?.name === 'string' ? placeMeta.name : undefined,
      };
      const ownerId =
        typeof placeMeta?.created_by === 'string' ? placeMeta.created_by : null;
      await notifyMany(admin, [
        {
          recipientId: suggestion.submitted_by,
          type: 'place_suggestion_rejected',
          entityType: 'place',
          entityId: suggestion.place_id,
          payload,
          sourceEventId: audit.id,
        },
        ...(ownerId && ownerId !== suggestion.submitted_by
          ? [
              {
                recipientId: ownerId,
                type: 'place_suggestion_declined' as const,
                entityType: 'place' as const,
                entityId: suggestion.place_id,
                payload,
                sourceEventId: audit.id,
              },
            ]
          : []),
      ]);
    }

    return NextResponse.json({ ok: true, status: 'rejected' });
  }

  const { data: place, error: placeError } = await admin
    .from('places')
    .select(
      'id, slug, name, description, address_line, locality, region, country_code, updated_at, content_version, verification_status, created_by',
    )
    .eq('id', suggestion.place_id)
    .maybeSingle();

  if (placeError || !place) {
    return NextResponse.json({ error: 'place_not_found' }, { status: 404 });
  }

  const baseVersion =
    typeof suggestion.base_content_version === 'number'
      ? suggestion.base_content_version
      : null;
  const liveVersion =
    typeof place.content_version === 'number' ? place.content_version : null;
  const versionConflict =
    baseVersion != null && liveVersion != null && baseVersion !== liveVersion;
  const timestampConflict = place.updated_at !== suggestion.base_updated_at;

  if (versionConflict || timestampConflict) {
    await admin
      .from('place_edit_suggestions')
      .update({
        status: 'conflict',
        reviewer_id: adminUser.userId,
        reviewed_at: nowIso,
        review_note: note ?? 'place_changed_since_suggestion',
      })
      .eq('id', suggestionId)
      .eq('status', 'pending');

    const { data: conflictAudit } = await admin
      .from('moderation_audit_log')
      .insert({
        actor_id: adminUser.userId,
        action: 'place_suggestion_conflict',
        target_type: 'place',
        target_id: suggestion.place_id,
        public_reason: 'place_changed_since_suggestion',
        metadata: { suggestionId },
      })
      .select('id')
      .maybeSingle();

    if (conflictAudit?.id) {
      await notifyMany(admin, [
        {
          recipientId: suggestion.submitted_by,
          type: 'place_suggestion_conflict',
          entityType: 'place',
          entityId: suggestion.place_id,
          payload: {
            placeSlug: typeof place.slug === 'string' ? place.slug : undefined,
            placeName: typeof place.name === 'string' ? place.name : undefined,
          },
          sourceEventId: conflictAudit.id,
        },
      ]);
    }

    return NextResponse.json({ error: 'conflict', status: 'conflict' }, { status: 409 });
  }

  const parsed = placeSuggestionPatchSchema.safeParse(suggestion.proposed_changes);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_stored_patch' }, { status: 500 });
  }
  const patch = parsed.data as PlaceSuggestionPatch;
  const hasApplyable = suggestionHasApplyableChanges(patch);
  const reportOnlyNeedsReview =
    patch.operationalClosed === true ||
    Boolean(patch.openingHours) ||
    Boolean(patch.website) ||
    Boolean(patch.contact) ||
    Boolean(patch.otherInfo);

  if (hasApplyable) {
    const dbPatch = dbPatchFromSuggestion(patch);
    dbPatch.updated_by = adminUser.userId;
    dbPatch.updated_at = nowIso;

    // Applying community edits to a verified place requires re-check.
    if (place.verification_status === 'verified') {
      dbPatch.verification_status = 'needs_review';
    }

    const { error: updateError } = await admin.from('places').update(dbPatch).eq('id', place.id);
    if (updateError) {
      console.error('[admin.place-suggestions] place update failed', updateError.message);
      return NextResponse.json({ error: 'apply_failed' }, { status: 500 });
    }

    if (patch.categorySlug !== undefined) {
      await admin.from('place_categories').delete().eq('place_id', place.id);
      if (patch.categorySlug) {
        const { data: category } = await admin
          .from('categories')
          .select('id')
          .eq('slug', patch.categorySlug)
          .maybeSingle();
        if (category?.id) {
          await admin.from('place_categories').insert({
            place_id: place.id,
            category_id: category.id,
          });
        }
      }
    }
  } else if (reportOnlyNeedsReview && place.verification_status !== 'needs_review') {
    // Report-only issues (closed / hours / contact) → escalate verification without inventing columns.
    await admin
      .from('places')
      .update({ verification_status: 'needs_review' })
      .eq('id', place.id);
  }

  if (
    (hasApplyable && place.verification_status === 'verified') ||
    (reportOnlyNeedsReview && place.verification_status !== 'needs_review')
  ) {
    await admin.from('place_verification_events').insert({
      place_id: place.id,
      actor_id: adminUser.userId,
      action: 'needs_review',
      from_status: place.verification_status,
      to_status: 'needs_review',
      note: `suggestion_approved:${suggestionId}`,
    });
  }

  const { error: suggestionError } = await admin
    .from('place_edit_suggestions')
    .update({
      status: 'approved',
      reviewer_id: adminUser.userId,
      reviewed_at: nowIso,
      review_note: note,
      applied_changes: patch,
    })
    .eq('id', suggestionId)
    .eq('status', 'pending');

  if (suggestionError) {
    return NextResponse.json({ error: 'finalize_failed' }, { status: 500 });
  }

  const { data: audit } = await admin
    .from('moderation_audit_log')
    .insert({
      actor_id: adminUser.userId,
      action: 'place_suggestion_approved',
      target_type: 'place',
      target_id: place.id,
      report_id: null,
      public_reason: note,
      metadata: { suggestionId, applied: patch },
    })
    .select('id')
    .single();

  if (audit?.id) {
    const payload = {
      placeSlug: typeof place.slug === 'string' ? place.slug : undefined,
      placeName: typeof place.name === 'string' ? place.name : undefined,
    };
    const ownerId = typeof place.created_by === 'string' ? place.created_by : null;
    await notifyMany(admin, [
      {
        recipientId: suggestion.submitted_by,
        type: 'place_suggestion_approved',
        entityType: 'place',
        entityId: place.id,
        payload,
        sourceEventId: audit.id,
      },
      ...(ownerId && ownerId !== suggestion.submitted_by
        ? [
            {
              recipientId: ownerId,
              type: 'place_suggestion_applied' as const,
              entityType: 'place' as const,
              entityId: place.id,
              payload,
              sourceEventId: audit.id,
            },
          ]
        : []),
    ]);
  }

  return NextResponse.json({ ok: true, status: 'approved' });
}
