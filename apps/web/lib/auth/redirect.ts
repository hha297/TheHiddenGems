/**
 * Validate post-auth redirect paths to prevent open redirects.
 * Only same-origin relative paths are allowed.
 */
export function safeRedirectPath(
  candidate: string | null | undefined,
  fallback = '/',
): string {
  if (!candidate) return fallback;
  const value = candidate.trim();
  if (!value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return fallback;
  }
  // Block protocol-relative and absolute URLs smuggled as paths.
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) return fallback;
  return value;
}

export function buildAuthHref(
  base: '/sign-in' | '/sign-up' | '/forgot-password' | '/verify-email' | '/reset-password',
  params?: { next?: string | null; email?: string | null },
): string {
  const search = new URLSearchParams();
  if (params?.next) {
    const next = safeRedirectPath(params.next);
    if (next !== '/') search.set('next', next);
  }
  if (params?.email) search.set('email', params.email);
  const qs = search.toString();
  return qs ? `${base}?${qs}` : base;
}
