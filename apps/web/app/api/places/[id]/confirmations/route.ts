import { NextResponse } from 'next/server';
import {
  loadPlaceFieldVerificationSummary,
  submitFieldConfirmation,
} from '@/lib/place-field-verification';
import { isPlaceFieldKey } from '@/lib/place-verification-policy';
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitHeaders,
} from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { id: placeId } = await context.params;
  if (!placeId) {
    return NextResponse.json({ error: 'placeId_required' }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const summary = await loadPlaceFieldVerificationSummary(placeId, user?.id ?? null);
  if (!summary) {
    return NextResponse.json({ error: 'place_not_found' }, { status: 404 });
  }
  return NextResponse.json({ verification: summary });
}

export async function POST(request: Request, context: RouteContext) {
  const { id: placeId } = await context.params;
  if (!placeId) {
    return NextResponse.json({ error: 'placeId_required' }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const limited = checkRateLimit({
    key: `field-confirm:${user.id}:${clientIpFromRequest(request)}`,
    limit: 40,
    windowMs: 60 * 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  let body: {
    fieldKey?: string;
    stance?: string;
    confirmAll?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (body.confirmAll === true) {
    const summaryBefore = await loadPlaceFieldVerificationSummary(placeId, user.id);
    if (!summaryBefore) {
      return NextResponse.json({ error: 'place_not_found' }, { status: 404 });
    }

    const errors: string[] = [];
    for (const field of summaryBefore.fields) {
      if (!isPlaceFieldKey(field.fieldKey)) continue;
      if (field.myStance === 'confirm') continue;
      const result = await submitFieldConfirmation({
        placeId,
        fieldKey: field.fieldKey,
        stance: 'confirm',
      });
      if (!result.ok) {
        if (result.error === 'owner_cannot_confirm') {
          return NextResponse.json({ error: result.error }, { status: result.status });
        }
        errors.push(`${field.fieldKey}:${result.error}`);
      }
    }

    const summary = await loadPlaceFieldVerificationSummary(placeId, user.id);
    if (errors.length && !summary) {
      return NextResponse.json({ error: 'confirm_all_failed', details: errors }, { status: 500 });
    }
    return NextResponse.json({
      ok: true,
      confirmAll: true,
      partialErrors: errors.length ? errors : undefined,
      verification: summary,
    });
  }

  const fieldKey = typeof body.fieldKey === 'string' ? body.fieldKey.trim() : '';
  const stance =
    body.stance === 'disagree' ? 'disagree' : body.stance === 'confirm' ? 'confirm' : null;
  if (!fieldKey || !stance) {
    return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  }

  const result = await submitFieldConfirmation({ placeId, fieldKey, stance });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  const summary = await loadPlaceFieldVerificationSummary(placeId, user.id);
  return NextResponse.json({
    ok: true,
    fieldStatus: result.fieldStatus,
    verification: summary,
  });
}
