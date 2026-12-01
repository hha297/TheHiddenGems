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
    // Keep provider errors readable but avoid dumping raw OAuth dumps in the URL.
    const trimmed = errorDescription.trim().slice(0, 180);
    signIn.searchParams.set('error', trimmed || 'Social sign-in failed');
    return NextResponse.redirect(signIn);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(new URL(next, origin));
    }
    const signIn = new URL('/sign-in', origin);
    // Do not invent identity linking — surface a concise Auth error only.
    signIn.searchParams.set('error', error.message.trim().slice(0, 180) || 'Social sign-in failed');
    return NextResponse.redirect(signIn);
  }

  return NextResponse.redirect(new URL(next, origin));
}
