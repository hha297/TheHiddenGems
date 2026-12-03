import { createClient } from '@/lib/supabase/server';

export type AppRole = 'user' | 'tester' | 'admin';

/**
 * Resolve the signed-in user's app role from `profiles.role` (server-only).
 * Never trust client-reported roles for authorization.
 */
export async function getViewerAppRole(): Promise<{
  userId: string | null;
  email: string | null;
  role: AppRole;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { userId: null, email: null, role: 'user' };
  }

  const { data } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  const role = (data?.role as AppRole | undefined) ?? 'user';
  return {
    userId: user.id,
    email: user.email ?? null,
    role: role === 'admin' || role === 'tester' ? role : 'user',
  };
}

export async function requireAdminUser(): Promise<
  | { ok: true; userId: string; email: string | null; role: 'admin' }
  | { ok: false; status: 401 | 403 }
> {
  const viewer = await getViewerAppRole();
  if (!viewer.userId) return { ok: false, status: 401 };
  if (viewer.role !== 'admin') return { ok: false, status: 403 };
  return {
    ok: true,
    userId: viewer.userId,
    email: viewer.email,
    role: 'admin',
  };
}
