import { getMobileSupabaseClient } from '@/lib/supabase';

export type NotificationPreferences = {
  newFollowers: boolean;
  followedActivity: boolean;
  contributionLikes: boolean;
  contributionComments: boolean;
  placeContributions: boolean;
};

const DEFAULTS: NotificationPreferences = {
  newFollowers: true,
  followedActivity: true,
  contributionLikes: true,
  contributionComments: true,
  placeContributions: true,
};

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ...DEFAULTS };

  const { data, error } = await supabase
    .from('notification_preferences')
    .select(
      'new_followers, followed_activity, contribution_likes, contribution_comments, place_contributions',
    )
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return { ...DEFAULTS };

  return {
    newFollowers: Boolean(data.new_followers),
    followedActivity: Boolean(data.followed_activity),
    contributionLikes: (data.contribution_likes as boolean | null) ?? true,
    contributionComments: (data.contribution_comments as boolean | null) ?? true,
    placeContributions: (data.place_contributions as boolean | null) ?? true,
  };
}

export async function updateNotificationPreferences(
  prefs: Partial<NotificationPreferences>,
): Promise<NotificationPreferences> {
  const supabase = getMobileSupabaseClient();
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
  if (error) throw new Error(error.message);

  return {
    newFollowers: next.new_followers,
    followedActivity: next.followed_activity,
    contributionLikes: next.contribution_likes,
    contributionComments: next.contribution_comments,
    placeContributions: next.place_contributions,
  };
}
