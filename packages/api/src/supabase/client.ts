import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type SupabasePublicConfig = {
  url: string;
  publishableKey: string;
};

/**
 * Creates a browser / mobile Supabase client using the publishable key.
 * Never pass the service-role key here.
 */
export function createSupabaseBrowserClient(
  config: SupabasePublicConfig,
): SupabaseClient {
  return createClient(config.url, config.publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

/**
 * Creates a mobile-oriented Supabase client (same public credentials).
 * Platform-specific storage adapters should be injected by the mobile app.
 */
export function createSupabaseMobileClient(
  config: SupabasePublicConfig,
  options?: {
    authStorage?: {
      getItem: (key: string) => Promise<string | null>;
      setItem: (key: string, value: string) => Promise<void>;
      removeItem: (key: string) => Promise<void>;
    };
  },
): SupabaseClient {
  return createClient(config.url, config.publishableKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
      storage: options?.authStorage,
    },
  });
}

/**
 * Server-side client using the publishable key + optional cookie/session wiring.
 * Service-role clients must live only in trusted server environments (never ship to clients).
 */
export function createSupabaseServerClient(
  config: SupabasePublicConfig,
  accessToken?: string,
): SupabaseClient {
  return createClient(config.url, config.publishableKey, {
    global: accessToken
      ? {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      : undefined,
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
