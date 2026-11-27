import { z } from 'zod';

/** Shared public env shape used across apps (values differ by platform prefixes). */
export const publicEnvSchema = z.object({
  supabaseUrl: z.string().url(),
  supabasePublishableKey: z.string().min(1),
  mapboxAccessToken: z.string().min(1),
  cloudinaryCloudName: z.string().min(1),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export const nextPublicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN: z.string().min(1),
  NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: z.string().min(1),
});

export const expoPublicEnvSchema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z.string().url(),
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN: z.string().min(1),
  EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME: z.string().min(1),
});
