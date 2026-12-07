import { NextResponse } from 'next/server';
import {
  extractCloudinaryPublicId,
  isOwnedCloudinaryPublicId,
} from '@/lib/cloudinary-public-id';
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitHeaders,
} from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';

type PendingBody = {
  action?: 'register' | 'commit';
  publicIds?: unknown;
  resourceType?: 'image' | 'video' | 'raw';
  /** Hours until abandoned cleanup (register only). Clamped 1–72. Default 24. */
  ttlHours?: number;
};

function normalizePublicIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    const fromUrl = extractCloudinaryPublicId(trimmed);
    out.push(fromUrl ?? trimmed);
  }
  return [...new Set(out)].slice(0, 20);
}

/**
 * Register uploads as pending (pre-commit) or mark them committed after DB success.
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
    key: `cloudinary-pending:${user.id}:${clientIpFromRequest(request)}`,
    limit: 60,
    windowMs: 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many pending-upload requests.' },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  let body: PendingBody = {};
  try {
    body = (await request.json()) as PendingBody;
  } catch {
    body = {};
  }

  const action = body.action === 'commit' ? 'commit' : 'register';
  const publicIds = normalizePublicIds(body.publicIds).filter((id) =>
    isOwnedCloudinaryPublicId(user.id, id),
  );

  if (publicIds.length === 0) {
    return NextResponse.json({ error: 'publicIds required' }, { status: 400 });
  }

  if (action === 'register') {
    const ttlHours = Math.min(72, Math.max(1, Number(body.ttlHours) || 24));
    const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000).toISOString();
    const resourceType = body.resourceType ?? 'image';
    const rows = publicIds.map((publicId) => ({
      user_id: user.id,
      public_id: publicId,
      resource_type: resourceType,
      status: 'pending' as const,
      expires_at: expiresAt,
      last_error: null,
    }));

    const { error } = await supabase.from('cloudinary_pending_uploads').upsert(rows, {
      onConflict: 'public_id',
      ignoreDuplicates: false,
    });

    if (error) {
      // Soft-fail when migration is not applied yet — upload save path must still work.
      const missing =
        /cloudinary_pending_uploads/i.test(error.message) ||
        error.code === '42P01' ||
        error.code === 'PGRST205';
      console.error('[cloudinary.pending] register failed', error.message);
      if (missing) {
        return NextResponse.json({
          ok: true,
          action,
          count: publicIds.length,
          skipped: 'table_missing',
        });
      }
      return NextResponse.json({ error: 'register_failed' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, action, count: publicIds.length });
  }

  const { error } = await supabase
    .from('cloudinary_pending_uploads')
    .update({
      status: 'committed',
      committed_at: new Date().toISOString(),
      last_error: null,
    })
    .eq('user_id', user.id)
    .in('public_id', publicIds)
    .eq('status', 'pending');

  if (error) {
    const missing =
      /cloudinary_pending_uploads/i.test(error.message) ||
      error.code === '42P01' ||
      error.code === 'PGRST205';
    console.error('[cloudinary.pending] commit failed', error.message);
    if (missing) {
      return NextResponse.json({
        ok: true,
        action,
        count: publicIds.length,
        skipped: 'table_missing',
      });
    }
    return NextResponse.json({ error: 'commit_failed' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, action, count: publicIds.length });
}
