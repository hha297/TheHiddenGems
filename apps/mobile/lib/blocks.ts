import { getMobileSupabaseClient } from '@/lib/supabase';

export type BlockedUser = {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export async function blockUser(userId: string): Promise<void> {
  const supabase = getMobileSupabaseClient();
  const { error } = await supabase.rpc('block_user', { target_user_id: userId });
  if (error) throw new Error(error.message);
}

export async function unblockUser(userId: string): Promise<void> {
  const supabase = getMobileSupabaseClient();
  const { error } = await supabase.rpc('unblock_user', { target_user_id: userId });
  if (error) throw new Error(error.message);
}

export async function listBlockedUsers(): Promise<BlockedUser[]> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: blocks, error } = await supabase
    .from('user_blocks')
    .select('blocked_id')
    .eq('blocker_id', user.id)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);

  const ids = (blocks ?? []).map((row) => row.blocked_id as string).filter(Boolean);
  if (ids.length === 0) return [];

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .in('id', ids);

  const byId = new Map(
    ((profiles ?? []) as Array<{
      id: string;
      username: string;
      display_name: string | null;
      avatar_url: string | null;
    }>).map((profile) => [profile.id, profile]),
  );

  return ids
    .map((id) => byId.get(id))
    .filter((profile): profile is NonNullable<typeof profile> => Boolean(profile))
    .map((profile) => ({
      id: profile.id,
      username: profile.username,
      displayName: profile.display_name,
      avatarUrl: profile.avatar_url,
    }));
}
