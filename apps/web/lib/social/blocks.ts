import { createClient } from '@/lib/supabase/client';
import { toPublicUserSummary } from '@/lib/social/follows';
import type { PublicUserSummary } from '@/lib/social/types';

export async function blockUser(userId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc('block_user', { target_user_id: userId });
  if (error) throw new Error(error.message || 'Failed to block');
}

export async function unblockUser(userId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc('unblock_user', { target_user_id: userId });
  if (error) throw new Error(error.message || 'Failed to unblock');
}

export async function listBlockedUsers(): Promise<PublicUserSummary[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data: blocks, error } = await supabase
    .from('user_blocks')
    .select('blocked_id')
    .eq('blocker_id', user.id)
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message || 'Failed to load blocked users');

  const ids = (blocks ?? []).map((row) => row.blocked_id as string).filter(Boolean);
  if (ids.length === 0) return [];

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url, bio')
    .in('id', ids);

  const byId = new Map(
    (profiles ?? [])
      .map((row) => toPublicUserSummary(row as Parameters<typeof toPublicUserSummary>[0]))
      .filter((u): u is PublicUserSummary => Boolean(u))
      .map((u) => [u.id, u]),
  );

  return ids.map((id) => byId.get(id)).filter((u): u is PublicUserSummary => Boolean(u));
}