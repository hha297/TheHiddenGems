'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { ChevronLeft } from 'lucide-react';
import { PlaceCard } from '@/components/place/PlaceCard';
import { SiteHeader } from '@/components/layout/SiteHeader';
import type { RelatedPlaceCard } from '@/lib/place-detail';

type RelatedPlacesGridPageProps = {
  place: { slug: string; name: string };
  related: RelatedPlaceCard[];
};

export function RelatedPlacesGridPage({ place, related }: RelatedPlacesGridPageProps) {
  const { t } = useTranslation(['places', 'common']);

  return (
    <div className="min-h-dvh bg-[var(--color-canvas)]">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-6 lg:px-8">
        <Link
          href={`/places/${place.slug}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-muted)] transition hover:text-[var(--color-ink)]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
          {place.name}
        </Link>

        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[var(--color-ink)]">
          {t('places:discoverMore')}
        </h1>
        <p className="mt-2 text-sm text-[var(--color-muted)]">
          {t('places:relatedNearPlace', { name: place.name })}
        </p>

        {related.length === 0 ? (
          <p className="mt-10 text-sm text-[var(--color-muted)]">{t('places:relatedEmpty')}</p>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <li key={item.id}>
                <PlaceCard
                  variant="compact"
                  place={{
                    id: item.id,
                    slug: item.slug,
                    name: item.name,
                    addressLine: item.addressLine,
                    locality: item.locality,
                    region: item.region,
                    countryCode: item.countryCode,
                    primaryCategorySlug: item.primaryCategorySlug,
                    coverMediaUrl: item.coverMediaUrl,
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
