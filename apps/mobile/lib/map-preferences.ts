import * as SecureStore from 'expo-secure-store';
import type { MapStyleId } from '@hiddengems/types';

const STYLE_KEY = 'hiddengems.mapStyle';

const VALID: ReadonlySet<string> = new Set([
  'standard',
  'satellite',
  'outdoors',
  'light',
  'dark',
]);

export async function readMapStylePreference(
  fallback: MapStyleId = 'standard',
): Promise<MapStyleId> {
  try {
    const stored = await SecureStore.getItemAsync(STYLE_KEY);
    if (stored && VALID.has(stored)) return stored as MapStyleId;
  } catch {
    /* ignore */
  }
  return fallback;
}

export async function writeMapStylePreference(styleId: MapStyleId) {
  try {
    await SecureStore.setItemAsync(STYLE_KEY, styleId);
  } catch {
    /* ignore */
  }
}
