import type { SupabaseClient } from '@supabase/supabase-js';
import {
  canHideContent,
  canRestoreContent,
  toContentVisibilityLabel,
  type ContentVisibilityLabel,
} from '@/lib/admin/moderation-lifecycle';

export type ReportPerson = {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export type ReportTargetPreview = {
  kind: 'place' | 'post' | 'comment' | 'user' | 'media' | 'unknown';
  title: string;
  subtitle: string | null;
  body: string | null;
  coverUrl: string | null;
  href: string | null;
  /** Raw DB moderation_status */
  moderationStatus: string | null;
  /** Product label: published | hidden | deleted | pending */
  contentStatus: ContentVisibilityLabel;
  canHide: boolean;
  canRestore: boolean;
  placeStatus: string | null;
  locality: string | null;
  countryCode: string | null;
  owner: ReportPerson | null;
};

export type EnrichedReport = {
  id: string;
  targetType: string;
  targetId: string;
  reason: string;
  details: string | null;
  status: string;
  createdAt: string;
  reporter: ReportPerson | null;
  target: ReportTargetPreview;
};

type RawReport = {
  id: string;
  reporter_id: string;
  target_type: string;
  target_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
};

type ProfileRow = {
  id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
};

type PlaceRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  locality: string | null;
  country_code: string | null;
  status: string;
  moderation_status: string;
  created_by: string;
};

type PostRow = {
  id: string;
  place_id: string;
  author_id: string;
  title: string | null;
  body: string | null;
  moderation_status: string;
};

type CommentRow = {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  moderation_status: string | null;
};

type MediaRow = {
  id: string;
  owner_id: string;
  url: string;
  alt_text: string | null;
};

function toPerson(row: ProfileRow | undefined | null): ReportPerson | null {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
  };
}

function locationLine(locality: string | null, countryCode: string | null): string | null {
  const parts = [locality, countryCode?.toUpperCase()].filter(Boolean);
  return parts.length ? parts.join(', ') : null;
}

function firstCoverByOwner(rows: MediaRow[] | null | undefined): Map<string, string> {
  const map = new Map<string, string>();
  for (const row of rows ?? []) {
    if (!map.has(row.owner_id)) map.set(row.owner_id, row.url);
  }
  return map;
}

function withActionFlags(
  base: Omit<ReportTargetPreview, 'contentStatus' | 'canHide' | 'canRestore'>,
): ReportTargetPreview {
  const moderationStatus = base.moderationStatus;
  return {
    ...base,
    contentStatus: toContentVisibilityLabel(moderationStatus),
    canHide: canHideContent(moderationStatus),
    canRestore: canRestoreContent(moderationStatus),
  };
}

function unknownTarget(targetId: string): ReportTargetPreview {
  return withActionFlags({
    kind: 'unknown',
    title: 'Unavailable content',
    subtitle: targetId,
    body: null,
    coverUrl: null,
    href: null,
    moderationStatus: null,
    placeStatus: null,
    locality: null,
    countryCode: null,
    owner: null,
  });
}

/**
 * Hydrate open reports with reporter + target preview (name, cover, link).
 * Uses the service-role client so flagged/hidden rows remain visible to admins.
 */
