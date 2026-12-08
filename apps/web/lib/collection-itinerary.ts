import { createClient } from '@/lib/supabase/client';
import type { RouteTravelMode } from '@hiddengems/api/mapbox';

export type ItineraryDay = {
  id: string;
  collectionId: string;
  dayIndex: number;
  title: string | null;
  notes: string | null;
  travelMode: 'auto' | RouteTravelMode;
  placeIds: string[];
};

export async function fetchCollectionItinerary(
  collectionId: string,
): Promise<ItineraryDay[]> {
  const supabase = createClient();
  const { data: days, error } = await supabase
    .from('collection_itinerary_days')
    .select('id, collection_id, day_index, title, notes, travel_mode')
    .eq('collection_id', collectionId)
    .order('day_index', { ascending: true });

  if (error) throw new Error(error.message);
  if (!days?.length) return [];

  const dayIds = days.map((d) => d.id as string);
  const { data: links, error: linkError } = await supabase
    .from('collection_itinerary_day_places')
    .select('day_id, place_id, sort_order')
    .in('day_id', dayIds)
    .order('sort_order', { ascending: true });

  if (linkError) throw new Error(linkError.message);

  const byDay = new Map<string, string[]>();
  for (const row of links ?? []) {
    const list = byDay.get(row.day_id as string) ?? [];
    list.push(row.place_id as string);
    byDay.set(row.day_id as string, list);
  }

  return days.map((d) => ({
    id: d.id as string,
    collectionId: d.collection_id as string,
    dayIndex: d.day_index as number,
    title: (d.title as string | null) ?? null,
    notes: (d.notes as string | null) ?? null,
    travelMode: (d.travel_mode as ItineraryDay['travelMode']) ?? 'auto',
    placeIds: byDay.get(d.id as string) ?? [],
  }));
}

export async function createItineraryDay(
  collectionId: string,
  opts?: { title?: string },
): Promise<ItineraryDay> {
  const supabase = createClient();
  const { data: existing } = await supabase
    .from('collection_itinerary_days')
    .select('day_index')
    .eq('collection_id', collectionId)
    .order('day_index', { ascending: false })
    .limit(1);

  const nextIndex = ((existing?.[0]?.day_index as number | undefined) ?? 0) + 1;
  const { data, error } = await supabase
    .from('collection_itinerary_days')
    .insert({
      collection_id: collectionId,
      day_index: nextIndex,
      title: opts?.title?.trim() || `Day ${nextIndex}`,
      travel_mode: 'auto',
    })
    .select('id, collection_id, day_index, title, notes, travel_mode')
    .single();

  if (error || !data) throw new Error(error?.message || 'create_day_failed');
  return {
    id: data.id as string,
    collectionId: data.collection_id as string,
    dayIndex: data.day_index as number,
    title: (data.title as string | null) ?? null,
    notes: (data.notes as string | null) ?? null,
    travelMode: (data.travel_mode as ItineraryDay['travelMode']) ?? 'auto',
    placeIds: [],
  };
}

export async function updateItineraryDay(
  dayId: string,
  patch: { title?: string | null; notes?: string | null; travelMode?: ItineraryDay['travelMode'] },
): Promise<void> {
  const supabase = createClient();
  const body: Record<string, unknown> = {};
  if (patch.title !== undefined) body.title = patch.title?.trim() || null;
  if (patch.notes !== undefined) body.notes = patch.notes?.trim() || null;
  if (patch.travelMode !== undefined) body.travel_mode = patch.travelMode;
  const { error } = await supabase
    .from('collection_itinerary_days')
    .update(body)
    .eq('id', dayId);
  if (error) throw new Error(error.message);
}

export async function deleteItineraryDay(dayId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('collection_itinerary_days')
    .delete()
    .eq('id', dayId);
  if (error) throw new Error(error.message);
}

export async function setDayPlaces(dayId: string, placeIds: string[]): Promise<void> {
  const supabase = createClient();
  const { error: delError } = await supabase
    .from('collection_itinerary_day_places')
    .delete()
    .eq('day_id', dayId);
  if (delError) throw new Error(delError.message);

  if (placeIds.length === 0) return;

  const { error } = await supabase.from('collection_itinerary_day_places').insert(
    placeIds.map((placeId, index) => ({
      day_id: dayId,
      place_id: placeId,
      sort_order: index,
    })),
  );
  if (error) throw new Error(error.message);
}

export async function applyCollectionPlaceOrder(
  collectionId: string,
  placeIds: string[],
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.rpc('reorder_collection_places', {
    p_collection_id: collectionId,
    p_place_ids: placeIds,
  });
  if (error) throw new Error(error.message);
}

export function buildItineraryExportText(input: {
  collectionTitle: string;
  days: Array<{ title: string | null; dayIndex: number; placeNames: string[] }>;
  metricsSummary?: string | null;
}): string {
  const lines = [
    input.collectionTitle,
    input.metricsSummary ? `Route: ${input.metricsSummary}` : null,
    '',
  ].filter((line): line is string => line != null);

  for (const day of input.days) {
    lines.push(`${day.title?.trim() || `Day ${day.dayIndex}`}`);
    day.placeNames.forEach((name, i) => {
      lines.push(`  ${i + 1}. ${name}`);
    });
    lines.push('');
  }
  lines.push('— Shared from The Hidden Gems');
  return lines.join('\n');
}
