/**
 * Cookie name prefix used by @supabase/ssr for a given project URL
 * (`sb-<host-first-label>-auth-token…`).
 */
export function supabaseAuthCookiePrefix(supabaseUrl: string): string {
  try {
    const host = new URL(supabaseUrl).hostname;
    const label = host.split('.')[0] || 'unknown';
    return `sb-${label}-`;
  } catch {
    return 'sb-';
  }
}

export function isSupabaseAuthCookie(name: string): boolean {
  return name.startsWith('sb-') && name.includes('-auth-token');
}
