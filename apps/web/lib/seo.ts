import type { Metadata } from 'next';
import { createClient as createSupabaseJsClient } from '@supabase/supabase-js';
import {
  absoluteUrl,
  DEFAULT_OG_IMAGE,
  SITE_NAME,
  SITE_URL,
  truncateDescription,
} from '@/lib/seo-utils';

export { absoluteUrl, DEFAULT_OG_IMAGE, SITE_NAME, SITE_URL, truncateDescription };

/** Cookie-free anon client for sitemap / public metadata (RLS still applies). */
export function createPublicSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) return null;
  return createSupabaseJsClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
}

export function buildSocialMetadata(input: {
  title: string;
  description?: string;
  path: string;
  imageUrl?: string | null;
  type?: 'website' | 'article';
  indexable?: boolean;
}): Metadata {
  const url = absoluteUrl(input.path);
  const description = input.description ?? undefined;
  const image = input.imageUrl?.trim() || absoluteUrl(DEFAULT_OG_IMAGE);
  const indexable = input.indexable !== false;

  return {
    title: input.title,
    description,
    alternates: { canonical: url },
    robots: indexable
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      title: input.title,
      description,
      url,
      siteName: SITE_NAME,
      type: input.type ?? 'website',
      images: [{ url: image }],
    },
    twitter: {
      card: 'summary_large_image',
      title: input.title,
      description,
      images: [image],
    },
  };
}

export function noIndexMetadata(title: string): Metadata {
  return {
    title,
    robots: { index: false, follow: false },
  };
}
