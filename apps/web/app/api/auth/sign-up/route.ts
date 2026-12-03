import { NextResponse } from 'next/server';
import { isUsernameValid, normalizeUsername } from '@hiddengems/core';
import { resolveExistingAccountByEmail } from '@/lib/auth/account-providers.server';
import { interpretSignUpResponse } from '@/lib/auth/signup-result';
import {
  checkRateLimit,
  clientIpFromRequest,
  rateLimitHeaders,
} from '@/lib/rate-limit';
import { createClient } from '@/lib/supabase/server';

type SignUpBody = {
  email?: string;
  password?: string;
  profile?: {
    fullName?: string;
    username?: string;
    phone?: string;
    addressLine?: string;
    city?: string;
    postcode?: string;
  };
};

/**
 * Trusted signup endpoint.
 * Provider lookup runs only after Auth already signals a duplicate — this is not
 * a public email/provider oracle.
 */
export async function POST(request: Request) {
  const limited = checkRateLimit({
    key: `sign-up:${clientIpFromRequest(request)}`,
    limit: 8,
    windowMs: 15 * 60_000,
  });
  if (!limited.ok) {
    return NextResponse.json(
      { status: 'error', message: 'Too many sign-up attempts. Try again later.' },
      { status: 429, headers: rateLimitHeaders(limited) },
    );
  }

  let body: SignUpBody;
  try {
    body = (await request.json()) as SignUpBody;
  } catch {
    return NextResponse.json({ status: 'error', message: 'Invalid request' }, { status: 400 });
  }

  const email = body.email?.trim() ?? '';
  const password = body.password ?? '';
  const fullName = body.profile?.fullName?.trim() ?? '';
  const username = normalizeUsername(body.profile?.username ?? '');

  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    password.length < 8 ||
    fullName.length < 1 ||
    !isUsernameValid(username)
  ) {
    return NextResponse.json({ status: 'error', message: 'Invalid signup payload' }, { status: 400 });
  }

  try {
    const supabase = await createClient();
    const origin = new URL(request.url).origin;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          display_name: fullName,
          username,
          phone: body.profile?.phone?.trim() || null,
          address_line: body.profile?.addressLine?.trim() || null,
          city: body.profile?.city?.trim() || null,
          postcode: body.profile?.postcode?.trim() || null,
        },
        emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent('/verify-email')}`,
      },
    });

    const interpretation = interpretSignUpResponse({
      user: data.user,
      session: data.session,
      error,
      fallbackError: 'Sign up failed',
    });

    if (interpretation.kind === 'existing_account') {
      const details = await resolveExistingAccountByEmail(email);
      return NextResponse.json({
        status: 'existing_account',
        providers: details?.providers ?? [],
        emailConfirmed: details?.emailConfirmed ?? null,
      });
    }

    if (interpretation.kind === 'error') {
      return NextResponse.json(
        { status: 'error', message: interpretation.message },
        { status: 400 },
      );
    }

    if (interpretation.kind === 'needs_confirmation') {
      return NextResponse.json({ status: 'needs_confirmation' });
    }

    return NextResponse.json({ status: 'signed_in' });
  } catch (error) {
    return NextResponse.json(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Sign up unavailable',
      },
      { status: 500 },
    );
  }
}
