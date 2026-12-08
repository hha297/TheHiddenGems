import { z } from 'zod';

/** Keys that map to Place columns / category and can be auto-applied on approve. */
export const PLACE_SUGGESTION_APPLYABLE_KEYS = [
  'name',
  'description',
  'addressLine',
  'locality',
  'region',
  'countryCode',
  'categorySlug',
  'coordinates',
] as const;

/** Report / review metadata — stored for admin, not written to places columns. */
export const PLACE_SUGGESTION_META_KEYS = [
  'submitterNote',
  'fieldNotes',
  'operationalClosed',
  'openingHours',
  'website',
  'contact',
  'otherInfo',
] as const;

const fieldNotesSchema = z
  .record(z.string().trim().max(1000))
  .optional()
  .transform((value) => {
    if (!value) return undefined;
    const cleaned: Record<string, string> = {};
    for (const [key, note] of Object.entries(value)) {
      if (note.trim()) cleaned[key] = note.trim();
    }
    return Object.keys(cleaned).length ? cleaned : undefined;
  });

export const placeSuggestionPatchSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    addressLine: z.string().trim().max(240).nullable().optional(),
    locality: z.string().trim().max(120).nullable().optional(),
    region: z.string().trim().max(120).nullable().optional(),
    countryCode: z
      .string()
      .trim()
      .length(2)
      .regex(/^[A-Za-z]{2}$/)
      .transform((v) => v.toUpperCase())
      .nullable()
      .optional(),
    categorySlug: z.string().trim().min(1).max(80).nullable().optional(),
    coordinates: z
      .object({
        longitude: z.number().min(-180).max(180),
        latitude: z.number().min(-90).max(90),
      })
      .nullable()
      .optional(),
    /** Mark place as permanently closed / gone — review only (no place column yet). */
    operationalClosed: z.boolean().optional(),
    openingHours: z.string().trim().max(500).optional(),
    website: z.string().trim().max(500).optional(),
    contact: z.string().trim().max(240).optional(),
    otherInfo: z.string().trim().max(1000).optional(),
    fieldNotes: fieldNotesSchema,
    submitterNote: z.string().trim().max(2000).optional(),
  })
  .strict()
  .refine(
    (value) => {
      const hasApplyable = PLACE_SUGGESTION_APPLYABLE_KEYS.some(
        (key) => value[key] !== undefined,
      );
      const hasIssue =
        value.operationalClosed === true ||
        Boolean(value.openingHours?.trim()) ||
        Boolean(value.website?.trim()) ||
        Boolean(value.contact?.trim()) ||
        Boolean(value.otherInfo?.trim());
      return hasApplyable || hasIssue;
    },
    { message: 'empty_patch' },
  );

export type PlaceSuggestionPatch = z.infer<typeof placeSuggestionPatchSchema>;

export type PlaceSuggestionStatus = 'pending' | 'approved' | 'rejected' | 'conflict';

export type PlaceSuggestionRow = {
  id: string;
  place_id: string;
  submitted_by: string;
  status: PlaceSuggestionStatus;
  proposed_changes: PlaceSuggestionPatch;
  base_snapshot: Record<string, unknown>;
  base_updated_at: string;
  reviewer_id: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  applied_changes: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

export function snapshotFromPlace(place: {
  name: string;
  description: string | null;
  address_line: string | null;
  locality: string | null;
  region: string | null;
  country_code: string | null;
  category_slug?: string | null;
  location?: unknown;
}): Record<string, unknown> {
  return {
    name: place.name,
    description: place.description,
    addressLine: place.address_line,
    locality: place.locality,
    region: place.region,
    countryCode: place.country_code,
    categorySlug: place.category_slug ?? null,
    coordinates: null,
  };
}

/** Only maps columns that exist on `places` / category joins. */
export function dbPatchFromSuggestion(patch: PlaceSuggestionPatch): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (patch.name !== undefined) out.name = patch.name;
  if (patch.description !== undefined) out.description = patch.description;
  if (patch.addressLine !== undefined) out.address_line = patch.addressLine;
  if (patch.locality !== undefined) out.locality = patch.locality;
  if (patch.region !== undefined) out.region = patch.region;
  if (patch.countryCode !== undefined) out.country_code = patch.countryCode;
  if (patch.coordinates !== undefined && patch.coordinates) {
    out.location = `SRID=4326;POINT(${patch.coordinates.longitude} ${patch.coordinates.latitude})`;
  }
  return out;
}

export function suggestionHasApplyableChanges(patch: PlaceSuggestionPatch): boolean {
  return PLACE_SUGGESTION_APPLYABLE_KEYS.some((key) => patch[key] !== undefined);
}

export function publicChangeKeys(patch: Record<string, unknown>): string[] {
  return Object.keys(patch).filter(
    (key) =>
      !(PLACE_SUGGESTION_META_KEYS as readonly string[]).includes(key) ||
      key === 'operationalClosed' ||
      key === 'openingHours' ||
      key === 'website' ||
      key === 'contact' ||
      key === 'otherInfo',
  );
}

export const OUTDATED_REPORT_REASONS = [
  'outdated_closed',
  'outdated_address',
  'outdated_location',
  'outdated_description',
  'outdated_category',
  'outdated_other',
] as const;

export type OutdatedReportReason = (typeof OUTDATED_REPORT_REASONS)[number];

export function isOutdatedReportReason(reason: string): reason is OutdatedReportReason {
  return (OUTDATED_REPORT_REASONS as readonly string[]).includes(reason);
}
