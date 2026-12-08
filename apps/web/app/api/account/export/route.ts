import { NextResponse } from 'next/server';
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitHeaders,
} from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';

type QueryResult<T> = {
  data: T | null;
  error: { message: string } | null;
};

function requireQuery<T>(label: string, result: QueryResult<T>): T {
  if (result.error) {
    throw new Error(`${label}: ${result.error.message}`);
  }
  return result.data as T;
}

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

  try {
    const [
      profile,
      places,
      posts,
      comments,
      collections,
      saved,
      savedCollections,
      likes,
      prefs,
      followsOut,
      followsIn,
      blocks,
      media,
      reportsFiled,
      notifications,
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
          'id, slug, name, description, locality, region, country_code, address_line, location, status, moderation_status, created_at, updated_at',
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
          'id, name, description, visibility, is_public, is_default, cover_image_url, save_count, published_at, featured_at, created_at, updated_at',
        )
        .eq('owner_id', user.id),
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
      supabase
        .from('reports')
        .select('id, target_type, target_id, reason, details, status, created_at')
        .eq('reporter_id', user.id),
      supabase
        .from('notifications')
        .select('id, type, actor_id, entity_type, entity_id, is_read, created_at')
        .eq('recipient_id', user.id)
        .order('created_at', { ascending: false })
        .limit(500),
    ]);

    const ownedPlaces = requireQuery('places', places) ?? [];
    const ownedPlaceIds = ownedPlaces.map((row) => row.id as string);
    const ownedCollections = requireQuery('collections', collections) ?? [];
    const ownedCollectionIds = ownedCollections.map((row) => row.id as string);

    let placeCategories: unknown[] = [];
    if (ownedPlaceIds.length > 0) {
      const categoryResult = await supabase
        .from('place_categories')
        .select('place_id, category_id, categories(slug)')
        .in('place_id', ownedPlaceIds);
      placeCategories = requireQuery('place_categories', categoryResult) ?? [];
    }

    let ownedCollectionPlaces: Array<{
      collection_id: string;
      place_id: string;
      sort_order: number;
      added_at: string;
    }> = [];
    if (ownedCollectionIds.length > 0) {
      const collectionPlaces = await supabase
        .from('collection_places')
        .select('collection_id, place_id, sort_order, added_at')
        .in('collection_id', ownedCollectionIds)
        .order('sort_order', { ascending: true });
      ownedCollectionPlaces = requireQuery('collection_places', collectionPlaces) ?? [];
    }

    let itineraryDays: unknown[] = [];
    let itineraryDayPlaces: unknown[] = [];
    if (ownedCollectionIds.length > 0) {
      const daysResult = await supabase
        .from('collection_itinerary_days')
        .select('id, collection_id, day_index, title, notes, travel_mode, created_at, updated_at')
        .in('collection_id', ownedCollectionIds)
        .order('day_index', { ascending: true });
      itineraryDays = requireQuery('collection_itinerary_days', daysResult) ?? [];
      const dayIds = itineraryDays
        .map((row) => (row as { id?: string }).id)
        .filter((id): id is string => Boolean(id));
      if (dayIds.length > 0) {
        const dayPlacesResult = await supabase
          .from('collection_itinerary_day_places')
          .select('day_id, place_id, sort_order, created_at')
          .in('day_id', dayIds)
          .order('sort_order', { ascending: true });
        itineraryDayPlaces =
          requireQuery('collection_itinerary_day_places', dayPlacesResult) ?? [];
      }
    }

    const payload = {
      exportedAt: new Date().toISOString(),
      formatVersion: 4,
      account: {
        id: user.id,
        email: user.email ?? null,
        emailConfirmedAt: user.email_confirmed_at ?? null,
        createdAt: user.created_at,
        providers: (user.identities ?? []).map((identity) => identity.provider),
      },
      profile: requireQuery('profile', profile),
      places: ownedPlaces,
      placeCategories,
      contributions: requireQuery('posts', posts) ?? [],
      comments: requireQuery('comments', comments) ?? [],
      collections: ownedCollections,
      collectionPlaces: ownedCollectionPlaces,
      collectionItineraryDays: itineraryDays,
      collectionItineraryDayPlaces: itineraryDayPlaces,
      savedPlaces: requireQuery('saved_places', saved) ?? [],
      savedCollections: requireQuery('saved_collections', savedCollections) ?? [],
      likes: requireQuery('likes', likes) ?? [],
      media: requireQuery('media', media) ?? [],
      notificationPreferences: requireQuery('notification_preferences', prefs),
      notifications: requireQuery('notifications', notifications) ?? [],
      following: requireQuery('following', followsOut) ?? [],
      followers: requireQuery('followers', followsIn) ?? [],
      blockedUsers: requireQuery('blocked_users', blocks) ?? [],
      reportsFiled: requireQuery('reports', reportsFiled) ?? [],
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="hiddengems-export-${user.id.slice(0, 8)}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    console.error('[account.export] failed', err instanceof Error ? err.message : err);
    return NextResponse.json({ error: 'export_failed' }, { status: 500 });
  }
}
