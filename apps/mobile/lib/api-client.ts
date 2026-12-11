import { getApiBaseUrl } from '@/lib/env';
import { getMobileSupabaseClient } from '@/lib/supabase';

/** Authenticated fetch against the web API origin (Bearer access token). */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const supabase = getMobileSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.access_token) {
    throw new Error('AUTH_REQUIRED');
  }

  const base = getApiBaseUrl();
  const url = path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${session.access_token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  return fetch(url, {
    ...init,
    headers,
  });
}
