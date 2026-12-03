import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { safeRedirectPath } from '@/lib/auth/redirect';
import {
  isSupabaseAuthCookie,
  supabaseAuthCookiePrefix,
} from '@/lib/supabase/cookie-prefix';

/**
 * Supabase OAuth / email confirmation / recovery code exchange.
 * Cookies must be written onto the redirect response or the session is lost.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = safeRedirectPath(searchParams.get('next'), '/');
  const errorDescription = searchParams.get('error_description');

  if (errorDescription) {
    const signIn = new URL('/sign-in', origin);
    const trimmed = errorDescription.trim().slice(0, 180);
    signIn.searchParams.set('error', trimmed || 'Social sign-in failed');
    return NextResponse.redirect(signIn);
  }

  if (!code) {
    return NextResponse.redirect(new URL(next, origin));
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !supabaseKey) {
    const signIn = new URL('/sign-in', origin);
    signIn.searchParams.set('error', 'Auth is not configured');
    return NextResponse.redirect(signIn);
  }

  const redirect = NextResponse.redirect(new URL(next, origin));
  const prefix = supabaseAuthCookiePrefix(supabaseUrl);

  // Drop auth cookies from other Supabase projects on this origin (prevents HTTP 431).
  for (const cookie of request.cookies.getAll()) {
    if (!isSupabaseAuthCookie(cookie.name)) continue;
    if (cookie.name.startsWith(prefix)) continue;
    redirect.cookies.set(cookie.name, '', { path: '/', maxAge: 0 });
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          redirect.cookies.set(name, value, options);
        });
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const signIn = new URL('/sign-in', origin);
    signIn.searchParams.set(
      'error',
      error.message.trim().slice(0, 180) || 'Social sign-in failed',
    );
    const fail = NextResponse.redirect(signIn);
    redirect.cookies.getAll().forEach((cookie) => {
      fail.cookies.set(cookie.name, cookie.value, { path: '/' });
    });
    return fail;
  }

  return redirect;
}
