const PREFER_EPHEMERAL_KEY = 'hiddengems.preferEphemeralSession';
const EPHEMERAL_ACTIVE_KEY = 'hiddengems.ephemeralSessionActive';

/**
 * Remember Me strategy with @supabase/ssr cookies:
 * - Remember Me ON: normal persistent cookie session (default).
 * - Remember Me OFF: mark the session as ephemeral. Cookies still hold the
 *   Supabase session for SSR, but when the browser session ends
 *   (sessionStorage clears) we sign the user out on the next visit.
 *
 * This avoids storing passwords/tokens manually while approximating
 * non-persistent sessions without a custom cookie architecture.
 */
export function markRememberPreference(rememberMe: boolean) {
  if (typeof window === 'undefined') return;
  if (rememberMe) {
    window.localStorage.removeItem(PREFER_EPHEMERAL_KEY);
    window.sessionStorage.removeItem(EPHEMERAL_ACTIVE_KEY);
    return;
  }
  window.localStorage.setItem(PREFER_EPHEMERAL_KEY, '1');
  window.sessionStorage.setItem(EPHEMERAL_ACTIVE_KEY, '1');
}

export function clearRememberPreference() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(PREFER_EPHEMERAL_KEY);
  window.sessionStorage.removeItem(EPHEMERAL_ACTIVE_KEY);
}

/** Returns true when a previous "don't remember me" session should be cleared. */
export function shouldClearEphemeralSession(): boolean {
  if (typeof window === 'undefined') return false;
  const prefersEphemeral = window.localStorage.getItem(PREFER_EPHEMERAL_KEY) === '1';
  if (!prefersEphemeral) return false;
  return window.sessionStorage.getItem(EPHEMERAL_ACTIVE_KEY) !== '1';
}
