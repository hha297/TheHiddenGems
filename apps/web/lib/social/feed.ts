import { createClient } from '@/lib/supabase/client';
import type { ActivityFeedItem } from '@/lib/social/types';

type FollowingFeedRow = {
  id: string;
  actor_id: string;
  event_type: 'place_created' | 'post_created' | 'collection_published';
  entity_type: 'place' | 'post' | 'collection';
  entity_id: string;
  place_id: string | null;
  created_at: string;
  actor_username: string | null;
  actor_display_name: string | null;
  actor_avatar_url: string | null;
  place_slug: string | null;
  place_name: string | null;
  place_locality: string | null;
  place_region: string | null;
  place_country_code: string | null;
  cover_url: string | null;
  collection_title?: string | null;
  total_count: number | string;
};

function mapFeedRow(row: FollowingFeedRow): ActivityFeedItem | null {
  const username = row.actor_username?.trim();
  if (!username) return null;

  const place =
    row.place_slug && row.place_name
      ? {
          slug: row.place_slug,
          name: row.place_name,
          locality: row.place_locality,
          region: row.place_region,
          countryCode: row.place_country_code,
          coverUrl: row.cover_url,
        }
      : null;

  return {
    id: row.id,
    actorId: row.actor_id,
    eventType: row.event_type,
    entityType: row.entity_type,
    entityId: row.entity_id,
    placeId: row.place_id,
    createdAt: row.created_at,
    actor: {
      id: row.actor_id,
      username,
      displayName: row.actor_display_name?.trim() || username,
      avatarUrl: row.actor_avatar_url?.trim() || null,
    },
    place,
    collectionTitle: row.collection_title?.trim() || null,
  };
}

export async function fetchFollowingFeed(params?: {
  limit?: number;
  offset?: number;
}): Promise<{ items: ActivityFeedItem[]; total: number }> {
  const supabase = createClient();
  const limit = Math.min(Math.max(params?.limit ?? 20, 1), 50);
  const offset = Math.max(params?.offset ?? 0, 0);

  const { data, error } = await supabase.rpc('following_feed', {
    page_limit: limit,
    page_offset: offset,
  });

  if (error) throw new Error(error.message || 'Failed to load feed');

  const rows = (data ?? []) as FollowingFeedRow[];
  const total = Number(rows[0]?.total_count) || 0;
  const items = rows
    .map((row) => mapFeedRow(row))
    .filter((item): item is ActivityFeedItem => Boolean(item));

  return { items, total };
}