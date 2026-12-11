import { getMobileSupabaseClient } from '@/lib/supabase';

export type ItineraryDay = {
  id: string;
  collectionId: string;
  dayIndex: number;
  title: string | null;
  notes: string | null;
  travelMode: string;
  placeIds: string[];
};

export async function fetchCollectionItinerary(collectionId: string): Promise<ItineraryDay[]> {
  const supabase = getMobileSupabaseClient();
  const { data: days, error } = await supabase
    .from('collection_itinerary_days')
    .select('id, collection_id, day_index, title, notes, travel_mode')
    .eq('collection_id', collectionId)
    .order('day_index', { ascending: true });
  if (error) throw new Error(error.message);
  if (!days?.length) return [];

  const dayIds = days.map((day) => day.id as string);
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

  return days.map((day) => ({
    id: day.id as string,
    collectionId: day.collection_id as string,
    dayIndex: day.day_index as number,
    title: (day.title as string | null) ?? null,
    notes: (day.notes as string | null) ?? null,
    travelMode: (day.travel_mode as string) ?? 'auto',
    placeIds: byDay.get(day.id as string) ?? [],
  }));
}

export async function createItineraryDay(
  collectionId: string,
  title?: string,
): Promise<ItineraryDay> {
  const supabase = getMobileSupabaseClient();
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
      title: title?.trim() || `Day ${nextIndex}`,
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
    travelMode: (data.travel_mode as string) ?? 'auto',
    placeIds: [],
  };
}

export async function setDayPlaces(dayId: string, placeIds: string[]): Promise<void> {
  const supabase = getMobileSupabaseClient();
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

export function togglePlaceInDay(placeIds: string[], placeId: string): string[] {
  return placeIds.includes(placeId)
    ? placeIds.filter((id) => id !== placeId)
    : [...placeIds, placeId];
}

export function movePlaceInDay(
  placeIds: string[],
  placeId: string,
  direction: 'up' | 'down',
): string[] {
  const index = placeIds.indexOf(placeId);
  if (index < 0) return placeIds;
  const target = direction === 'up' ? index - 1 : index + 1;
  if (target < 0 || target >= placeIds.length) return placeIds;
  const next = [...placeIds];
  const item = next[index];
  if (!item) return placeIds;
  next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

export async function deleteItineraryDay(dayId: string): Promise<void> {
  const supabase = getMobileSupabaseClient();
  const { error } = await supabase.from('collection_itinerary_days').delete().eq('id', dayId);
  if (error) throw new Error(error.message);
}

export function buildItineraryExportText(input: {
  collectionTitle: string;
  days: Array<{ title: string | null; dayIndex: number; placeNames: string[] }>;
}): string {
  const lines = [`${input.collectionTitle}`, ''];
  for (const day of input.days) {
    lines.push(day.title?.trim() || `Day ${day.dayIndex}`);
    if (day.placeNames.length === 0) lines.push('  (no stops)');
    else day.placeNames.forEach((name, index) => lines.push(`  ${index + 1}. ${name}`));
    lines.push('');
  }
  return lines.join('\n').trim() + '\n';
}
