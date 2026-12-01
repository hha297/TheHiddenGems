export type AuthProviderKind = 'google' | 'github' | 'email';

export type ExistingAccountDetails = {
  providers: AuthProviderKind[];
  emailConfirmed: boolean;
};

type IdentityLike = { provider?: string | null };

type AdminUserLike = {
  email?: string | null;
  email_confirmed_at?: string | null;
  identities?: IdentityLike[] | null;
  app_metadata?: {
    provider?: string | null;
    providers?: string[] | null;
  } | null;
};

function normalizeProvider(raw: string | null | undefined): AuthProviderKind | null {
  const value = (raw ?? '').trim().toLowerCase();
  if (value === 'google') return 'google';
  if (value === 'github') return 'github';
  if (value === 'email' || value === 'password') return 'email';
  return null;
}

/** Map Auth identity / app_metadata providers into our supported kinds. */
export function extractAuthProviders(user: AdminUserLike): AuthProviderKind[] {
  const found = new Set<AuthProviderKind>();

  for (const identity of user.identities ?? []) {
    const kind = normalizeProvider(identity.provider);
    if (kind) found.add(kind);
  }

  const metaProviders = user.app_metadata?.providers ?? [];
  for (const provider of metaProviders) {
    const kind = normalizeProvider(provider);
    if (kind) found.add(kind);
  }

  const primary = normalizeProvider(user.app_metadata?.provider);
  if (primary) found.add(primary);

  // Confirmed email/password users sometimes only expose email via confirmation fields.
  if (found.size === 0 && user.email_confirmed_at) {
    found.add('email');
  }

  return [...found];
}

export function isOAuthOnlyAccount(providers: AuthProviderKind[]): boolean {
  return providers.length > 0 && providers.every((p) => p === 'google' || p === 'github');
}
