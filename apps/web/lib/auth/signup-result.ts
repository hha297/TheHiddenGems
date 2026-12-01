/**
 * Helpers for interpreting Supabase Auth signup/sign-in responses without
 * introducing extra email-enumeration surfaces of our own.
 */

export type AuthApiErrorLike = {
  message?: string;
  code?: string;
  status?: number;
} | null;

export type AuthUserLike = {
  id?: string;
  email?: string | null;
  identities?: Array<{ provider?: string | null }> | null;
} | null;

export type SignUpInterpretation =
  | { kind: 'signed_in' }
  | { kind: 'needs_confirmation' }
  | { kind: 'existing_account' }
  | { kind: 'error'; message: string };

function normalizeMessage(error: AuthApiErrorLike): string {
  return error?.message?.trim() ?? '';
}

function normalizeCode(error: AuthApiErrorLike): string {
  return (error?.code ?? '').trim().toLowerCase();
}

/** Explicit duplicate signup signals returned by Auth (when not obfuscated). */
export function isExplicitExistingAccountError(error: AuthApiErrorLike): boolean {
  if (!error) return false;
  const code = normalizeCode(error);
  if (
    code === 'user_already_exists' ||
    code === 'email_exists' ||
    code === 'identity_already_exists'
  ) {
    return true;
  }
  const message = normalizeMessage(error).toLowerCase();
  return (
    /already\s+registered/.test(message) ||
    /user\s+already\s+exists/.test(message) ||
    /email\s+address\s+is\s+already/.test(message) ||
    /already\s+been\s+registered/.test(message)
  );
}

/**
 * Supabase email-enumeration protection: signup may succeed with a user object
 * whose `identities` array is empty when the email is already registered.
 */
export function isObfuscatedExistingAccountUser(user: AuthUserLike): boolean {
  if (!user) return false;
  return Array.isArray(user.identities) && user.identities.length === 0;
}

export function interpretSignUpResponse(params: {
  user: AuthUserLike;
  session: unknown;
  error: AuthApiErrorLike;
  fallbackError?: string;
}): SignUpInterpretation {
  const { user, session, error, fallbackError = 'Sign up failed' } = params;

  if (isExplicitExistingAccountError(error) || isObfuscatedExistingAccountUser(user)) {
    return { kind: 'existing_account' };
  }

  if (error) {
    return { kind: 'error', message: normalizeMessage(error) || fallbackError };
  }

  if (session) {
    return { kind: 'signed_in' };
  }

  if (user) {
    return { kind: 'needs_confirmation' };
  }

  return { kind: 'error', message: fallbackError };
}

export type SignInFailureKind =
  | 'email_not_confirmed'
  | 'invalid_credentials'
  | 'other';

export function classifySignInError(error: AuthApiErrorLike): SignInFailureKind {
  if (!error) return 'other';
  const code = normalizeCode(error);
  const message = normalizeMessage(error).toLowerCase();

  if (code === 'email_not_confirmed' || /email\s+not\s+confirmed/.test(message)) {
    return 'email_not_confirmed';
  }

  if (
    code === 'invalid_credentials' ||
    /invalid\s+login\s+credentials/.test(message) ||
    /invalid\s+credentials/.test(message)
  ) {
    return 'invalid_credentials';
  }

  return 'other';
}
