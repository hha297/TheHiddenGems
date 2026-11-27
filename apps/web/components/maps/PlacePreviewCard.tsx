'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { getCategoryBySlug } from '@hiddengems/categories';
import type { PlaceSummary } from '@hiddengems/types';
import { Button } from '@/components/ui/button';

type PlacePreviewCardProps = {
  place: PlaceSummary;
  onClose: () => void;
};

export function PlacePreviewCard({ place, onClose }: PlacePreviewCardProps) {
  const { t } = useTranslation(['places', 'categories', 'common']);
  const location = [place.locality, place.countryCode].filter(Boolean).join(', ');
  const category = place.primaryCategorySlug
    ? getCategoryBySlug(place.primaryCategorySlug)
    : undefined;

  return (
    <aside
      className="absolute bottom-4 left-4 z-[45] w-[min(100%-2rem,340px)] rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-medium)] md:top-4 md:bottom-auto"
      aria-label={t('places:preview')}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-[var(--color-muted)] uppercase">
            {category ? t(`categories:${category.labelKey}`) : t('places:preview')}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[var(--color-ink)]">{place.name}</h2>
          {location ? <p className="mt-1 text-sm text-[var(--color-muted)]">{location}</p> : null}
        </div>
        <Button variant="ghost" size="icon" aria-label={t('common:close')} onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>

      {place.coverMediaUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={place.coverMediaUrl}
          alt=""
          className="mb-3 h-36 w-full rounded-[var(--radius-md)] object-cover"
        />
      ) : (
        <div className="mb-3 h-24 rounded-[var(--radius-md)] bg-[var(--color-surface-soft)]" />
      )}

      <Link
        href={`/places/${place.slug}`}
        className="inline-flex h-11 w-full items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] text-sm font-semibold text-[var(--color-on-primary)] transition hover:bg-[var(--color-primary-hover)]"
      >
        {t('places:openPlace')}
      </Link>
    </aside>
  );
}
