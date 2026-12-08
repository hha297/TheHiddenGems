import { NextResponse } from 'next/server';
import { destroyCloudinaryAsset } from '@/lib/cloudinary-server';
import { extractCloudinaryPublicId } from '@/lib/cloudinary-public-id';
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitHeaders,
} from '@/lib/rate-limit';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;

async function requireOk(
  label: string,
  result: { error: { message: string } | null },
): Promise<void> {
  if (result.error) {
    throw new Error(`${label}: ${result.error.message}`);
  }
}

async function destroyOwnedCloudinaryAssets(
  admin: AdminClient,
  userId: string,
): Promise<{ attempted: number; failed: string[] }> {
  const failed: string[] = [];
  const publicIds = new Set<string>();

  const { data: mediaRows, error: mediaError } = await admin
    .from('media')
    .select('cloudinary_public_id')
    .eq('created_by', userId);
  if (mediaError) throw new Error(`media_lookup: ${mediaError.message}`);
  for (const row of mediaRows ?? []) {
    const id = typeof row.cloudinary_public_id === 'string' ? row.cloudinary_public_id.trim() : '';
    if (id) publicIds.add(id);
  }

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('avatar_url, cover_image_url')
    .eq('id', userId)
    .maybeSingle();
  if (profileError) throw new Error(`profile_lookup: ${profileError.message}`);
  for (const url of [profile?.avatar_url, profile?.cover_image_url]) {
    const id = extractCloudinaryPublicId(typeof url === 'string' ? url : null);
    if (id) publicIds.add(id);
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
    if (id) publicIds.add(id);
  }

  const { data: pending, error: pendingError } = await admin
    .from('cloudinary_pending_uploads')
    .select('public_id')
    .eq('user_id', userId);
  if (pendingError) throw new Error(`pending_lookup: ${pendingError.message}`);
  for (const row of pending ?? []) {
    const id = typeof row.public_id === 'string' ? row.public_id.trim() : '';
    if (id) publicIds.add(id);
  }

  let cloudinaryConfigured = true;
  for (const publicId of publicIds) {
    const result = await destroyCloudinaryAsset({ publicId, resourceType: 'image' });
    if (result.error === 'cloudinary_not_configured') {
      cloudinaryConfigured = false;
      break;
    }
    if (!result.ok) {
      failed.push(`${publicId}:${result.error ?? 'destroy_failed'}`);
    }
  }

  if (!cloudinaryConfigured) {
    return { attempted: 0, failed: [] };
  }

  return { attempted: publicIds.size, failed };
}

/**
 * Permanently delete the signed-in account and owned content.
 * Requires confirmationPhrase === "DELETE".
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

  try {
    const cloudinaryCleanup = await destroyOwnedCloudinaryAssets(admin, userId);
    if (cloudinaryCleanup.failed.length > 0) {
      return NextResponse.json(
        {
          error: 'cloudinary_cleanup_failed',
          details: cloudinaryCleanup.failed.slice(0, 10),
        },
        { status: 500 },
      );
    }

    const { data: ownedPlaces, error: placesLookupError } = await admin
      .from('places')
      .select('id')
      .eq('created_by', userId);
    await requireOk('places_lookup', { error: placesLookupError });
    const placeIds = (ownedPlaces ?? []).map((row) => row.id as string);

    const { data: ownedPosts, error: postsLookupError } = await admin
      .from('posts')
      .select('id')
      .eq('author_id', userId);
    await requireOk('posts_lookup', { error: postsLookupError });
    const postIds = (ownedPosts ?? []).map((row) => row.id as string);

    if (placeIds.length > 0) {
      await requireOk(
        'media_places',
        await admin.from('media').delete().eq('owner_type', 'place').in('owner_id', placeIds),
      );
      await requireOk(
        'likes_on_places',
        await admin.from('likes').delete().eq('target_type', 'place').in('target_id', placeIds),
      );
    }
    if (postIds.length > 0) {
      await requireOk(
        'media_posts',
        await admin.from('media').delete().eq('owner_type', 'post').in('owner_id', postIds),
      );
      await requireOk(
        'comments_on_posts',
        await admin.from('comments').delete().in('post_id', postIds),
      );
      await requireOk(
        'likes_on_posts',
        await admin.from('likes').delete().eq('target_type', 'post').in('target_id', postIds),
      );
    }

    await requireOk(
      'comments_authored',
      await admin.from('comments').delete().eq('author_id', userId),
    );
    await requireOk('posts', await admin.from('posts').delete().eq('author_id', userId));
    await requireOk('likes', await admin.from('likes').delete().eq('user_id', userId));
    await requireOk(
      'saved_places',
      await admin.from('saved_places').delete().eq('user_id', userId),
    );
    await requireOk(
      'saved_collections',
      await admin.from('saved_collections').delete().eq('user_id', userId),
    );

    const { data: ownedCollections, error: collectionsLookupError } = await admin
      .from('collections')
      .select('id')
      .eq('owner_id', userId);
    await requireOk('collections_lookup', { error: collectionsLookupError });
    const collectionIds = (ownedCollections ?? []).map((row) => row.id as string);
    if (collectionIds.length > 0) {
      await requireOk(
        'collection_places',
        await admin.from('collection_places').delete().in('collection_id', collectionIds),
      );
      await requireOk(
        'saved_collections_of_owned',
        await admin.from('saved_collections').delete().in('collection_id', collectionIds),
      );
    }
    await requireOk(
      'collections',
      await admin.from('collections').delete().eq('owner_id', userId),
    );
    await requireOk(
      'follows',
      await admin.from('user_follows').delete().or(
        `follower_id.eq.${userId},following_id.eq.${userId}`,
      ),
    );
    await requireOk(
      'blocks',
      await admin.from('user_blocks').delete().or(
        `blocker_id.eq.${userId},blocked_id.eq.${userId}`,
      ),
    );
    await requireOk(
      'notifications',
      await admin.from('notifications').delete().eq('recipient_id', userId),
    );
    await requireOk(
      'notification_preferences',
      await admin.from('notification_preferences').delete().eq('user_id', userId),
    );
    await requireOk(
      'reports',
      await admin.from('reports').delete().eq('reporter_id', userId),
    );
    await requireOk(
      'activity_events',
      await admin.from('activity_events').delete().eq('actor_id', userId),
    );
    await requireOk(
      'pending_uploads',
      await admin.from('cloudinary_pending_uploads').delete().eq('user_id', userId),
    );

    if (placeIds.length > 0) {
      await requireOk(
        'place_categories',
        await admin.from('place_categories').delete().in('place_id', placeIds),
      );
      await requireOk(
        'places',
        await admin.from('places').delete().eq('created_by', userId),
      );
    }

    await requireOk('media_created', await admin.from('media').delete().eq('created_by', userId));
    await requireOk('profile', await admin.from('profiles').delete().eq('id', userId));

    const { error: authError } = await admin.auth.admin.deleteUser(userId);
    if (authError) {
      return NextResponse.json({ error: authError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      cloudinaryAssetsRemoved: cloudinaryCleanup.attempted,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'delete_failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
