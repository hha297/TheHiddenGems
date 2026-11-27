import { nextPublicEnvSchema } from '@hiddengems/schemas';

/**
 * Validates public Next.js env vars.
 * Missing values throw at call time so misconfiguration fails fast in development.
 */
export function getPublicEnv() {
  const parsed = nextPublicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN: process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN,
    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid public environment configuration: ${parsed.error.issues
        .map((issue) => issue.path.join('.'))
        .join(', ')}`,
    );
  }

  return {
    supabaseUrl: parsed.data.NEXT_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: parsed.data.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    mapboxAccessToken: parsed.data.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN,
    cloudinaryCloudName: parsed.data.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  };
}

export function hasPublicEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY &&
      process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN &&
      process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  );
}
