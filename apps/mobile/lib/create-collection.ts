import { getMobileSupabaseClient } from '@/lib/supabase';

export async function createCollection(input: {
  name: string;
  description?: string | null;
  visibility?: 'private' | 'unlisted' | 'public';
}): Promise<{ id: string }> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  const name = input.name.trim();
  if (!name || name.length > 80) throw new Error('invalid_name');

  const { data, error } = await supabase
    .from('collections')
    .insert({
      owner_id: user.id,
      name,
      description: input.description?.trim() || null,
      is_default: false,
      visibility: input.visibility ?? 'private',
      icon_key: 'bookmark',
      color_key: 'forest',
    })
    .select('id')
    .single();

  if (error || !data) throw new Error(error?.message || 'create_failed');
  return { id: data.id as string };
}
