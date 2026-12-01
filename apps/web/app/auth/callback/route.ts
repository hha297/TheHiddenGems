import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeRedirectPath } from '@/lib/auth/redirect';

/**
 * Supabase OAuth / email confirmation / recovery code exchange.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = safeRedirectPath(searchParams.get('next'), '/');
  const errorDescription = searchParams.get('error_description');

  if (errorDescription) {
    const signIn = new URL('/sign-in', origin);
    signIn.searchParams.set('error', errorDescription);
    return NextResponse.redirect(signIn);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
    const signIn = new URL('/sign-in', origin);
    signIn.searchParams.set('error', error.message);
    return NextResponse.redirect(signIn);
  }

  return NextResponse.redirect(new URL(next, origin));
}
