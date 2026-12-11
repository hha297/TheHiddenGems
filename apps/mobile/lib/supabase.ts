import { createSupabaseMobileClient } from '@hiddengems/api/supabase';
import type { SupabaseClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { getPublicEnv } from './env';

/**
 * SecureStore values are capped (~2048 bytes). Supabase session JSON can exceed that,
 * so we chunk across multiple keys.
 */
const CHUNK_SIZE = 1800;

const secureStoreAdapter = {
  getItem: async (key: string) => {
    const countRaw = await SecureStore.getItemAsync(`${key}.__chunks`);
    if (countRaw) {
      const count = Number(countRaw);
      if (!Number.isFinite(count) || count <= 0) return null;
      const parts: string[] = [];
      for (let i = 0; i < count; i += 1) {
        const part = await SecureStore.getItemAsync(`${key}.${i}`);
        if (part == null) return null;
        parts.push(part);
      }
      return parts.join('');
    }
    return SecureStore.getItemAsync(key);
  },
  setItem: async (key: string, value: string) => {
    // Clear previous chunked/single forms.
    const previous = await SecureStore.getItemAsync(`${key}.__chunks`);
    if (previous) {
      const count = Number(previous);
      for (let i = 0; i < count; i += 1) {
        await SecureStore.deleteItemAsync(`${key}.${i}`);
      }
      await SecureStore.deleteItemAsync(`${key}.__chunks`);
    }
    await SecureStore.deleteItemAsync(key);

    if (value.length <= CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }

    const chunks = Math.ceil(value.length / CHUNK_SIZE);
    await SecureStore.setItemAsync(`${key}.__chunks`, String(chunks));
    for (let i = 0; i < chunks; i += 1) {
      const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
      await SecureStore.setItemAsync(`${key}.${i}`, slice);
    }
  },
  removeItem: async (key: string) => {
    const previous = await SecureStore.getItemAsync(`${key}.__chunks`);
    if (previous) {
      const count = Number(previous);
      for (let i = 0; i < count; i += 1) {
        await SecureStore.deleteItemAsync(`${key}.${i}`);
      }
      await SecureStore.deleteItemAsync(`${key}.__chunks`);
    }
    await SecureStore.deleteItemAsync(key);
  },
};

let client: SupabaseClient | null = null;
let clientUrl: string | null = null;

/** Shared mobile Supabase client (publishable key + SecureStore session). */
export function getMobileSupabaseClient(): SupabaseClient {
  const env = getPublicEnv();
  if (client && clientUrl === env.supabaseUrl) return client;
  clientUrl = env.supabaseUrl;
  client = createSupabaseMobileClient(
    {
      url: env.supabaseUrl,
      publishableKey: env.supabasePublishableKey,
    },
    { authStorage: secureStoreAdapter },
  );
  return client;
}

/** @deprecated Prefer getMobileSupabaseClient() so session state is shared. */
export function createMobileSupabaseClient() {
  return getMobileSupabaseClient();
}
