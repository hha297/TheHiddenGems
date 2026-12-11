import { createClient as createBrowserLikeClient } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';

/**
 * Resolve the authenticated user for App Router API handlers.
 * Supports cookie SSR sessions (web) and `Authorization: Bearer <access_token>` (mobile).
 */
export async function getRouteUser(request: Request) {
  const authHeader = request.headers.get('authorization');
  const bearer = authHeader?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();

  if (bearer) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!supabaseUrl || !supabaseKey) {
      return { user: null, supabase: null as Awaited<ReturnType<typeof createClient>> | null };
    }

    const supabase = createBrowserLikeClient(supabaseUrl, supabaseKey, {
      global: {
        headers: {
          Authorization: `Bearer ${bearer}`,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser(bearer);

    return { user, supabase };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { user, supabase };
}
