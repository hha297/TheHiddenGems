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
    saved,
    likes,
    prefs,
    followsOut,
    followsIn,
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, username, display_name, bio, avatar_url, created_at, updated_at, role')
      .eq('id', user.id)
      .maybeSingle(),
    supabase
      .from('places')
      .select(
        'id, slug, name, description, locality, region, country_code, status, moderation_status, created_at, updated_at',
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
      .select('id, name, description, is_public, created_at, updated_at')
      .eq('owner_id', user.id),
    supabase.from('saved_places').select('place_id, created_at').eq('user_id', user.id),
    supabase
      .from('likes')
      .select('target_type, target_id, created_at')
      .eq('user_id', user.id),
    supabase
      .from('notification_preferences')
      .select('new_followers, followed_activity, updated_at')
      .eq('user_id', user.id)
      .maybeSingle(),
    supabase.from('user_follows').select('following_id, created_at').eq('follower_id', user.id),
    supabase.from('user_follows').select('follower_id, created_at').eq('following_id', user.id),
  ]);

  const payload = {
    exportedAt: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email ?? null,
      createdAt: user.created_at,
      providers: (user.identities ?? []).map((identity) => identity.provider),
    },
    profile: profile.data ?? null,
    places: places.data ?? [],
    contributions: posts.data ?? [],
    comments: comments.data ?? [],
    collections: collections.data ?? [],
    savedPlaces: saved.data ?? [],
    likes: likes.data ?? [],
    notificationPreferences: prefs.data ?? null,
    following: followsOut.data ?? [],
    followers: followsIn.data ?? [],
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
