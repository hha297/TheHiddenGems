import type { User } from '@supabase/supabase-js';

function firstHttpUrl(...candidates: unknown[]): string | null {
  for (const value of candidates) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
    }
  }
  return null;
}

/** Resolve display name from Google / GitHub / email metadata. */
export function resolveOAuthDisplayName(user: User): string | null {
  const meta = user.user_metadata ?? {};
  const fromMeta = firstNonEmptyString(
    meta.full_name,
    meta.name,
    meta.user_name,
    meta.preferred_username,
    meta.display_name,
  );
  if (fromMeta) return fromMeta;

  for (const identity of user.identities ?? []) {
    const data = identity.identity_data as Record<string, unknown> | undefined;
    if (!data) continue;
    const name = firstNonEmptyString(
      data.full_name,
      data.name,
      data.user_name,
      data.preferred_username,
    );
    if (name) return name;
  }

  return null;
}

/** Resolve avatar URL from Google (`picture`) / GitHub (`avatar_url`) metadata. */
export function resolveOAuthAvatarUrl(user: User): string | null {
  const meta = user.user_metadata ?? {};
  const fromMeta = firstHttpUrl(meta.avatar_url, meta.picture, meta.avatar);
  if (fromMeta) return fromMeta;

  for (const identity of user.identities ?? []) {
    const data = identity.identity_data as Record<string, unknown> | undefined;
    if (!data) continue;
    const url = firstHttpUrl(data.avatar_url, data.picture, data.avatar);
    if (url) return url;
  }

  return null;
}

function firstNonEmptyString(...candidates: unknown[]): string | null {
  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}
