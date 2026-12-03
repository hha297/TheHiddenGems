import { NextResponse } from 'next/server';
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
    // Order matters: remove dependent rows before places (FK restrict on created_by).
    const { data: ownedPlaces } = await admin
      .from('places')
      .select('id')
      .eq('created_by', userId);
    const placeIds = (ownedPlaces ?? []).map((row) => row.id as string);

    const { data: ownedPosts } = await admin
      .from('posts')
      .select('id')
      .eq('author_id', userId);
    const postIds = (ownedPosts ?? []).map((row) => row.id as string);

    if (placeIds.length > 0) {
      await admin.from('media').delete().eq('owner_type', 'place').in('owner_id', placeIds);
    }
    if (postIds.length > 0) {
      await admin.from('media').delete().eq('owner_type', 'post').in('owner_id', postIds);
      await admin.from('comments').delete().in('post_id', postIds);
    }

    await admin.from('comments').delete().eq('author_id', userId);
    await admin.from('posts').delete().eq('author_id', userId);
    await admin.from('likes').delete().eq('user_id', userId);
    await admin.from('saved_places').delete().eq('user_id', userId);
    const { data: ownedCollections } = await admin
      .from('collections')
      .select('id')
      .eq('owner_id', userId);
    const collectionIds = (ownedCollections ?? []).map((row) => row.id as string);
    if (collectionIds.length > 0) {
      await admin.from('collection_places').delete().in('collection_id', collectionIds);
    }
    await admin.from('collections').delete().eq('owner_id', userId);
    await admin.from('user_follows').delete().or(
      `follower_id.eq.${userId},following_id.eq.${userId}`,
    );
    await admin.from('user_blocks').delete().or(
      `blocker_id.eq.${userId},blocked_id.eq.${userId}`,
    );
    await admin.from('notifications').delete().eq('recipient_id', userId);
    await admin.from('notification_preferences').delete().eq('user_id', userId);
    await admin.from('reports').delete().eq('reporter_id', userId);
    await admin.from('activity_events').delete().eq('actor_id', userId);

    if (placeIds.length > 0) {
      await admin.from('place_categories').delete().in('place_id', placeIds);
      await admin.from('places').delete().eq('created_by', userId);
    }

    await admin.from('media').delete().eq('created_by', userId);
    await admin.from('profiles').delete().eq('id', userId);

    const { error: authError } = await admin.auth.admin.deleteUser(userId);
    if (authError) {
      return NextResponse.json({ error: authError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'delete_failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
