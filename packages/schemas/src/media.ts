import { z } from 'zod';

export const mediaKindSchema = z.enum(['image', 'video']);
export const mediaOwnerTypeSchema = z.enum(['user', 'place', 'post']);

export const createMediaMetadataSchema = z.object({
  ownerType: mediaOwnerTypeSchema,
  ownerId: z.string().uuid(),
  kind: mediaKindSchema,
  cloudinaryPublicId: z.string().min(1).max(512),
  url: z.string().url(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  mimeType: z.string().max(120).optional(),
  bytes: z.number().int().nonnegative().optional(),
  altText: z.string().trim().max(240).optional(),
  sortOrder: z.number().int().nonnegative().default(0),
});

export type CreateMediaMetadataInput = z.infer<typeof createMediaMetadataSchema>;
