import { Platform } from 'react-native';
import { expoPublicEnvSchema } from '@hiddengems/schemas';
import { z } from 'zod';

const mobileEnvSchema = expoPublicEnvSchema.extend({
  EXPO_PUBLIC_API_BASE_URL: z.string().url().optional(),
});

/**
 * Android emulator loopback:
 * Prefer `127.0.0.1` + `adb reverse tcp:PORT tcp:PORT` (already set for Metro).
 * `10.0.2.2` is often slower/flaky against Docker on Windows — opt in via
 * EXPO_PUBLIC_ANDROID_LOOPBACK_HOST=10.0.2.2 if needed.
 */
function rewriteLoopbackForNative(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }

  if (parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1') {
    return url;
  }

  if (Platform.OS === 'ios') {
    // Simulator can use host loopback as-is.
    parsed.hostname = '127.0.0.1';
    return parsed.toString().replace(/\/$/, '');
  }

  if (Platform.OS !== 'android') return url;

  const override = process.env.EXPO_PUBLIC_ANDROID_LOOPBACK_HOST?.trim();
  parsed.hostname = override && override.length > 0 ? override : '127.0.0.1';
  return parsed.toString().replace(/\/$/, '');
}

/** Rewrite localhost + force https for Cloudinary so Android Image can load covers. */
export function rewritePublicUrlForNative(url: string | null | undefined): string | null {
  if (!url) return null;
  let trimmed = url.trim();
  if (!trimmed) return null;

  // Match web `toSecureCover` — Cloudinary `url` is often http; Android blocks cleartext.
  if (/^http:\/\/([^/]*\.)?cloudinary\.com\//i.test(trimmed)) {
    trimmed = `https://${trimmed.slice('http://'.length)}`;
  }

  return rewriteLoopbackForNative(trimmed);
}

export function getPublicEnv() {
  const parsed = mobileEnvSchema.safeParse({
    EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN: process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN,
    EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME: process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME,
    EXPO_PUBLIC_API_BASE_URL: process.env.EXPO_PUBLIC_API_BASE_URL,
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid Expo public environment configuration: ${parsed.error.issues
        .map((issue) => issue.path.join('.'))
        .join(', ')}`,
    );
  }

  const apiBaseUrlRaw = parsed.data.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '') ?? null;
  const supabaseUrl = rewriteLoopbackForNative(parsed.data.EXPO_PUBLIC_SUPABASE_URL);
  const apiBaseUrl = apiBaseUrlRaw ? rewriteLoopbackForNative(apiBaseUrlRaw) : null;

  return {
    supabaseUrl,
    supabasePublishableKey: parsed.data.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    mapboxAccessToken: parsed.data.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN,
    cloudinaryCloudName: parsed.data.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME,
    apiBaseUrl,
  };
}

export function getMapboxToken(): string | null {
  return process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN ?? null;
}

export function getApiBaseUrl(): string {
  const env = getPublicEnv();
  if (!env.apiBaseUrl) {
    throw new Error(
      'EXPO_PUBLIC_API_BASE_URL is required for signed Cloudinary uploads and account APIs.',
    );
  }
  return env.apiBaseUrl;
}
