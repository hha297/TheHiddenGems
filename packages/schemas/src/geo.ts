import { z } from 'zod';

export const coordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const geoBoundsSchema = z.object({
  southWest: coordinatesSchema,
  northEast: coordinatesSchema,
});

export type CoordinatesInput = z.infer<typeof coordinatesSchema>;
export type GeoBoundsInput = z.infer<typeof geoBoundsSchema>;
