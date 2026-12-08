import { NextResponse } from 'next/server';
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitHeaders,
} from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';

/**
 * Download a JSON export of the signed-in user's personal data.
 * Does not include other users' private information.
 */
export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const limited = checkRateLimit({
    key: `account-export:${user.id}:${clientIpFromRequest(request)}`,
    limit: 5,
    windowMs: 60 * 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  const [
    profile,
    places,
    posts,
    comments,
    collections,
    collectionPlaces,
    saved,
    savedCollections,
    likes,
    prefs,
    followsOut,
    followsIn,
    blocks,
    media,
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select(
        'id, username, display_name, bio, avatar_url, cover_image_url, created_at, updated_at, role',
      )
      .eq('id', user.id)
      .maybeSingle(),
    supabase
      .from('places')
      .select(
        'id, slug, name, description, locality, region, country_code, address_line, status, moderation_status, created_at, updated_at',
      )
      .eq('created_by', user.id),
    supabase
      .from('posts')
      .select(
        'id, place_id, title, body, visibility, status, moderation_status, created_at, updated_at',
      )
      .eq('author_id', user.id),
    supabase
      .from('comments')
      .select('id, post_id, body, moderation_status, created_at, updated_at')
      .eq('author_id', user.id),
    supabase
      .from('collections')
      .select(
        'id, name, description, visibility, is_public, cover_image_url, created_at, updated_at',
      )
      .eq('owner_id', user.id),
    supabase
      .from('collection_places')
      .select('collection_id, place_id, sort_order, added_at'),
    supabase.from('saved_places').select('place_id, created_at').eq('user_id', user.id),
    supabase
      .from('saved_collections')
      .select('collection_id, created_at')
      .eq('user_id', user.id),
    supabase
      .from('likes')
      .select('target_type, target_id, created_at')
      .eq('user_id', user.id),
    supabase
      .from('notification_preferences')
      .select(
        'new_followers, followed_activity, contribution_likes, contribution_comments, place_contributions, updated_at',
      )
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase.from('user_follows').select('following_id, created_at').eq('follower_id', user.id),
    supabase.from('user_follows').select('follower_id, created_at').eq('following_id', user.id),
    supabase.from('user_blocks').select('blocked_id, created_at').eq('blocker_id', user.id),
    supabase
      .from('media')
      .select(
        'id, owner_type, owner_id, kind, cloudinary_public_id, url, width, height, mime_type, bytes, alt_text, sort_order, created_at',
      )
      .eq('created_by', user.id),
  ]);

  const ownedCollectionIds = new Set((collections.data ?? []).map((row) => row.id as string));
  const ownedCollectionPlaces = (collectionPlaces.data ?? []).filter((row) =>
    ownedCollectionIds.has(row.collection_id as string),
  );

  const payload = {
    exportedAt: new Date().toISOString(),
    formatVersion: 2,
    account: {
      id: user.id,
      email: user.email ?? null,
      emailConfirmedAt: user.email_confirmed_at ?? null,
      createdAt: user.created_at,
      providers: (user.identities ?? []).map((identity) => identity.provider),
    },
    profile: profile.data ?? null,
    places: places.data ?? [],
    contributions: posts.data ?? [],
    comments: comments.data ?? [],
    collections: collections.data ?? [],
    collectionPlaces: ownedCollectionPlaces,
    savedPlaces: saved.data ?? [],
    savedCollections: savedCollections.data ?? [],
    likes: likes.data ?? [],
    media: media.data ?? [],
    notificationPreferences: prefs.data ?? null,
    following: followsOut.data ?? [],
    followers: followsIn.data ?? [],
    blockedUsers: blocks.data ?? [],
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="hiddengems-export-${user.id.slice(0, 8)}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