export async function enrichModerationReports(
  admin: SupabaseClient,
  reports: RawReport[],
): Promise<EnrichedReport[]> {
  if (reports.length === 0) return [];

  const placeIds = new Set<string>();
  const postIds = new Set<string>();
  const commentIds = new Set<string>();
  const userIds = new Set<string>();
  const mediaIds = new Set<string>();
  const profileIds = new Set<string>();

  for (const report of reports) {
    profileIds.add(report.reporter_id);
    switch (report.target_type) {
      case 'place':
        placeIds.add(report.target_id);
        break;
      case 'post':
        postIds.add(report.target_id);
        break;
      case 'comment':
        commentIds.add(report.target_id);
        break;
      case 'user':
        userIds.add(report.target_id);
        profileIds.add(report.target_id);
        break;
      case 'media':
        mediaIds.add(report.target_id);
        break;
      default:
        break;
    }
  }

  const commentsRes =
    commentIds.size > 0
      ? await admin
          .from('comments')
          .select('id, post_id, author_id, body, moderation_status')
          .in('id', [...commentIds])
      : { data: [] as CommentRow[] };

  const comments = (commentsRes.data ?? []) as CommentRow[];
  for (const comment of comments) {
    postIds.add(comment.post_id);
    profileIds.add(comment.author_id);
  }

  const postsRes =
    postIds.size > 0
      ? await admin
          .from('posts')
          .select('id, place_id, author_id, title, body, moderation_status')
          .in('id', [...postIds])
      : { data: [] as PostRow[] };

  const posts = (postsRes.data ?? []) as PostRow[];
  for (const post of posts) {
    placeIds.add(post.place_id);
    profileIds.add(post.author_id);
  }

  const [placesRes, profilesRes, placeMediaRes, postMediaRes, mediaRes] = await Promise.all([
    placeIds.size > 0
      ? admin
          .from('places')
          .select(
            'id, slug, name, description, locality, country_code, status, moderation_status, created_by',
          )
          .in('id', [...placeIds])
      : Promise.resolve({ data: [] as PlaceRow[] }),
    profileIds.size > 0
      ? admin
          .from('profiles')
          .select('id, username, display_name, avatar_url')
          .in('id', [...profileIds])
      : Promise.resolve({ data: [] as ProfileRow[] }),
    placeIds.size > 0
      ? admin
          .from('media')
          .select('id, owner_id, url, alt_text')
          .eq('owner_type', 'place')
          .in('owner_id', [...placeIds])
          .order('sort_order', { ascending: true })
      : Promise.resolve({ data: [] as MediaRow[] }),
    postIds.size > 0
      ? admin
          .from('media')
          .select('id, owner_id, url, alt_text')
          .eq('owner_type', 'post')
          .in('owner_id', [...postIds])
          .order('sort_order', { ascending: true })
      : Promise.resolve({ data: [] as MediaRow[] }),
    mediaIds.size > 0
      ? admin
          .from('media')
          .select('id, owner_id, url, alt_text')
          .in('id', [...mediaIds])
      : Promise.resolve({ data: [] as MediaRow[] }),
  ]);

  const places = new Map(
    ((placesRes.data ?? []) as PlaceRow[]).map((row) => [row.id, row]),
  );
  const profiles = new Map(
    ((profilesRes.data ?? []) as ProfileRow[]).map((row) => [row.id, row]),
  );
  const postsById = new Map(posts.map((row) => [row.id, row]));
  const commentsById = new Map(comments.map((row) => [row.id, row]));
  const placeCovers = firstCoverByOwner(placeMediaRes.data as MediaRow[] | null);
  const postCovers = firstCoverByOwner(postMediaRes.data as MediaRow[] | null);
  const mediaById = new Map(
    ((mediaRes.data ?? []) as MediaRow[]).map((row) => [row.id, row]),
  );

  for (const place of places.values()) {
    profileIds.add(place.created_by);
  }

  // Owner profiles for places may not have been in the first profile batch.
  const missingOwnerIds = [...places.values()]
    .map((p) => p.created_by)
    .filter((id) => !profiles.has(id));
  if (missingOwnerIds.length > 0) {
    const { data: extraProfiles } = await admin
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .in('id', missingOwnerIds);
    for (const row of (extraProfiles ?? []) as ProfileRow[]) {
      profiles.set(row.id, row);
    }
  }

  return reports.map((report) => {
    const reporter = toPerson(profiles.get(report.reporter_id));
    let target = unknownTarget(report.target_id);

    if (report.target_type === 'place') {
      const place = places.get(report.target_id);
      if (place) {
        target = withActionFlags({
          kind: 'place',
          title: place.name,
          subtitle: locationLine(place.locality, place.country_code),
          body: place.description,
          coverUrl: placeCovers.get(place.id) ?? null,
          href: `/places/${place.slug}`,
          moderationStatus: place.moderation_status,
          placeStatus: place.status,
          locality: place.locality,
          countryCode: place.country_code,
          owner: toPerson(profiles.get(place.created_by)),
        });
      }
    } else if (report.target_type === 'post') {
      const post = postsById.get(report.target_id);
      const place = post ? places.get(post.place_id) : undefined;
      if (post) {
        const placeLocation = place
          ? locationLine(place.locality, place.country_code)
          : null;
        target = withActionFlags({
          kind: 'post',
          title: post.title?.trim() || place?.name || 'Contribution',
          subtitle: place
            ? ['Contribution', place.name, placeLocation].filter(Boolean).join(' · ')
            : 'Contribution',
          body: post.body,
          coverUrl: postCovers.get(post.id) ?? (place ? placeCovers.get(place.id) ?? null : null),
          href: place ? `/places/${place.slug}` : null,
          moderationStatus: post.moderation_status,
          placeStatus: place?.status ?? null,
          locality: place?.locality ?? null,
          countryCode: place?.country_code ?? null,
          owner: toPerson(profiles.get(post.author_id)),
        });
      }
    } else if (report.target_type === 'comment') {
      const comment = commentsById.get(report.target_id);
      const post = comment ? postsById.get(comment.post_id) : undefined;
      const place = post ? places.get(post.place_id) : undefined;
      if (comment) {
        target = withActionFlags({
          kind: 'comment',
          title: place?.name ? `Comment on ${place.name}` : 'Comment',
          subtitle: place
            ? locationLine(place.locality, place.country_code)
            : null,
          body: comment.body,
          coverUrl: place ? placeCovers.get(place.id) ?? null : null,
          href: place ? `/places/${place.slug}` : null,
          moderationStatus: comment.moderation_status,
          placeStatus: place?.status ?? null,
          locality: place?.locality ?? null,
          countryCode: place?.country_code ?? null,
          owner: toPerson(profiles.get(comment.author_id)),
        });
      }
    } else if (report.target_type === 'user') {
      const profile = profiles.get(report.target_id);
      if (profile) {
        target = withActionFlags({
          kind: 'user',
          title: profile.display_name?.trim() || profile.username,
          subtitle: `@${profile.username}`,
          body: null,
          coverUrl: profile.avatar_url,
          href: `/users/${profile.username}`,
          moderationStatus: null,
          placeStatus: null,
          locality: null,
          countryCode: null,
          owner: toPerson(profile),
        });
      }
    } else if (report.target_type === 'media') {
      const media = mediaById.get(report.target_id);
      if (media) {
        target = withActionFlags({
          kind: 'media',
          title: media.alt_text?.trim() || 'Media asset',
          subtitle: media.owner_id,
          body: null,
          coverUrl: media.url,
          href: null,
          moderationStatus: null,
          placeStatus: null,
          locality: null,
          countryCode: null,
          owner: null,
        });
      }
    }

    return {
      id: report.id,
      targetType: report.target_type,
      targetId: report.target_id,
      reason: report.reason,
      details: report.details,
      status: report.status,
      createdAt: report.created_at,
      reporter,
      target,
    };
  });
}
