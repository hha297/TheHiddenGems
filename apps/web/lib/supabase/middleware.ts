import { createServerClient } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';
import { buildAuthHref } from '@/lib/auth/redirect';
import {
  isSupabaseAuthCookie,
  supabaseAuthCookiePrefix,
} from '@/lib/supabase/cookie-prefix';

const PROTECTED_PREFIXES = [
  '/profile',
  '/saved',
  '/contributions',
  '/collections',
  '/settings',
  '/notifications',
  '/feed',
  '/admin',
];

/** Public collections discovery + public/unlisted detail (RLS still applies). */
const PUBLIC_COLLECTIONS_PATHS = [/^\/collections$/, /^\/collections\/[^/]+$/];

function isProtectedPath(pathname: string): boolean {
  if (PUBLIC_COLLECTIONS_PATHS.some((pattern) => pattern.test(pathname))) return false;
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Refreshes the auth session on each matched request.
 * Also enforces server-side redirects for account / admin surfaces.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return supabaseResponse;
  }

  const authPrefix = supabaseAuthCookiePrefix(supabaseUrl);

  // Expire leftover auth cookies from other projects (remote ↔ local) on this origin.
  // Prevents HTTP 431 (Request Header Fields Too Large) after switching env.
  for (const cookie of request.cookies.getAll()) {
    if (!isSupabaseAuthCookie(cookie.name)) continue;
    if (cookie.name.startsWith(authPrefix)) continue;
    supabaseResponse.cookies.set(cookie.name, '', { path: '/', maxAge: 0 });
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({
          request,
        });
        // Re-apply stale-cookie expiry after rebuilding the response.
        for (const cookie of request.cookies.getAll()) {
          if (!isSupabaseAuthCookie(cookie.name)) continue;
          if (cookie.name.startsWith(authPrefix)) continue;
          supabaseResponse.cookies.set(cookie.name, '', { path: '/', maxAge: 0 });
        }
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  // Important: do not remove. Refresh session for Server Components.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;

  if (!user && isProtectedPath(pathname)) {
    const next = `${pathname}${search}`;
    const url = request.nextUrl.clone();
    const href = buildAuthHref('/sign-in', { next });
    const [pathOnly, qs] = href.split('?');
    url.pathname = pathOnly || '/sign-in';
    url.search = qs ? `?${qs}` : '';
    const redirect = NextResponse.redirect(url);
    // Preserve refreshed cookies on the redirect response.
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      redirect.cookies.set(cookie.name, cookie.value);
    });
    return redirect;
  }

  return supabaseResponse;
}
