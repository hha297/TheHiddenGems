import type { SupabaseClient } from '@supabase/supabase-js';
import { publicChangeKeys } from '@/lib/place-suggestions';

export type SuggestionPerson = {
  id: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
};

export type EnrichedPlaceSuggestion = {
  id: string;
  placeId: string;
  status: string;
  proposedChanges: Record<string, unknown>;
  baseSnapshot: Record<string, unknown>;
  createdAt: string;
  changeKeys: string[];
  place: {
    id: string;
    slug: string;
    name: string;
    locality: string | null;
    region: string | null;
    countryCode: string | null;
    verificationStatus: string;
    coverUrl: string | null;
    href: string;
  } | null;
  submitter: SuggestionPerson | null;
  owner: SuggestionPerson | null;
};

type RawSuggestion = {
  id: string;
  place_id: string;
  submitted_by: string;
  status: string;
  proposed_changes: Record<string, unknown> | null;
  base_snapshot: Record<string, unknown> | null;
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
  locality: string | null;
  region: string | null;
  country_code: string | null;
  verification_status: string;
  created_by: string;
};

type MediaRow = {
  owner_id: string;
  url: string;
};

function toPerson(row: ProfileRow | undefined): SuggestionPerson | null {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
  };
}

function firstCoverByOwner(rows: MediaRow[] | null | undefined): Map<string, string> {
  const map = new Map<string, string>();
  for (const row of rows ?? []) {
    if (!map.has(row.owner_id) && row.url) map.set(row.owner_id, row.url);
  }
  return map;
}

export async function enrichPlaceSuggestions(
  admin: SupabaseClient,
  rows: RawSuggestion[],
): Promise<EnrichedPlaceSuggestion[]> {
  if (rows.length === 0) return [];

  const placeIds = [...new Set(rows.map((r) => r.place_id))];
  const submitterIds = [...new Set(rows.map((r) => r.submitted_by))];

  const [placesRes, placeMediaRes, submittersRes] = await Promise.all([
    admin
      .from('places')
      .select(
        'id, slug, name, locality, region, country_code, verification_status, created_by',
      )
      .in('id', placeIds),
    admin
      .from('media')
      .select('owner_id, url')
      .eq('owner_type', 'place')
      .eq('kind', 'image')
      .in('owner_id', placeIds)
      .order('sort_order', { ascending: true }),
    admin
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .in('id', submitterIds),
  ]);

  const places = new Map(
    ((placesRes.data ?? []) as PlaceRow[]).map((row) => [row.id, row]),
  );
  const covers = firstCoverByOwner(placeMediaRes.data as MediaRow[] | null);
  const profiles = new Map(
    ((submittersRes.data ?? []) as ProfileRow[]).map((row) => [row.id, row]),
  );

  const ownerIds = [...places.values()]
    .map((p) => p.created_by)
    .filter((id) => !profiles.has(id));
  if (ownerIds.length > 0) {
    const { data: owners } = await admin
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .in('id', [...new Set(ownerIds)]);
    for (const row of (owners ?? []) as ProfileRow[]) {
      profiles.set(row.id, row);
    }
  }

  return rows.map((row) => {
    const place = places.get(row.place_id);
    const proposed = row.proposed_changes ?? {};
    const changeKeys = publicChangeKeys(proposed);

    return {
      id: row.id,
      placeId: row.place_id,
      status: row.status,
      proposedChanges: proposed,
      baseSnapshot: row.base_snapshot ?? {},
      createdAt: row.created_at,
      changeKeys,
      place: place
        ? {
            id: place.id,
            slug: place.slug,
            name: place.name,
            locality: place.locality,
            region: place.region,
            countryCode: place.country_code,
            verificationStatus: place.verification_status,
            coverUrl: covers.get(place.id) ?? null,
            href: `/places/${place.slug}`,
          }
        : null,
      submitter: toPerson(profiles.get(row.submitted_by)),
      owner: place ? toPerson(profiles.get(place.created_by)) : null,
    };
  });
}
