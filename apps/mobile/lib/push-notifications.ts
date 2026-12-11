import Constants from 'expo-constants';
import { Platform } from 'react-native';

export type PushRegistrationResult =
  | { ok: true; token: string }
  | {
      ok: false;
      reason: 'missing_eas_project' | 'simulator' | 'unavailable' | 'error';
      message: string;
    };

function getEasProjectId(): string | null {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  const projectId = extra?.eas?.projectId?.trim();
  if (!projectId || projectId === 'replace-with-eas-project-id') return null;
  return projectId;
}

/**
 * Push scaffold — real Expo push needs a real EAS projectId + native build
 * with `expo-notifications`. Until then this returns a clear blocker reason.
 */
export async function registerForPushNotifications(): Promise<PushRegistrationResult> {
  const projectId = getEasProjectId();
  if (!projectId) {
    return {
      ok: false,
      reason: 'missing_eas_project',
      message: 'Set EAS projectId in app.json before enabling push.',
    };
  }

  if (Platform.OS === 'web') {
    return { ok: false, reason: 'unavailable', message: 'Push is not available on web.' };
  }

  return {
    ok: false,
    reason: 'unavailable',
    message:
      'Install expo-notifications in a native EAS build, then wire token storage to Supabase.',
  };
}

export function isPushConfigured(): boolean {
  return Boolean(getEasProjectId());
}
