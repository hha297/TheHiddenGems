import { createSupabaseMobileClient } from '@hiddengems/api/supabase';
import * as SecureStore from 'expo-secure-store';
import { getPublicEnv } from './env';

const secureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export function createMobileSupabaseClient() {
  const env = getPublicEnv();
  return createSupabaseMobileClient(
    {
      url: env.supabaseUrl,
      publishableKey: env.supabasePublishableKey,
    },
    { authStorage: secureStoreAdapter },
  );
}
