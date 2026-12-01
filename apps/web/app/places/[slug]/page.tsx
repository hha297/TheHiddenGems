import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { PlaceDetailView } from '@/components/place/PlaceDetailView';
import { fetchPlaceDetailBySlug } from '@/lib/place-detail';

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
    const { createClient } = await import('@/lib/supabase/server');
    const supabase = await createClient();
    const { data } = await supabase
      .from('places')
      .select('name, locality, country_code')
      .eq('slug', slug)
      .maybeSingle();
    if (!data?.name) return { title: 'Place' };
    const location = [data.locality, data.country_code].filter(Boolean).join(', ');
    return {
      title: data.name,
      description: location ? `${data.name} · ${location}` : data.name,
    };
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
          Back to map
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
          Back to map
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
