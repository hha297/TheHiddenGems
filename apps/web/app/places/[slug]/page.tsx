import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { PlaceDetailView } from '@/components/place/PlaceDetailView';
import { fetchPlaceDetailBySlug } from '@/lib/place-detail';
import {
  fetchPlaceSeoBySlug,
  isPlaceIndexable,
  placeSeoDescription,
} from '@/lib/seo-content';
import { buildSocialMetadata, noIndexMetadata } from '@/lib/seo';

type PlaceDetailPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: PlaceDetailPageProps): Promise<Metadata> {
  const { slug } = await params;
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return { title: 'Place' };
  }

  try {
    const place = await fetchPlaceSeoBySlug(slug);
    if (!place) return noIndexMetadata('Place');

    const indexable = isPlaceIndexable(place);
    return buildSocialMetadata({
      title: place.name,
      description: placeSeoDescription(place),
      path: `/places/${slug}`,
      imageUrl: place.imageUrl,
      type: 'article',
      indexable,
    });
  } catch {
    return { title: 'Place' };
  }
}

export default async function PlaceDetailPage({ params }: PlaceDetailPageProps) {
  const { slug } = await params;

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-[var(--color-ink)]">Place unavailable</h1>
        <Link href="/" className="mt-4 inline-flex text-sm font-semibold text-[var(--color-primary)]">
          Home
        </Link>
      </main>
    );
  }

  const { createClient } = await import('@/lib/supabase/server');
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const detail = await fetchPlaceDetailBySlug(supabase, slug, user?.id ?? null);

  if (!detail) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-[var(--color-ink)]">Place not found</h1>
        <Link href="/" className="mt-4 inline-flex text-sm font-semibold text-[var(--color-primary)]">
          Home
        </Link>
      </main>
    );
  }

  return (
    <Suspense fallback={null}>
      <PlaceDetailView
        initial={detail}
        mapboxToken={process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN ?? null}
      />
    </Suspense>
  );
}
