import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * A2: scheduled freshness recalculation.
 * Call with `Authorization: Bearer $CRON_SECRET` (or `?secret=`).
 * Idempotent service-role RPC — safe to run every hour.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: 'cron_not_configured' }, { status: 503 });
  }

  const auth = request.headers.get('authorization') ?? '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  const querySecret = new URL(request.url).searchParams.get('secret')?.trim() ?? '';
  if (bearer !== secret && querySecret !== secret) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  let body: { batchSize?: number } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = {};
  }
  const batchSize = Math.min(Math.max(Number(body.batchSize) || 100, 1), 500);

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'admin_client_unavailable' }, { status: 503 });
  }
  const { data, error } = await admin.rpc('process_expired_place_field_verifications', {
    p_batch_size: batchSize,
  });

  if (error) {
    console.error('[cron.verification-freshness]', error.message);
    return NextResponse.json({ error: 'rpc_failed', message: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    processed: typeof data === 'number' ? data : Number(data) || 0,
    batchSize,
  });
}

export async function GET(request: Request) {
  return POST(request);
}
