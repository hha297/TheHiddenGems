import { createClient as createSupabaseJsClient } from '@supabase/supabase-js';
import { truncateDescription } from '@/lib/seo-utils';

function createPublicSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) return null;
  return createSupabaseJsClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

export type PlaceSeoData = {
  name: string;
  description: string | null;
  locality: string | null;
  region: string | null;
  country_code: string | null;
  status: string;
  moderation_status: string;
  updated_at: string | null;
  categorySlug: string | null;
  imageUrl: string | null;
};

export type CollectionSeoData = {
  id: string;
  name: string;
  description: string | null;
  visibility: string;
  cover_image_url: string | null;
  updated_at: string | null;
  ownerDisplayName: string | null;
  ownerUsername: string | null;
};

export type ProfileSeoData = {
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  updated_at: string | null;
};

export async function fetchPlaceSeoBySlug(slug: string): Promise<PlaceSeoData | null> {
  const supabase = createPublicSupabaseClient();
  if (!supabase) return null;

  const { data: place } = await supabase
    .from('places')
    .select(
      'id, name, description, locality, region, country_code, status, moderation_status, updated_at',
    )
    .eq('slug', slug)
    .maybeSingle();

  if (!place?.name) return null;

  const [{ data: categoryRows }, { data: mediaRows }] = await Promise.all([
    supabase
      .from('place_categories')
      .select('categories(slug)')
      .eq('place_id', place.id)
      .limit(1),
    supabase
      .from('media')
      .select('url')
      .eq('owner_type', 'place')
      .eq('owner_id', place.id)
      .eq('kind', 'image')
      .order('sort_order', { ascending: true })
      .limit(1),
  ]);

  const category = categoryRows?.[0]?.categories as { slug?: string } | null | undefined;

  return {
    name: place.name as string,
    description: (place.description as string | null) ?? null,
    locality: (place.locality as string | null) ?? null,
    region: (place.region as string | null) ?? null,
    country_code: (place.country_code as string | null) ?? null,
    status: place.status as string,
    moderation_status: place.moderation_status as string,
    updated_at: (place.updated_at as string | null) ?? null,
    categorySlug: category?.slug ?? null,
    imageUrl: (mediaRows?.[0]?.url as string | null) ?? null,
  };
}

export function placeSeoDescription(place: PlaceSeoData): string {
  const location = [place.locality, place.region, place.country_code].filter(Boolean).join(', ');
  const category = place.categorySlug ? place.categorySlug.replace(/-/g, ' ') : null;
  if (place.description?.trim()) {
    return (
      truncateDescription(place.description) ??
      [place.name, location].filter(Boolean).join(' · ')
    );
  }
  return [place.name, category, location].filter(Boolean).join(' · ');
}

export function isPlaceIndexable(place: PlaceSeoData): boolean {
  return place.status === 'published' && place.moderation_status === 'approved';
}

export async function fetchCollectionSeoById(id: string): Promise<CollectionSeoData | null> {
  const supabase = createPublicSupabaseClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from('collections')
    .select('id, name, description, visibility, cover_image_url, updated_at, owner_id')
    .eq('id', id)
    .maybeSingle();

  if (!data?.name) return null;

  let ownerDisplayName: string | null = null;
  let ownerUsername: string | null = null;
  if (data.owner_id) {
    const { data: owner } = await supabase
      .from('profiles')
      .select('username, display_name')
      .eq('id', data.owner_id as string)
      .maybeSingle();
    ownerDisplayName = (owner?.display_name as string | null) ?? null;
    ownerUsername = (owner?.username as string | null) ?? null;
  }

  return {
    id: data.id as string,
    name: data.name as string,
    description: (data.description as string | null) ?? null,
    visibility: data.visibility as string,
    cover_image_url: (data.cover_image_url as string | null) ?? null,
    updated_at: (data.updated_at as string | null) ?? null,
    ownerDisplayName,
    ownerUsername,
  };
}

export function collectionSeoDescription(collection: CollectionSeoData): string {
  if (collection.description?.trim()) {
    return truncateDescription(collection.description) ?? collection.name;
  }
  const creator = collection.ownerDisplayName || collection.ownerUsername;
  return creator ? `${collection.name} by ${creator}` : collection.name;
}

export function isCollectionIndexable(collection: CollectionSeoData): boolean {
  return collection.visibility === 'public';
}

export async function fetchProfileSeoByUsername(
  username: string,
): Promise<ProfileSeoData | null> {
  const supabase = createPublicSupabaseClient();
  if (!supabase) return null;

  const normalized = username.trim().toLowerCase();
  if (!normalized) return null;

  const { data } = await supabase
    .from('profiles')
    .select('username, display_name, bio, avatar_url, updated_at')
    .eq('username', normalized)
    .maybeSingle();

  if (!data?.username) return null;

  return {
    username: data.username as string,
    display_name: (data.display_name as string | null) ?? null,
    bio: (data.bio as string | null) ?? null,
    avatar_url: (data.avatar_url as string | null) ?? null,
    updated_at: (data.updated_at as string | null) ?? null,
  };
}

export function profileSeoDescription(profile: ProfileSeoData): string {
  if (profile.bio?.trim()) {
    return (
      truncateDescription(profile.bio) ??
      `${profile.display_name || profile.username} on The Hidden Gems`
    );
  }
  const name = profile.display_name?.trim() || profile.username;
  return `${name} on The Hidden Gems`;
}
