import type { CoordinateVisibility } from '@/lib/coordinate-visibility';
import { isCoordinateVisibility } from '@/lib/coordinate-visibility';
import { createClient } from '@/lib/supabase/client';

export type EditablePlaceFields = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  addressLine: string | null;
  locality: string | null;
  region: string | null;
  countryCode: string | null;
  categorySlug: string | null;
  placeType: string | null;
  status: 'draft' | 'published';
  coordinateVisibility: CoordinateVisibility;
  approximateAreaName: string | null;
  publicLocationNote: string | null;
};

export type UpdateOwnPlaceInput = {
  placeId: string;
  name: string;
  description: string | null;
  addressLine: string | null;
  locality: string | null;
  region: string | null;
  countryCode: string | null;
  categorySlug: string | null;
  placeType: string | null;
  status: 'draft' | 'published';
  coordinates?: { longitude: number; latitude: number } | null;
  coordinateVisibility?: CoordinateVisibility;
  approximateAreaName?: string | null;
  publicLocationNote?: string | null;
};

/** Load editable fields for the quick-edit modal (owner-only via RLS). */
export async function loadEditablePlace(placeId: string): Promise<EditablePlaceFields | null> {
  const supabase = createClient();
  const { data: place, error } = await supabase
    .from('places')
    .select(
      'id, slug, name, description, address_line, locality, region, country_code, status, place_type, coordinate_visibility, approximate_area_name, public_location_note',
    )
    .eq('id', placeId)
    .maybeSingle();

  if (error || !place) return null;

  const { data: categoryRow } = await supabase
    .from('place_categories')
    .select('category_id, categories(slug)')
    .eq('place_id', placeId)
    .limit(1)
    .maybeSingle();

  const categoryRelation = categoryRow?.categories as
    | { slug?: string }
    | { slug?: string }[]
    | null
    | undefined;
  const categorySlug = Array.isArray(categoryRelation)
    ? (categoryRelation[0]?.slug ?? null)
    : (categoryRelation?.slug ?? null);

  const status = place.status === 'draft' ? 'draft' : 'published';

  return {
    id: place.id as string,
    slug: place.slug as string,
    name: (place.name as string) ?? '',
    description: (place.description as string | null) ?? null,
    addressLine: (place.address_line as string | null) ?? null,
    locality: (place.locality as string | null) ?? null,
    region: (place.region as string | null) ?? null,
    countryCode: (place.country_code as string | null) ?? null,
    categorySlug,
    placeType: (place.place_type as string | null) ?? null,
    status,
    coordinateVisibility: isCoordinateVisibility(place.coordinate_visibility)
      ? place.coordinate_visibility
      : 'exact',
    approximateAreaName: (place.approximate_area_name as string | null) ?? null,
    publicLocationNote: (place.public_location_note as string | null) ?? null,
  };
}

export async function updateOwnPlace(
  input: UpdateOwnPlaceInput,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: 'unauthenticated' };

  const name = input.name.trim();
  if (name.length < 2) return { ok: false, message: 'invalid_name' };

  const countryCode =
    input.countryCode && /^[A-Za-z]{2}$/.test(input.countryCode.trim())
      ? input.countryCode.trim().toUpperCase()
      : null;

  const patch: Record<string, unknown> = {
    name,
    description: input.description?.trim() || null,
    address_line: input.addressLine?.trim() || null,
    locality: input.locality?.trim() || null,
    region: input.region?.trim() || null,
    country_code: countryCode,
    place_type: input.placeType?.trim() || null,
    status: input.status,
    updated_by: user.id,
  };

  if (input.coordinateVisibility && isCoordinateVisibility(input.coordinateVisibility)) {
    patch.coordinate_visibility = input.coordinateVisibility;
  }
  if (input.approximateAreaName !== undefined) {
    patch.approximate_area_name = input.approximateAreaName?.trim() || null;
  }
  if (input.publicLocationNote !== undefined) {
    patch.public_location_note = input.publicLocationNote?.trim() || null;
  }

  if (
    input.coordinates &&
    Number.isFinite(input.coordinates.longitude) &&
    Number.isFinite(input.coordinates.latitude)
  ) {
    patch.location = `SRID=4326;POINT(${input.coordinates.longitude} ${input.coordinates.latitude})`;
  }

  const { error } = await supabase
    .from('places')
    .update(patch)
    .eq('id', input.placeId)
    .eq('created_by', user.id);
  if (error) return { ok: false, message: error.message };

  if (input.categorySlug === null || input.categorySlug === '') {
    await supabase.from('place_categories').delete().eq('place_id', input.placeId);
  } else {
    const { data: category } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', input.categorySlug)
      .maybeSingle();
    if (category?.id) {
      await supabase.from('place_categories').delete().eq('place_id', input.placeId);
      await supabase.from('place_categories').insert({
        place_id: input.placeId,
        category_id: category.id,
      });
    }
  }

  return { ok: true };
}

export async function archiveOwnPlace(
  placeId: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, message: 'unauthenticated' };

  const { error } = await supabase
    .from('places')
    .update({ status: 'archived', updated_by: user.id })
    .eq('id', placeId)
    .eq('created_by', user.id);

  if (error) return { ok: false, message: error.message };
  return { ok: true };
}
