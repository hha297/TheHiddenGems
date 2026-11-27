import { expoPublicEnvSchema } from '@hiddengems/schemas';

export function getPublicEnv() {
  const parsed = expoPublicEnvSchema.safeParse({
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN: process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN,
    EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME: process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid Expo public environment configuration: ${parsed.error.issues
        .map((issue) => issue.path.join('.'))
        .join(', ')}`,
    );
  }

  return {
    supabaseUrl: parsed.data.EXPO_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: parsed.data.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    mapboxAccessToken: parsed.data.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN,
    cloudinaryCloudName: parsed.data.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME,
  };
}

export function getMapboxToken(): string | null {
  return process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? null;
}
