import * as SecureStore from 'expo-secure-store';
import type { ThemeMode } from '@hiddengems/design-tokens';

const STORAGE_KEY = 'hiddengems.themeMode';

export async function readStoredThemeMode(): Promise<ThemeMode> {
  try {
    const stored = await SecureStore.getItemAsync(STORAGE_KEY);
    return stored === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export async function persistThemeMode(mode: ThemeMode) {
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, mode);
  } catch {
    // Theme still applies in-memory if native storage is unavailable.
  }
}
