import { NextResponse } from 'next/server';
import {
  collectOwnedCloudinaryAssets,
  destroyUnreferencedCloudinaryAssets,
  queueCloudinaryAssetsForCleanup,
} from '@/lib/account-delete-cloudinary';
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitHeaders,
} from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

/**
 * Permanently delete the signed-in account and owned content.
 * Requires confirmationPhrase === "DELETE".
 *
 * Flow:
 * 1. Collect + queue Cloudinary public IDs for retryable cleanup
 * 2. Transactional DB wipe via delete_user_account_data
 * 3. Delete auth user
 * 4. Best-effort Cloudinary destroy (ref-checked); failures stay queued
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
    key: `account-delete:${user.id}:${clientIpFromRequest(request)}`,
    limit: 3,
    windowMs: 60 * 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  let body: { confirmationPhrase?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (body.confirmationPhrase?.trim() !== 'DELETE') {
    return NextResponse.json({ error: 'confirmation_required' }, { status: 400 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Admin client not configured' }, { status: 503 });
  }

  const userId = user.id;
  const cloudinaryConfigured = Boolean(
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim() &&
      process.env.CLOUDINARY_API_KEY?.trim() &&
      process.env.CLOUDINARY_API_SECRET?.trim(),
  );

  try {
    const assets = await collectOwnedCloudinaryAssets(admin, userId);

    if (assets.length > 0 && !cloudinaryConfigured) {
      return NextResponse.json(
        { error: 'cloudinary_not_configured' },
        { status: 503 },
      );
    }

    await queueCloudinaryAssetsForCleanup(admin, userId, assets);

    const { error: rpcError } = await admin.rpc('delete_user_account_data', {
      target_user_id: userId,
    });
    if (rpcError) {
      console.error('[account.delete] rpc failed', rpcError.message);
      return NextResponse.json({ error: 'delete_failed' }, { status: 500 });
    }

    const { error: authError } = await admin.auth.admin.deleteUser(userId);
    if (authError) {
      console.error('[account.delete] auth delete failed', authError.message);
      return NextResponse.json({ error: 'delete_failed' }, { status: 500 });
    }

    const cloudinary = await destroyUnreferencedCloudinaryAssets(admin, assets);

    return NextResponse.json({
      ok: true,
      cloudinary: {
        removed: cloudinary.removed,
        skippedReferenced: cloudinary.skippedReferenced,
        queued: cloudinary.queued,
        // Do not claim full CDN cleanup when work remains for cron retry.
        complete: cloudinary.failed.length === 0 && cloudinary.queued === 0,
      },
    });
  } catch (err) {
    console.error('[account.delete] failed', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'delete_failed' }, { status: 500 });
  }
}
