import { z } from 'zod';

export const postVisibilitySchema = z.enum(['public', 'followers', 'private']);
export const postStatusSchema = z.enum(['draft', 'published', 'archived', 'removed']);

export const createPostSchema = z.object({
  placeId: z.string().uuid(),
  title: z.string().trim().min(1).max(160).optional(),
  body: z.string().trim().min(1).max(8000).optional(),
  visibility: postVisibilitySchema.default('public'),
  mediaIds: z.array(z.string().uuid()).max(20).optional(),
});

export const updatePostSchema = z.object({
  title: z.string().trim().min(1).max(160).nullable().optional(),
  body: z.string().trim().min(1).max(8000).nullable().optional(),
  visibility: postVisibilitySchema.optional(),
  status: postStatusSchema.optional(),
});

export type CreatePostInput = z.infer<typeof createPostSchema>;
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
