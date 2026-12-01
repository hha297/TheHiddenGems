import {
  extractAuthProviders,
  type ExistingAccountDetails,
} from '@/lib/auth/account-providers';
import { createAdminClient } from '@/lib/supabase/admin';

type AdminUserLike = {
  email?: string | null;
  email_confirmed_at?: string | null;
  identities?: Array<{ provider?: string | null }> | null;
  app_metadata?: {
    provider?: string | null;
    providers?: string[] | null;
  } | null;
};

/**
 * Server-only: resolve providers for an email after signup already indicated a conflict.
 * Uses the Auth Admin API — never call from the browser.
 */
export async function resolveExistingAccountByEmail(
  email: string,
): Promise<ExistingAccountDetails | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  const admin = createAdminClient();
  if (!admin) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) return null;

  // GoTrue supports email filtering on the admin users endpoint.
  const response = await fetch(
    `${url}/auth/v1/admin/users?email=${encodeURIComponent(normalized)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
      },
      cache: 'no-store',
    },
  );

  if (!response.ok) return null;

  const payload = (await response.json()) as
    | { users?: AdminUserLike[] }
    | AdminUserLike
    | null;

  const users: AdminUserLike[] = Array.isArray((payload as { users?: AdminUserLike[] })?.users)
    ? ((payload as { users: AdminUserLike[] }).users ?? [])
    : payload && typeof payload === 'object' && 'email' in payload
      ? [payload as AdminUserLike]
      : [];

  const match =
    users.find((user) => (user.email ?? '').trim().toLowerCase() === normalized) ?? users[0];

  if (!match) return null;

  return {
    providers: extractAuthProviders(match),
    emailConfirmed: Boolean(match.email_confirmed_at),
  };
}
