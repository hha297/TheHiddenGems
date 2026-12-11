import * as Location from 'expo-location';
import type { Coordinates } from '@hiddengems/types';

export type LocateResult =
  | { ok: true; coordinates: Coordinates; accuracy: number | null }
  | { ok: false; code: 'denied' | 'unavailable' | 'timeout' | 'unknown'; message: string };

/** Request foreground permission and read a single GPS fix. */
export async function locateUser(): Promise<LocateResult> {
  try {
    const current = await Location.getForegroundPermissionsAsync();
    let status = current.status;
    if (status !== Location.PermissionStatus.GRANTED) {
      const requested = await Location.requestForegroundPermissionsAsync();
      status = requested.status;
    }
    if (status !== Location.PermissionStatus.GRANTED) {
      return {
        ok: false,
        code: 'denied',
        message: 'Location permission is required to find you on the map.',
      };
    }

    let position = await Location.getLastKnownPositionAsync();
    if (!position) {
      position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
    }

    return {
      ok: true,
      coordinates: {
        longitude: position.coords.longitude,
        latitude: position.coords.latitude,
      },
      accuracy: position.coords.accuracy ?? null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not get your location';
    const lower = message.toLowerCase();
    const code = lower.includes('timeout')
      ? 'timeout'
      : lower.includes('unavailable')
        ? 'unavailable'
        : 'unknown';
    return { ok: false, code, message };
  }
}
