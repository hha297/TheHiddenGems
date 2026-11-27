import { z } from 'zod';
import { coordinatesSchema } from './geo.js';

export const placeStatusSchema = z.enum(['draft', 'published', 'archived', 'hidden']);
export const moderationStatusSchema = z.enum(['pending', 'approved', 'flagged', 'rejected']);

export const createPlaceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(4000).optional(),
  coordinates: coordinatesSchema,
  addressLine: z.string().trim().max(240).optional(),
  locality: z.string().trim().max(120).optional(),
  region: z.string().trim().max(120).optional(),
  countryCode: z
    .string()
    .trim()
    .length(2)
    .regex(/^[A-Za-z]{2}$/)
    .transform((value) => value.toUpperCase())
    .optional(),
  categoryIds: z.array(z.string().uuid()).max(8).optional(),
});

export const updatePlaceSchema = createPlaceSchema.partial().extend({
  status: placeStatusSchema.optional(),
});

export const placeViewportQuerySchema = z.object({
  bounds: geoBoundsSchemaFromImport(),
  limit: z.number().int().min(1).max(200).default(100),
  zoom: z.number().min(0).max(22).optional(),
});

function geoBoundsSchemaFromImport() {
  // Local re-export helper to keep place schemas self-contained for consumers.
  return z.object({
    southWest: coordinatesSchema,
    northEast: coordinatesSchema,
  });
}

export type CreatePlaceInput = z.infer<typeof createPlaceSchema>;
export type UpdatePlaceInput = z.infer<typeof updatePlaceSchema>;
export type PlaceViewportQuery = z.infer<typeof placeViewportQuerySchema>;
