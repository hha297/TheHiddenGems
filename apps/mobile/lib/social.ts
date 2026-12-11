import { getMobileSupabaseClient } from '@/lib/supabase';

export type FeedItem = {
  id: string;
  eventType: 'place_created' | 'post_created' | 'collection_published';
  createdAt: string;
  actorUsername: string;
  actorDisplayName: string;
  actorAvatarUrl: string | null;
  placeSlug: string | null;
  placeName: string | null;
  collectionTitle: string | null;
  coverUrl: string | null;
};

export type NotificationRow = {
  id: string;
  type: string;
  isRead: boolean;
  createdAt: string;
  entityType: string | null;
  entityId: string | null;
  actorUsername: string | null;
  actorDisplayName: string | null;
  placeSlug: string | null;
  placeName: string | null;
  message: string | null;
};

export async function fetchFollowingFeed(params?: {
  limit?: number;
  offset?: number;
}): Promise<{ items: FeedItem[]; total: number }> {
  const supabase = getMobileSupabaseClient();
  const limit = Math.min(Math.max(params?.limit ?? 20, 1), 50);
  const offset = Math.max(params?.offset ?? 0, 0);
  const { data, error } = await supabase.rpc('following_feed', {
    page_limit: limit,
    page_offset: offset,
  });
  if (error) throw new Error(error.message);

  const rows = (data ?? []) as Array<{
    id: string;
    event_type: FeedItem['eventType'];
    created_at: string;
    actor_username: string | null;
    actor_display_name: string | null;
    actor_avatar_url: string | null;
    place_slug: string | null;
    place_name: string | null;
    collection_title?: string | null;
    cover_url: string | null;
    total_count: number | string;
  }>;

  const total = Number(rows[0]?.total_count) || 0;
  const items = rows
    .filter((row) => row.actor_username?.trim())
    .map((row) => ({
      id: row.id,
      eventType: row.event_type,
      createdAt: row.created_at,
      actorUsername: row.actor_username!.trim(),
      actorDisplayName: row.actor_display_name?.trim() || row.actor_username!.trim(),
      actorAvatarUrl: row.actor_avatar_url,
      placeSlug: row.place_slug,
      placeName: row.place_name,
      collectionTitle: row.collection_title ?? null,
      coverUrl: row.cover_url,
    }));

  return { items, total };
}

export async function listNotifications(limit = 40): Promise<NotificationRow[]> {
  const supabase = getMobileSupabaseClient();
  const { data, error } = await supabase
    .from('notifications')
    .select('id, type, actor_id, entity_type, entity_id, is_read, created_at, payload')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);

  const rows = data ?? [];
  const actorIds = [
    ...new Set(rows.map((row) => row.actor_id as string | null).filter(Boolean)),
  ] as string[];

  const { data: profiles } =
    actorIds.length > 0
      ? await supabase
          .from('profiles')
          .select('id, username, display_name')
          .in('id', actorIds)
      : { data: [] as Array<{ id: string; username: string | null; display_name: string | null }> };

  const actors = new Map(
    ((profiles ?? []) as Array<{ id: string; username: string | null; display_name: string | null }>).map(
      (profile) => [profile.id, profile],
    ),
  );

  return rows.map((row) => {
    const actor = row.actor_id ? actors.get(row.actor_id as string) : null;
    const payload =
      row.payload && typeof row.payload === 'object'
        ? (row.payload as Record<string, unknown>)
        : {};
    return {
      id: row.id as string,
      type: row.type as string,
      isRead: Boolean(row.is_read),
      createdAt: row.created_at as string,
      entityType: (row.entity_type as string | null) ?? null,
      entityId: (row.entity_id as string | null) ?? null,
      actorUsername: actor?.username ?? null,
      actorDisplayName: actor?.display_name ?? null,
      placeSlug: typeof payload.placeSlug === 'string' ? payload.placeSlug : null,
      placeName: typeof payload.placeName === 'string' ? payload.placeName : null,
      message: typeof payload.message === 'string' ? payload.message : null,
    };
  });
}

export async function markAllNotificationsRead(): Promise<void> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('recipient_id', user.id)
    .eq('is_read', false);
  if (error) throw new Error(error.message);
}

export async function markNotificationRead(id: string): Promise<void> {
  const supabase = getMobileSupabaseClient();
  const { error } = await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function followUser(userId: string): Promise<void> {
  const supabase = getMobileSupabaseClient();
  const { error } = await supabase.rpc('follow_user', { target_user_id: userId });
  if (error) throw new Error(error.message);
}

export async function unfollowUser(userId: string): Promise<void> {
  const supabase = getMobileSupabaseClient();
  const { error } = await supabase.rpc('unfollow_user', { target_user_id: userId });
  if (error) throw new Error(error.message);
}

export async function fetchPublicProfile(username: string) {
  const supabase = getMobileSupabaseClient();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url, bio')
    .eq('username', username)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  let following = false;
  if (user && user.id !== data.id) {
    const { data: follow } = await supabase
      .from('user_follows')
      .select('follower_id')
      .eq('follower_id', user.id)
      .eq('following_id', data.id)
      .maybeSingle();
    following = Boolean(follow);
  }

  const { count: placeCount } = await supabase
    .from('places')
    .select('id', { count: 'exact', head: true })
    .eq('created_by', data.id)
    .eq('status', 'published')
    .eq('moderation_status', 'approved');

  return {
    id: data.id as string,
    username: data.username as string,
    displayName: (data.display_name as string | null) ?? null,
    avatarUrl: (data.avatar_url as string | null) ?? null,
    bio: (data.bio as string | null) ?? null,
    following,
    placeCount: placeCount ?? 0,
    isSelf: user?.id === data.id,
  };
}
