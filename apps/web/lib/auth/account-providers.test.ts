import { describe, expect, it } from 'vitest';
import { extractAuthProviders, isOAuthOnlyAccount } from './account-providers';

describe('extractAuthProviders', () => {
  it('reads google from identities', () => {
    expect(
      extractAuthProviders({
        identities: [{ provider: 'google' }],
      }),
    ).toEqual(['google']);
  });

  it('reads github and email together', () => {
    expect(
      extractAuthProviders({
        identities: [{ provider: 'github' }, { provider: 'email' }],
        app_metadata: { providers: ['github', 'email'] },
      }).sort(),
    ).toEqual(['email', 'github']);
  });

  it('falls back to confirmed email when identities are missing', () => {
    expect(
      extractAuthProviders({
        email_confirmed_at: '2026-01-01T00:00:00Z',
      }),
    ).toEqual(['email']);
  });
});

describe('isOAuthOnlyAccount', () => {
  it('is true for google/github only', () => {
    expect(isOAuthOnlyAccount(['google'])).toBe(true);
    expect(isOAuthOnlyAccount(['github', 'google'])).toBe(true);
  });

  it('is false when email is present or providers empty', () => {
    expect(isOAuthOnlyAccount(['email'])).toBe(false);
    expect(isOAuthOnlyAccount(['google', 'email'])).toBe(false);
    expect(isOAuthOnlyAccount([])).toBe(false);
  });
});
