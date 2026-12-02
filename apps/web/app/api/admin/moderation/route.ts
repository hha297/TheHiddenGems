import { NextResponse } from 'next/server';
import { moderateContent } from '@/lib/admin/execute-moderation';
import {
  CONTENT_ACTIONS,
  toContentVisibilityLabel,
  type ContentAction,
} from '@/lib/admin/moderation-lifecycle';
import { requireAdminUser } from '@/lib/admin-access';
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitHeaders,
} from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';

/** Hide or restore content. Independent of report status. */
export async function POST(request: Request) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.status === 401 ? 'Unauthorized' : 'Forbidden' },
      { status: auth.status },
    );
  }

  const limited = checkRateLimit({
    key: `admin-moderation:${auth.userId}:${clientIpFromRequest(request)}`,
    limit: 40,
    windowMs: 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Admin client not configured' }, { status: 503 });
  }

  let body: {
    targetType?: string;
    targetId?: string;
    action?: string;
    messageToOwner?: string;
    reportId?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const targetType = body.targetType?.trim();
  const targetId = body.targetId?.trim();
  const action = body.action?.trim();

  if (
    !targetType ||
    !targetId ||
    !action ||
    !(CONTENT_ACTIONS as readonly string[]).includes(action) ||
    !['place', 'post', 'comment'].includes(targetType)
  ) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  try {
    const result = await moderateContent(admin, {
      actorId: auth.userId,
      targetType: targetType as 'place' | 'post' | 'comment',
      targetId,
      action: action as ContentAction,
      messageToOwner: body.messageToOwner ?? '',
      reportId: body.reportId,
    });

    return NextResponse.json({
      ok: true,
      targetType,
      targetId,
      moderationStatus: result.moderationStatus,
      contentStatus: toContentVisibilityLabel(result.moderationStatus),
      previousStatus: result.previousStatus,
      auditId: result.auditId,
    });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'moderation_failed';
    const status =
      code === 'message_required' || code === 'invalid_action'
        ? 400
        : code === 'target_not_found'
          ? 404
          : code === 'content_status_conflict' ||
              code === 'content_not_hideable' ||
              code === 'content_not_restorable'
            ? 409
            : 500;
    return NextResponse.json({ error: code }, { status });
  }
}
