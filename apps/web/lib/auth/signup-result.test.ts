import { describe, expect, it } from 'vitest';
import {
  classifySignInError,
  interpretSignUpResponse,
  isExplicitExistingAccountError,
  isObfuscatedExistingAccountUser,
} from './signup-result';

describe('isObfuscatedExistingAccountUser', () => {
  it('detects empty identities array', () => {
    expect(isObfuscatedExistingAccountUser({ id: '1', identities: [] })).toBe(true);
  });

  it('treats missing identities as not obfuscated', () => {
    expect(isObfuscatedExistingAccountUser({ id: '1' })).toBe(false);
    expect(isObfuscatedExistingAccountUser(null)).toBe(false);
  });

  it('treats real identities as a new/valid signup user', () => {
    expect(
      isObfuscatedExistingAccountUser({
        id: '1',
        identities: [{ provider: 'email' }],
      }),
    ).toBe(false);
  });
});

describe('isExplicitExistingAccountError', () => {
  it('matches known codes and messages', () => {
    expect(isExplicitExistingAccountError({ code: 'user_already_exists' })).toBe(true);
    expect(isExplicitExistingAccountError({ message: 'User already registered' })).toBe(true);
    expect(isExplicitExistingAccountError({ message: 'Network error' })).toBe(false);
  });
});

describe('interpretSignUpResponse', () => {
  it('flags obfuscated duplicates even when API returns no error', () => {
    expect(
      interpretSignUpResponse({
        user: { id: 'u1', identities: [] },
        session: null,
        error: null,
      }),
    ).toEqual({ kind: 'existing_account' });
  });

  it('flags explicit duplicate errors', () => {
    expect(
      interpretSignUpResponse({
        user: null,
        session: null,
        error: { message: 'User already registered' },
      }),
    ).toEqual({ kind: 'existing_account' });
  });

  it('returns needs_confirmation for a real new user without session', () => {
    expect(
      interpretSignUpResponse({
        user: { id: 'u1', identities: [{ provider: 'email' }] },
        session: null,
        error: null,
      }),
    ).toEqual({ kind: 'needs_confirmation' });
  });

  it('returns signed_in when a session is present', () => {
    expect(
      interpretSignUpResponse({
        user: { id: 'u1', identities: [{ provider: 'email' }] },
        session: { access_token: 'x' },
        error: null,
      }),
    ).toEqual({ kind: 'signed_in' });
  });

  it('returns generic errors for other failures', () => {
    expect(
      interpretSignUpResponse({
        user: null,
        session: null,
        error: { message: 'Signup disabled' },
      }),
    ).toEqual({ kind: 'error', message: 'Signup disabled' });
  });
});

describe('classifySignInError', () => {
  it('detects unconfirmed email', () => {
    expect(classifySignInError({ code: 'email_not_confirmed' })).toBe('email_not_confirmed');
    expect(classifySignInError({ message: 'Email not confirmed' })).toBe('email_not_confirmed');
  });

  it('detects invalid credentials', () => {
    expect(classifySignInError({ message: 'Invalid login credentials' })).toBe(
      'invalid_credentials',
    );
  });

  it('falls back to other', () => {
    expect(classifySignInError({ message: 'Service unavailable' })).toBe('other');
  });
});
