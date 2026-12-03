import { NextResponse } from 'next/server';
import { finalizeReport } from '@/lib/admin/execute-moderation';
import { enrichModerationReports } from '@/lib/admin/enrich-reports';
import {
  REPORT_ACTIONS,
  type ReportAction,
} from '@/lib/admin/moderation-lifecycle';
import { requireAdminUser } from '@/lib/admin-access';
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitHeaders,
} from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';

export async function GET(request: Request) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.status === 401 ? 'Unauthorized' : 'Forbidden' },
      { status: auth.status },
    );
  }

  const limited = checkRateLimit({
    key: `admin-reports-get:${auth.userId}:${clientIpFromRequest(request)}`,
    limit: 60,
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

  const url = new URL(request.url);
  const statusFilter = url.searchParams.get('status');
  const typeFilter = url.searchParams.get('targetType');
  const includeClosed = url.searchParams.get('includeClosed') === '1';

  let query = admin
    .from('reports')
    .select(
      'id, reporter_id, target_type, target_id, reason, details, status, created_at, message_to_reporter',
    )
    .order('created_at', { ascending: false })
    .limit(100);

  if (statusFilter && ['open', 'reviewing', 'resolved', 'dismissed'].includes(statusFilter)) {
    query = query.eq('status', statusFilter);
  } else if (!includeClosed) {
    query = query.in('status', ['open', 'reviewing']);
  }

  if (typeFilter && ['place', 'post', 'comment', 'user', 'media'].includes(typeFilter)) {
    query = query.eq('target_type', typeFilter);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const reports = await enrichModerationReports(admin, data ?? []);
  return NextResponse.json({ reports });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.status === 401 ? 'Unauthorized' : 'Forbidden' },
      { status: auth.status },
    );
  }

  const limited = checkRateLimit({
    key: `admin-reports-patch:${auth.userId}:${clientIpFromRequest(request)}`,
    limit: 30,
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
    id?: string;
    action?: string;
    /** @deprecated use action */
    status?: string;
    /** @deprecated use action */
    outcome?: string;
    messageToReporter?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const id = body.id?.trim();
  if (!id) {
    return NextResponse.json({ error: 'Missing id' }, { status: 400 });
  }

  let action: ReportAction | null = null;
  if (body.action && (REPORT_ACTIONS as readonly string[]).includes(body.action)) {
    action = body.action as ReportAction;
  } else if (body.status && (REPORT_ACTIONS as readonly string[]).includes(body.status)) {
    action = body.status as ReportAction;
  } else if (body.outcome === 'reviewing') {
    action = 'reviewing';
  } else if (
    body.outcome === 'resolved' ||
    body.outcome === 'resolved_with_action' ||
    body.outcome === 'resolved_no_action'
  ) {
    action = 'resolved';
  } else if (body.outcome === 'dismissed') {
    action = 'dismissed';
  }

  if (!action) {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  }

  try {
    const result = await finalizeReport(admin, {
      actorId: auth.userId,
      reportId: id,
      action,
      messageToReporter: body.messageToReporter,
    });
    return NextResponse.json({
      ok: true,
      reportId: id,
      status: result.status,
      auditId: result.auditId,
    });
  } catch (err) {
    const code = err instanceof Error ? err.message : 'report_failed';
    const status =
      code === 'message_required'
        ? 400
        : code === 'report_not_found'
          ? 404
          : 500;
    return NextResponse.json({ error: code }, { status });
  }
}
