import type { SupabaseClient } from '@supabase/supabase-js';
import { countCloudinaryAssetReferences } from '@/lib/cloudinary-asset-refs';
import { extractCloudinaryPublicId } from '@/lib/cloudinary-public-id';
import { destroyCloudinaryAsset } from '@/lib/cloudinary-server';

export type CloudinaryResourceType = 'image' | 'video' | 'raw';

export type OwnedCloudinaryAsset = {
  publicId: string;
  resourceType: CloudinaryResourceType;
};

function mediaKindToResourceType(kind: unknown): CloudinaryResourceType {
  return kind === 'video' ? 'video' : 'image';
}

/**
 * Collect Cloudinary public IDs owned by a user before their DB rows are wiped.
 */
export async function collectOwnedCloudinaryAssets(
  admin: SupabaseClient,
  userId: string,
): Promise<OwnedCloudinaryAsset[]> {
  const byId = new Map<string, CloudinaryResourceType>();

  const { data: mediaRows, error: mediaError } = await admin
    .from('media')
    .select('cloudinary_public_id, kind')
    .eq('created_by', userId);
  if (mediaError) throw new Error(`media_lookup: ${mediaError.message}`);
  for (const row of mediaRows ?? []) {
    const id =
      typeof row.cloudinary_public_id === 'string' ? row.cloudinary_public_id.trim() : '';
    if (!id) continue;
    byId.set(id, mediaKindToResourceType(row.kind));
  }

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('avatar_url, cover_image_url')
    .eq('id', userId)
    .maybeSingle();
  if (profileError) throw new Error(`profile_lookup: ${profileError.message}`);
  for (const url of [profile?.avatar_url, profile?.cover_image_url]) {
    const id = extractCloudinaryPublicId(typeof url === 'string' ? url : null);
    if (id) byId.set(id, byId.get(id) ?? 'image');
  }

  const { data: collections, error: collectionsError } = await admin
    .from('collections')
    .select('cover_image_url')
    .eq('owner_id', userId);
  if (collectionsError) throw new Error(`collections_lookup: ${collectionsError.message}`);
  for (const row of collections ?? []) {
    const id = extractCloudinaryPublicId(
      typeof row.cover_image_url === 'string' ? row.cover_image_url : null,
    );
    if (id) byId.set(id, byId.get(id) ?? 'image');
  }

  const { data: pending, error: pendingError } = await admin
    .from('cloudinary_pending_uploads')
    .select('public_id, resource_type')
    .eq('user_id', userId);
  if (pendingError) throw new Error(`pending_lookup: ${pendingError.message}`);
  for (const row of pending ?? []) {
    const id = typeof row.public_id === 'string' ? row.public_id.trim() : '';
    if (!id) continue;
    const resourceType =
      row.resource_type === 'video' || row.resource_type === 'raw'
        ? row.resource_type
        : 'image';
    byId.set(id, resourceType);
  }

  return [...byId.entries()].map(([publicId, resourceType]) => ({
    publicId,
    resourceType,
  }));
}

/**
 * Ensure assets are queued for /api/cloudinary/cleanup if destroy fails after account wipe.
 */
export async function queueCloudinaryAssetsForCleanup(
  admin: SupabaseClient,
  userId: string,
  assets: OwnedCloudinaryAsset[],
): Promise<void> {
  if (assets.length === 0) return;
  const now = new Date().toISOString();
  const rows = assets.map((asset) => ({
    user_id: userId,
    public_id: asset.publicId,
    resource_type: asset.resourceType,
    status: 'pending' as const,
    expires_at: now,
    last_error: null,
  }));

  // Upsert by unique public_id so retries remain idempotent.
  const { error } = await admin.from('cloudinary_pending_uploads').upsert(rows, {
    onConflict: 'public_id',
    ignoreDuplicates: false,
  });
  if (error) throw new Error(`pending_queue: ${error.message}`);
}

export type DestroyQueuedResult = {
  removed: number;
  skippedReferenced: number;
  queued: number;
  failed: string[];
  cloudinaryConfigured: boolean;
};

/**
 * Destroy assets that are no longer referenced. Failures stay queued for cron retry.
 */
export async function destroyUnreferencedCloudinaryAssets(
  admin: SupabaseClient,
  assets: OwnedCloudinaryAsset[],
): Promise<DestroyQueuedResult> {
  const failed: string[] = [];
  let removed = 0;
  let skippedReferenced = 0;
  let queued = 0;
  let cloudinaryConfigured = true;
  const nowIso = new Date().toISOString();

  for (const asset of assets) {
    const refs = await countCloudinaryAssetReferences(admin, asset.publicId);
    if (refs > 0) {
      skippedReferenced += 1;
      await admin
        .from('cloudinary_pending_uploads')
        .update({
          status: 'committed',
          committed_at: nowIso,
          last_error: 'skipped_still_referenced_after_account_delete',
        })
        .eq('public_id', asset.publicId);
      continue;
    }

    const result = await destroyCloudinaryAsset({
      publicId: asset.publicId,
      resourceType: asset.resourceType,
    });

    if (result.error === 'cloudinary_not_configured') {
      cloudinaryConfigured = false;
      queued += 1;
      await admin
        .from('cloudinary_pending_uploads')
        .update({
          status: 'pending',
          expires_at: nowIso,
          last_error: 'cloudinary_not_configured',
        })
        .eq('public_id', asset.publicId);
      continue;
    }

    if (result.ok) {
      removed += 1;
      await admin
        .from('cloudinary_pending_uploads')
        .update({
          status: 'destroyed',
          destroyed_at: nowIso,
          last_error: null,
        })
        .eq('public_id', asset.publicId);
      continue;
    }

    failed.push(`${asset.publicId}:${result.error ?? 'destroy_failed'}`);
    queued += 1;
    await admin
      .from('cloudinary_pending_uploads')
      .update({
        status: 'cleanup_failed',
        last_error: result.error ?? 'destroy_failed',
        expires_at: nowIso,
      })
      .eq('public_id', asset.publicId);
  }

  return {
    removed,
    skippedReferenced,
    queued,
    failed,
    cloudinaryConfigured,
  };
}
