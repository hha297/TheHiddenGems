import { NextResponse } from 'next/server';
import { notifyMany, notifyUser } from '@/lib/admin/notify';
import {
  placeSuggestionPatchSchema,
  snapshotFromPlace,
} from '@/lib/place-suggestions';
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitHeaders,
} from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

/**
 * Authenticated user submits a structured edit suggestion for a published place.
 * Does not modify the place. Owners cannot suggest edits on their own places.
 */
export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const limited = checkRateLimit({
    key: `place-suggestion:${user.id}:${clientIpFromRequest(request)}`,
    limit: 20,
    windowMs: 60 * 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  let body: { placeId?: string; changes?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const placeId = typeof body.placeId === 'string' ? body.placeId.trim() : '';
  if (!placeId) {
    return NextResponse.json({ error: 'placeId_required' }, { status: 400 });
  }

  const parsed = placeSuggestionPatchSchema.safeParse(body.changes);
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_changes' }, { status: 400 });
  }

  const { data: place, error: placeError } = await supabase
    .from('places')
    .select(
      'id, slug, name, description, address_line, locality, region, country_code, status, moderation_status, created_by, updated_at, content_version',
    )
    .eq('id', placeId)
    .maybeSingle();

  if (placeError || !place) {
    return NextResponse.json({ error: 'place_not_found' }, { status: 404 });
  }
  if (place.status !== 'published' || place.moderation_status !== 'approved') {
    return NextResponse.json({ error: 'place_not_editable' }, { status: 400 });
  }
  if (place.created_by === user.id) {
    return NextResponse.json({ error: 'owner_cannot_suggest' }, { status: 400 });
  }

  const { data: categoryRow } = await supabase
    .from('place_categories')
    .select('categories(slug)')
    .eq('place_id', placeId)
    .limit(1)
    .maybeSingle();
  const categoryRelation = categoryRow?.categories as
    | { slug?: string }
    | { slug?: string }[]
    | null
    | undefined;
  const categorySlug = Array.isArray(categoryRelation)
    ? (categoryRelation[0]?.slug ?? null)
    : (categoryRelation?.slug ?? null);

  const snapshot = snapshotFromPlace({
    name: place.name as string,
    description: (place.description as string | null) ?? null,
    address_line: (place.address_line as string | null) ?? null,
    locality: (place.locality as string | null) ?? null,
    region: (place.region as string | null) ?? null,
    country_code: (place.country_code as string | null) ?? null,
    category_slug: categorySlug,
  });

  const { data, error } = await supabase
    .from('place_edit_suggestions')
    .insert({
      place_id: placeId,
      submitted_by: user.id,
      status: 'pending',
      proposed_changes: parsed.data,
      base_snapshot: snapshot,
      base_updated_at: place.updated_at,
      base_content_version:
        typeof place.content_version === 'number' ? place.content_version : 1,
    })
    .select('id, status, created_at')
    .maybeSingle();

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ error: 'pending_suggestion_exists' }, { status: 409 });
    }
    console.error('[place.suggestions] insert failed', error.message);
    return NextResponse.json({ error: 'submit_failed' }, { status: 500 });
  }

  const admin = createAdminClient();
  if (admin && data?.id) {
    const placeName = typeof place.name === 'string' ? place.name : undefined;
    const placeSlug = typeof place.slug === 'string' ? place.slug : undefined;
    const ownerId = place.created_by as string;

    // Owner: no submitter PII in payload; actor omitted for privacy.
    if (ownerId && ownerId !== user.id) {
      await notifyUser(admin, {
        recipientId: ownerId,
        type: 'place_suggestion_received',
        entityType: 'place',
        entityId: placeId,
        payload: { placeName, placeSlug },
        sourceEventId: data.id,
        actorId: null,
      });
    }

    // Admins: review queue notification (deduped per admin via source_event_id).
    const { data: admins } = await admin
      .from('profiles')
      .select('id')
      .eq('role', 'admin')
      .limit(50);

    const adminRows = (admins ?? [])
      .map((row) => row.id as string)
      .filter((id) => id && id !== user.id && id !== ownerId);

    if (adminRows.length > 0) {
      await notifyMany(
        admin,
        adminRows.map((recipientId) => ({
          recipientId,
          type: 'place_suggestion_admin_review',
          entityType: 'place' as const,
          entityId: placeId,
          payload: {
            placeName,
            placeSlug,
            reviewPath: '/admin/moderation?tab=suggestions',
          },
          sourceEventId: data.id,
          actorId: null,
        })),
      );
    }

  }

  return NextResponse.json({ ok: true, suggestion: data });
}
