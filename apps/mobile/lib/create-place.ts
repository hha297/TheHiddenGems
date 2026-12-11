import { slugify } from '@hiddengems/core';
import type { Coordinates } from '@hiddengems/types';
import {
  commitPendingUploads,
  destroyCloudinaryAssets,
  uploadImagesTracked,
  type PickedImage,
  type UploadedImage,
} from '@/lib/cloudinary-upload';
import { getMobileSupabaseClient } from '@/lib/supabase';

export type CreatePlaceDraft = {
  name: string;
  categorySlug: string;
  placeType?: string | null;
  description?: string | null;
  story?: string | null;
  tip?: string | null;
  coordinates: Coordinates;
  addressLine?: string | null;
  locality?: string | null;
  region?: string | null;
  countryCode?: string | null;
  status?: 'draft' | 'published';
  photos?: PickedImage[];
};

export type NearbyDuplicate = {
  id: string;
  slug: string;
  name: string;
  distanceMeters: number;
};

export async function findNearbyDuplicates(
  coordinates: Coordinates,
  name?: string,
): Promise<NearbyDuplicate[]> {
  const supabase = getMobileSupabaseClient();
  const { data, error } = await supabase.rpc('find_nearby_places', {
    center_lng: coordinates.longitude,
    center_lat: coordinates.latitude,
    radius_meters: 80,
    name_query: name?.trim() || null,
    result_limit: 8,
  });
  if (error) throw new Error(error.message);

  return ((data ?? []) as Array<{
    id: string;
    slug: string;
    name: string;
    distance_meters: number | string;
  }>).map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    distanceMeters: Number(row.distance_meters) || 0,
  }));
}

export async function createPlaceFromDraft(draft: CreatePlaceDraft): Promise<{
  id: string;
  slug: string;
}> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('AUTH_REQUIRED');

  const name = draft.name.trim();
  if (!name || !draft.categorySlug) throw new Error('invalid_draft');

  const { data: profile } = await supabase.from('profiles').select('id').eq('id', user.id).maybeSingle();
  if (!profile) {
    const username =
      user.user_metadata?.username ||
      user.email?.split('@')[0]?.replace(/[^a-zA-Z0-9_]/g, '_').slice(0, 24) ||
      `user_${user.id.slice(0, 8)}`;
    await supabase.from('profiles').insert({
      id: user.id,
      username,
      display_name: user.user_metadata?.full_name ?? username,
    });
  }

  let uploaded: UploadedImage[] = [];
  if (draft.photos?.length) {
    uploaded = await uploadImagesTracked(draft.photos, `hiddengems/${user.id}/places`);
  }

  const { data: category } = await supabase
    .from('categories')
    .select('id')
    .eq('slug', draft.categorySlug)
    .maybeSingle();

  const tip = draft.tip?.trim();
  const story = draft.story?.trim();
  const postBody = [story, tip ? `Tip: ${tip}` : null].filter(Boolean).join('\n\n') || null;
  const baseSlug = slugify(name) || 'place';
  const slug = `${baseSlug}-${Date.now().toString(36)}`;

  try {
    const { data, error } = await supabase.rpc('create_place_bundle', {
      p_name: name,
      p_slug: slug,
      p_description: draft.description?.trim() || null,
      p_lng: draft.coordinates.longitude,
      p_lat: draft.coordinates.latitude,
      p_address_line: draft.addressLine?.trim() || null,
      p_locality: draft.locality?.trim() || null,
      p_region: draft.region?.trim() || null,
      p_country_code: draft.countryCode?.trim().toUpperCase() || null,
      p_status: draft.status ?? 'published',
      p_category_id: (category?.id as string | undefined) ?? null,
      p_post_title: name,
      p_post_body: postBody,
      p_media: uploaded.map((item) => ({
        publicId: item.publicId,
        url: item.secureUrl,
        width: item.width,
        height: item.height,
        mimeType: item.mimeType,
        bytes: item.bytes,
      })),
      p_place_type: draft.placeType ?? null,
    });

    if (error) throw new Error(error.message);

    const result = data as { id?: string; slug?: string } | null;
    if (!result?.id || !result.slug) throw new Error('create_failed');

    await commitPendingUploads(uploaded.map((item) => item.publicId));
    return { id: result.id, slug: result.slug };
  } catch (error) {
    if (uploaded.length > 0) {
      await destroyCloudinaryAssets(uploaded.map((item) => item.publicId)).catch(() => undefined);
    }
    throw error;
  }
}
