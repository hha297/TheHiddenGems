import type { Metadata } from 'next';
import Link from 'next/link';
import { RelatedPlacesGridPage } from '@/components/place/RelatedPlacesGridPage';
import { fetchRelatedPlacesBySlug } from '@/lib/place-detail';

type RelatedPlacesPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: RelatedPlacesPageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const { createClient } = await import('@/lib/supabase/server');
    const supabase = await createClient();
    const { data } = await supabase
      .from('places')
      .select('name')
      .eq('slug', slug)
      .maybeSingle();
    if (!data?.name) return { title: 'More places' };
    return { title: `More near ${data.name}` };
  } catch {
    return { title: 'More places' };
  }
}

export default async function RelatedPlacesPage({ params }: RelatedPlacesPageProps) {
  const { slug } = await params;

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-[var(--color-ink)]">Unavailable</h1>
      </main>
    );
  }

  const { createClient } = await import('@/lib/supabase/server');
  const supabase = await createClient();
  const payload = await fetchRelatedPlacesBySlug(supabase, slug, 24);

  if (!payload) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-[var(--color-ink)]">Place not found</h1>
        <Link href="/" className="mt-4 inline-flex text-sm font-semibold text-[var(--color-primary)]">
          Home
        </Link>
      </main>
    );
  }

  return <RelatedPlacesGridPage place={payload.place} related={payload.related} />;
}
