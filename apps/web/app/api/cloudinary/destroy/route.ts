import { NextResponse } from 'next/server';
import { countCloudinaryAssetReferences } from '@/lib/cloudinary-asset-refs';
import {
  extractCloudinaryPublicId,
  isOwnedCloudinaryPublicId,
} from '@/lib/cloudinary-public-id';
import { destroyCloudinaryAsset } from '@/lib/cloudinary-server';
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitHeaders,
} from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

type DestroyBody = {
  publicIds?: unknown;
  /** When true, refuse delete if any DB row still references the asset. Default true. */
  requireUnreferenced?: boolean;
  resourceType?: 'image' | 'video' | 'raw';
};

function normalizePublicIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    // Accept delivery URLs as well as raw public_ids.
    const fromUrl = extractCloudinaryPublicId(trimmed);
    out.push(fromUrl ?? trimmed);
  }
  return [...new Set(out)].slice(0, 20);
}

/**
 * Authenticated, ownership-scoped Cloudinary destroy.
 * Secrets never leave the server. Shared/still-referenced assets are skipped by default.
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
    key: `cloudinary-destroy:${user.id}:${clientIpFromRequest(request)}`,
    limit: 40,
    windowMs: 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many destroy requests. Try again shortly.' },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  let body: DestroyBody = {};
  try {
    body = (await request.json()) as DestroyBody;
  } catch {
    body = {};
  }

  const publicIds = normalizePublicIds(body.publicIds);
  if (publicIds.length === 0) {
    return NextResponse.json({ error: 'publicIds required' }, { status: 400 });
  }

  const requireUnreferenced = body.requireUnreferenced !== false;
  const resourceType = body.resourceType ?? 'image';
  const results: Array<{
    publicId: string;
    ok: boolean;
    skipped?: string;
    alreadyGone?: boolean;
    error?: string;
  }> = [];

  for (const publicId of publicIds) {
    if (!isOwnedCloudinaryPublicId(user.id, publicId)) {
      results.push({ publicId, ok: false, skipped: 'not_owned' });
      continue;
    }

    if (requireUnreferenced) {
      // Prefer service-role so RLS cannot hide cross-table references.
      const refClient = createAdminClient() ?? supabase;
      const refs = await countCloudinaryAssetReferences(refClient, publicId);
      if (refs > 0) {
        results.push({ publicId, ok: false, skipped: 'still_referenced' });
        continue;
      }
    }

    const destroyed = await destroyCloudinaryAsset({ publicId, resourceType });
    results.push({
      publicId,
      ok: destroyed.ok,
      alreadyGone: destroyed.alreadyGone,
      error: destroyed.error,
    });

    if (destroyed.ok) {
      await supabase
        .from('cloudinary_pending_uploads')
        .update({
          status: 'destroyed',
          destroyed_at: new Date().toISOString(),
          last_error: null,
        })
        .eq('user_id', user.id)
        .eq('public_id', publicId)
        .eq('status', 'pending');
    } else {
      console.error('[cloudinary.destroy] failed', {
        userId: user.id,
        publicId,
        error: destroyed.error,
      });
      await supabase
        .from('cloudinary_pending_uploads')
        .update({
          status: 'cleanup_failed',
          last_error: destroyed.error ?? 'destroy_failed',
        })
        .eq('user_id', user.id)
        .eq('public_id', publicId)
        .eq('status', 'pending');
    }
  }

  return NextResponse.json({ results });
}
