import type { SupabaseClient } from '@supabase/supabase-js';
import { extractCloudinaryPublicId } from '@/lib/cloudinary-public-id';

function escapeIlike(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

/**
 * Count live DB references to a Cloudinary public_id across media + URL columns.
 * Used before destructive cleanup so shared / still-referenced assets stay alive.
 */
export async function countCloudinaryAssetReferences(
  supabase: SupabaseClient,
  publicId: string,
): Promise<number> {
  let count = 0;
  const pattern = `%${escapeIlike(publicId)}%`;

  const { count: mediaCount, error: mediaError } = await supabase
    .from('media')
    .select('id', { count: 'exact', head: true })
    .eq('cloudinary_public_id', publicId);
  if (!mediaError && typeof mediaCount === 'number') {
    count += mediaCount;
  }

  const [{ data: avatarRows }, { data: coverRows }, { data: collectionRows }] =
    await Promise.all([
      supabase.from('profiles').select('avatar_url').ilike('avatar_url', pattern),
      supabase.from('profiles').select('cover_image_url').ilike('cover_image_url', pattern),
      supabase.from('collections').select('cover_image_url').ilike('cover_image_url', pattern),
    ]);

  for (const row of avatarRows ?? []) {
    if (
      typeof row.avatar_url === 'string' &&
      extractCloudinaryPublicId(row.avatar_url) === publicId
    ) {
      count += 1;
    }
  }

  for (const row of coverRows ?? []) {
    if (
      typeof row.cover_image_url === 'string' &&
      extractCloudinaryPublicId(row.cover_image_url) === publicId
    ) {
      count += 1;
    }
  }

  for (const row of collectionRows ?? []) {
    if (
      typeof row.cover_image_url === 'string' &&
      extractCloudinaryPublicId(row.cover_image_url) === publicId
    ) {
      count += 1;
    }
  }

  return count;
}
