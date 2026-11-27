import Link from 'next/link';

type PlaceDetailPageProps = {
  params: Promise<{ slug: string }>;
};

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
  const { data: place } = await supabase
    .from('places')
    .select('id, slug, name, description, locality, region, country_code, status')
    .eq('slug', slug)
    .maybeSingle();

  if (!place) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="text-2xl font-semibold text-[var(--color-ink)]">Place not found</h1>
        <Link href="/" className="mt-4 inline-flex text-sm font-semibold text-[var(--color-primary)]">
          Back to map
        </Link>
      </main>
    );
  }

  const location = [place.locality, place.region, place.country_code].filter(Boolean).join(', ');

  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/" className="text-sm font-semibold text-[var(--color-primary)]">
        ← Map
      </Link>
      <h1 className="mt-4 text-3xl font-semibold text-[var(--color-ink)]">{place.name}</h1>
      {location ? <p className="mt-2 text-[var(--color-muted)]">{location}</p> : null}
      {place.description ? (
        <p className="mt-6 text-base leading-relaxed text-[var(--color-body)]">{place.description}</p>
      ) : null}
      <p className="mt-8 text-xs tracking-wide text-[var(--color-muted)] uppercase">{place.status}</p>
    </main>
  );
}
