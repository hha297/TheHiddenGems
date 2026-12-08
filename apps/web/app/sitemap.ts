import type { MetadataRoute } from 'next';
import { createPublicSupabaseClient, SITE_URL } from '@/lib/seo';

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

async function fetchAllIds<T extends { updated_at?: string | null; created_at?: string | null }>(
  loadPage: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const from = page * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;
    const { data, error } = await loadPage(from, to);
    if (error) {
      console.error('[sitemap] page failed', error.message);
      break;
    }
    if (!data?.length) break;
    rows.push(...data);
    if (data.length < PAGE_SIZE) break;
  }
  return rows;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = [
    '',
    '/about',
    '/how-it-works',
    '/help',
    '/contact',
    '/community-guidelines',
    '/terms',
    '/privacy',
    '/cookies',
    '/sign-in',
    '/sign-up',
    '/collections',
  ];

  const lastModified = new Date();
  const entries: MetadataRoute.Sitemap = staticRoutes.map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified,
    changeFrequency: path === '' || path === '/collections' ? 'daily' : 'monthly',
    priority: path === '' ? 1 : path === '/collections' ? 0.8 : 0.6,
  }));

  const supabase = createPublicSupabaseClient();
  if (!supabase) return entries;

  try {
    const [places, collections, profiles] = await Promise.all([
      fetchAllIds<{ slug: string; updated_at: string | null }>((from, to) =>
        supabase
          .from('places')
          .select('slug, updated_at')
          .eq('status', 'published')
          .eq('moderation_status', 'approved')
          .order('updated_at', { ascending: false })
          .range(from, to),
      ),
      fetchAllIds<{ id: string; updated_at: string | null }>((from, to) =>
        supabase
          .from('collections')
          .select('id, updated_at')
          .eq('visibility', 'public')
          .order('updated_at', { ascending: false })
          .range(from, to),
      ),
      fetchAllIds<{ username: string; updated_at: string | null; created_at: string | null }>(
        (from, to) =>
          supabase
            .from('profiles')
            .select('username, updated_at, created_at')
            .not('username', 'is', null)
            .order('updated_at', { ascending: false })
            .range(from, to),
      ),
    ]);

    for (const place of places) {
      if (!place.slug) continue;
      entries.push({
        url: `${SITE_URL}/places/${place.slug}`,
        lastModified: place.updated_at ? new Date(place.updated_at) : lastModified,
        changeFrequency: 'weekly',
        priority: 0.7,
      });
    }

    for (const collection of collections) {
      entries.push({
        url: `${SITE_URL}/collections/${collection.id}`,
        lastModified: collection.updated_at ? new Date(collection.updated_at) : lastModified,
        changeFrequency: 'weekly',
        priority: 0.65,
      });
    }

    for (const profile of profiles) {
      const username = profile.username?.trim();
      if (!username) continue;
      entries.push({
        url: `${SITE_URL}/users/${encodeURIComponent(username)}`,
        lastModified: profile.updated_at
          ? new Date(profile.updated_at)
          : profile.created_at
            ? new Date(profile.created_at)
            : lastModified,
        changeFrequency: 'weekly',
        priority: 0.5,
      });
    }
  } catch (err) {
    console.error('[sitemap] failed', err instanceof Error ? err.message : err);
  }

  return entries;
}
