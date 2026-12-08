import { NextResponse } from 'next/server';
import { countCloudinaryAssetReferences } from '@/lib/cloudinary-asset-refs';
import { destroyCloudinaryAsset } from '@/lib/cloudinary-server';
import { createAdminClient } from '@/lib/supabase/admin';

type PendingRow = {
  id: string;
  user_id: string | null;
  public_id: string;
  resource_type: 'image' | 'video' | 'raw';
};

/**
 * Expire abandoned pending Cloudinary uploads and retry account-delete leftovers.
 * Auth: Authorization: Bearer ${CRON_SECRET} (or CLOUDINARY_CLEANUP_SECRET).
 * Uses service-role client; never exposes secrets to the browser.
 */
export async function POST(request: Request) {
  const secret =
    process.env.CRON_SECRET?.trim() || process.env.CLOUDINARY_CLEANUP_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ error: 'cleanup_not_configured' }, { status: 503 });
  }

  const auth = request.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || token !== secret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'admin_client_unavailable' }, { status: 503 });
  }

  const nowIso = new Date().toISOString();

  const [{ data: expiredPending, error: pendingError }, { data: failedRows, error: failedError }] =
    await Promise.all([
      admin
        .from('cloudinary_pending_uploads')
        .select('id, user_id, public_id, resource_type')
        .eq('status', 'pending')
        .lte('expires_at', nowIso)
        .order('expires_at', { ascending: true })
        .limit(40),
      admin
        .from('cloudinary_pending_uploads')
        .select('id, user_id, public_id, resource_type')
        .eq('status', 'cleanup_failed')
        .order('expires_at', { ascending: true })
        .limit(20),
    ]);

  if (pendingError || failedError) {
    console.error(
      '[cloudinary.cleanup] query failed',
      pendingError?.message ?? failedError?.message,
    );
    return NextResponse.json({ error: 'query_failed' }, { status: 500 });
  }

  const seen = new Set<string>();
  const pending: PendingRow[] = [];
  for (const row of [...(expiredPending ?? []), ...(failedRows ?? [])] as PendingRow[]) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    pending.push(row);
  }

  const summary = {
    scanned: pending.length,
    destroyed: 0,
    skippedReferenced: 0,
    failed: 0,
  };

  for (const row of pending) {
    const refs = await countCloudinaryAssetReferences(admin, row.public_id);
    if (refs > 0) {
      // Asset was committed via another path — mark committed instead of deleting.
      await admin
        .from('cloudinary_pending_uploads')
        .update({
          status: 'committed',
          committed_at: nowIso,
          last_error: 'auto_committed_still_referenced',
        })
        .eq('id', row.id);
      summary.skippedReferenced += 1;
      continue;
    }

    const destroyed = await destroyCloudinaryAsset({
      publicId: row.public_id,
      resourceType: row.resource_type,
    });

    if (destroyed.ok) {
      await admin
        .from('cloudinary_pending_uploads')
        .update({
          status: 'destroyed',
          destroyed_at: nowIso,
          last_error: null,
        })
        .eq('id', row.id);
      summary.destroyed += 1;
    } else {
      console.error('[cloudinary.cleanup] destroy failed', {
        publicId: row.public_id,
        error: destroyed.error,
      });
      await admin
        .from('cloudinary_pending_uploads')
        .update({
          status: 'cleanup_failed',
          last_error: destroyed.error ?? 'destroy_failed',
          expires_at: nowIso,
        })
        .eq('id', row.id);
      summary.failed += 1;
    }
  }

  return NextResponse.json({ ok: true, ...summary });
}
