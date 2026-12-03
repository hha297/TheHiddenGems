import type { AccountCollection, AccountContribution } from '@/lib/account';
import {
  isCollectionColorKey,
  isCollectionIconKey,
} from '@/lib/collection-style';
import { createClient } from '@/lib/supabase/client';

/** Public contributions for a user (published + approved + public visibility). */
export async function fetchPublicContributionsForUser(
  userId: string,
  options?: { limit?: number; offset?: number },
): Promise<{ items: AccountContribution[]; total: number }> {
  const supabase = createClient();
  const limit = Math.min(Math.max(options?.limit ?? 24, 1), 48);
  const offset = Math.max(options?.offset ?? 0, 0);

  const { data, count, error } = await supabase
    .from('posts')
    .select(
      'id, title, body, created_at, status, moderation_status, place_id, places(slug, name)',
      { count: 'exact' },
    )
    .eq('author_id', userId)
    .eq('status', 'published')
    .eq('moderation_status', 'approved')
    .eq('visibility', 'public')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw new Error(error.message || 'Failed to load contributions');

  const items: AccountContribution[] = (data ?? []).map((row) => {
    const place = row.places as
      | { slug?: string; name?: string }
      | { slug?: string; name?: string }[]
      | null;
    const placeRow = Array.isArray(place) ? place[0] : place;
    return {
      id: row.id as string,
      title: (row.title as string | null) ?? null,
      body: (row.body as string | null) ?? null,
      createdAt: row.created_at as string,
      status: row.status as string,
      moderationStatus: row.moderation_status as string,
      placeId: row.place_id as string,
      placeSlug: placeRow?.slug ?? '',
      placeName: placeRow?.name ?? 'Place',
    };
  });

  return { items, total: count ?? items.length };
}

/** Owner-visible contributions (includes non-public for own profile). */
export async function fetchOwnerContributionsForUser(
  options?: { limit?: number; offset?: number },
): Promise<{ items: AccountContribution[]; total: number }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { items: [], total: 0 };

  const limit = Math.min(Math.max(options?.limit ?? 24, 1), 48);
  const offset = Math.max(options?.offset ?? 0, 0);

  const { data, count, error } = await supabase
    .from('posts')
    .select(
      'id, title, body, created_at, status, moderation_status, place_id, places(slug, name)',
      { count: 'exact' },
    )
    .eq('author_id', user.id)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw new Error(error.message || 'Failed to load contributions');

  const items: AccountContribution[] = (data ?? []).map((row) => {
    const place = row.places as
      | { slug?: string; name?: string }
      | { slug?: string; name?: string }[]
      | null;
    const placeRow = Array.isArray(place) ? place[0] : place;
    return {
      id: row.id as string,
      title: (row.title as string | null) ?? null,
      body: (row.body as string | null) ?? null,
      createdAt: row.created_at as string,
      status: row.status as string,
      moderationStatus: row.moderation_status as string,
      placeId: row.place_id as string,
      placeSlug: placeRow?.slug ?? '',
      placeName: placeRow?.name ?? 'Place',
    };
  });

  return { items, total: count ?? items.length };
}

export async function fetchPublicCollectionsForUser(
  userId: string,
): Promise<AccountCollection[]> {
  const supabase = createClient();
  const { data: cols, error } = await supabase
    .from('collections')
    .select(
      'id, name, description, is_default, is_public, visibility, icon_key, color_key, cover_image_url',
    )
    .eq('owner_id', userId)
    .eq('visibility', 'public')
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message || 'Failed to load collections');
  if (!cols?.length) return [];

  const ids = cols.map((col) => col.id as string);
  const { data: links } = await supabase
    .from('collection_places')
    .select('collection_id')
    .in('collection_id', ids);

  const counts = new Map<string, number>();
  for (const link of links ?? []) {
    const id = link.collection_id as string;
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }

  return cols.map((col) => {
    const iconRaw = (col.icon_key as string | null) ?? 'bookmark';
    const colorRaw = (col.color_key as string | null) ?? 'forest';
    const visibility =
      col.visibility === 'public' || col.visibility === 'unlisted' || col.visibility === 'private'
        ? col.visibility
        : 'public';
    return {
      id: col.id as string,
      name: col.name as string,
      description: (col.description as string | null) ?? null,
      isDefault: Boolean(col.is_default),
      isPublic: visibility === 'public',
      visibility,
      iconKey: isCollectionIconKey(iconRaw) ? iconRaw : 'bookmark',
      colorKey: isCollectionColorKey(colorRaw) ? colorRaw : 'forest',
      coverImageUrl: (col.cover_image_url as string | null) ?? null,
      placeCount: counts.get(col.id as string) ?? 0,
    };
  });
}

export async function countPublicCollectionsForUser(userId: string): Promise<number> {
  const supabase = createClient();
  const { count } = await supabase
    .from('collections')
    .select('*', { count: 'exact', head: true })
    .eq('owner_id', userId)
    .eq('visibility', 'public');
  return count ?? 0;
}
