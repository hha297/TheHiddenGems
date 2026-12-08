import { createClient } from '@/lib/supabase/client';
import { toPublicUserSummary } from '@/lib/social/follows';
import type { NotificationItem } from '@/lib/social/types';

export type NotificationPreferences = {
  newFollowers: boolean;
  followedActivity: boolean;
  contributionLikes: boolean;
  contributionComments: boolean;
  placeContributions: boolean;
};

function mapNotificationRow(
  row: {
    id: string;
    type: NotificationItem['type'];
    entity_type: NotificationItem['entityType'];
    entity_id: string | null;
    is_read: boolean;
    created_at: string;
    actor_id: string | null;
    payload?: Record<string, unknown> | null;
  },
  actor: ReturnType<typeof toPublicUserSummary>,
): NotificationItem {
  const raw = row.payload && typeof row.payload === 'object' ? row.payload : {};
  const payload: NotificationItem['payload'] = {};
  if (typeof raw.message === 'string') payload.message = raw.message;
  if (typeof raw.publicReason === 'string') payload.publicReason = raw.publicReason;
  if (typeof raw.publicExplanation === 'string') {
    payload.publicExplanation = raw.publicExplanation;
  }
  if (typeof raw.placeName === 'string') payload.placeName = raw.placeName;
  if (typeof raw.placeSlug === 'string') payload.placeSlug = raw.placeSlug;

  return {
    id: row.id,
    type: row.type,
    actor,
    entityType: row.entity_type,
    entityId: row.entity_id,
    isRead: row.is_read,
    createdAt: row.created_at,
    payload,
  };
}

export async function listNotifications(params?: {
  limit?: number;
  offset?: number;
}): Promise<NotificationItem[]> {
  const supabase = createClient();
  const limit = Math.min(Math.max(params?.limit ?? 30, 1), 50);
  const offset = Math.max(params?.offset ?? 0, 0);

  const { data, error } = await supabase
    .from('notifications')
    .select('id, type, actor_id, entity_type, entity_id, is_read, created_at, payload')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw new Error(error.message || 'Failed to load notifications');

  const rows = data ?? [];
  const actorIds = [
    ...new Set(rows.map((row) => row.actor_id as string | null).filter(Boolean)),
  ] as string[];

  let actors = new Map<string, ReturnType<typeof toPublicUserSummary>>();
  if (actorIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, bio')
      .in('id', actorIds);
    actors = new Map(
      (profiles ?? []).map((row) => {
        const summary = toPublicUserSummary(row as Parameters<typeof toPublicUserSummary>[0]);
        return [row.id as string, summary] as const;
      }),
    );
  }

  return rows.map((row) =>
    mapNotificationRow(
      row as Parameters<typeof mapNotificationRow>[0],
      row.actor_id ? actors.get(row.actor_id as string) ?? null : null,
    ),
  );
}

export async function getUnreadNotificationCount(): Promise<number> {
  const supabase = createClient();
  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('is_read', false);

  if (error) throw new Error(error.message || 'Failed to load count');
  return count ?? 0;
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId);
  if (error) throw new Error(error.message || 'Failed to mark read');
}

export async function markAllNotificationsRead(): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('recipient_id', user.id)
    .eq('is_read', false);

  if (error) throw new Error(error.message || 'Failed to mark all read');
}

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      newFollowers: true,
      followedActivity: true,
      contributionLikes: true,
      contributionComments: true,
      placeContributions: true,
    };
  }

  const { data, error } = await supabase
    .from('notification_preferences')
    .select(
      'new_followers, followed_activity, contribution_likes, contribution_comments, place_contributions',
    )
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) throw new Error(error.message || 'Failed to load preferences');

  if (!data) {
    return {
      newFollowers: true,
      followedActivity: true,
      contributionLikes: true,
      contributionComments: true,
      placeContributions: true,
    };
  }

  return {
    newFollowers: data.new_followers as boolean,
    followedActivity: data.followed_activity as boolean,
    contributionLikes: (data.contribution_likes as boolean | null) ?? true,
    contributionComments: (data.contribution_comments as boolean | null) ?? true,
    placeContributions: (data.place_contributions as boolean | null) ?? true,
  };
}

export async function updateNotificationPreferences(
  prefs: Partial<NotificationPreferences>,
): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('unauthenticated');

  const current = await getNotificationPreferences();
  const next = {
    new_followers: prefs.newFollowers ?? current.newFollowers,
    followed_activity: prefs.followedActivity ?? current.followedActivity,
    contribution_likes: prefs.contributionLikes ?? current.contributionLikes,
    contribution_comments: prefs.contributionComments ?? current.contributionComments,
    place_contributions: prefs.placeContributions ?? current.placeContributions,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from('notification_preferences').upsert({
    user_id: user.id,
    ...next,
  });

  if (error) throw new Error(error.message || 'Failed to save preferences');
}