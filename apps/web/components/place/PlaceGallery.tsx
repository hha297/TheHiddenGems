'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { CategoryVisual } from '@/components/place/CategoryVisual';
import { Button } from '@/components/ui/button';
import type { PlaceMediaItem } from '@/lib/place-detail';
import { cn } from '@/lib/utils';

type PlaceGalleryProps = {
  media: PlaceMediaItem[];
  categorySlug: string | null;
  placeName: string;
  className?: string;
  /** Taller/shorter main frame for different page layouts. */
  frameClassName?: string;
};

export function PlaceGallery({
  media,
  categorySlug,
  placeName,
  className,
  frameClassName,
}: PlaceGalleryProps) {
  const { t } = useTranslation(['places', 'common']);
  const [active, setActive] = useState(0);
  const [lightbox, setLightbox] = useState(false);

  const go = useCallback(
    (delta: number) => {
      if (media.length === 0) return;
      setActive((i) => (i + delta + media.length) % media.length);
    },
    [media.length],
  );

  useEffect(() => {
    if (!lightbox) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setLightbox(false);
      if (event.key === 'ArrowRight') go(1);
      if (event.key === 'ArrowLeft') go(-1);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, go]);

  const current = media[Math.min(active, Math.max(media.length - 1, 0))];

  if (!current) {
    return (
      <CategoryVisual
        categorySlug={categorySlug}
        size="hero"
        className={cn(
          'min-h-[280px] w-full rounded-[var(--radius-xl)] sm:min-h-[360px] lg:min-h-full lg:min-h-[420px]',
          className,
          frameClassName,
        )}
      />
    );
  }

  return (
    <div className={cn(className)}>
      <div className="relative overflow-hidden rounded-[var(--radius-xl)] bg-[var(--color-surface-soft)] shadow-[var(--shadow-medium)]">
        <button
          type="button"
          className="group relative block w-full"
          onClick={() => setLightbox(true)}
          aria-label={t('places:openGallery')}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={current.url}
            alt={current.altText || placeName}
            className={cn(
              'w-full object-cover transition duration-700 group-hover:scale-[1.015]',
              frameClassName ?? 'aspect-[16/10] max-h-[min(68vh,520px)]',
            )}
          />
          <span className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/10" />
          <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-sm">
            <Expand className="h-3.5 w-3.5" aria-hidden />
            {media.length > 1 ? `${active + 1} / ${media.length}` : t('places:openGallery')}
          </span>
        </button>

        {media.length > 1 ? (
          <>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('places:previousPhoto')}
              className="absolute top-1/2 left-3 h-10 w-10 -translate-y-1/2 rounded-full bg-[var(--color-surface)]/90 text-[var(--color-ink)] shadow-[var(--shadow-medium)] hover:bg-[var(--color-surface)]"
              onClick={() => go(-1)}
            >
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t('places:nextPhoto')}
              className="absolute top-1/2 right-3 h-10 w-10 -translate-y-1/2 rounded-full bg-[var(--color-surface)]/90 text-[var(--color-ink)] shadow-[var(--shadow-medium)] hover:bg-[var(--color-surface)]"
              onClick={() => go(1)}
            >
              <ChevronRight className="h-5 w-5" />
            </Button>
          </>
        ) : null}
      </div>

      {media.length > 1 ? (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
          {media.map((item, index) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActive(index)}
              className={cn(
                'h-[4.5rem] w-[5.5rem] shrink-0 rounded-[var(--radius-md)] border-2 p-0 transition',
                index === active
                  ? 'border-[var(--color-primary)]'
                  : 'border-transparent opacity-80 hover:opacity-100',
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt=""
                className="h-full w-full rounded-[calc(var(--radius-md)-2px)] object-cover"
              />
            </button>
          ))}
        </div>
      ) : null}

      {lightbox ? (
        <div
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/90 p-4 animate-[place-fade-up_0.2s_ease-out]"
          role="dialog"
          aria-modal
          aria-label={t('places:openGallery')}
          onClick={() => setLightbox(false)}
        >
          <Button
            variant="ghost"
            size="icon"
            aria-label={t('common:close')}
            className="absolute top-4 right-4 h-11 w-11 rounded-full bg-white/10 text-white hover:bg-white/20"
            onClick={() => setLightbox(false)}
          >
            <X className="h-5 w-5" />
          </Button>
          {media.length > 1 ? (
            <>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('places:previousPhoto')}
                className="absolute left-3 h-11 w-11 rounded-full bg-white/10 text-white hover:bg-white/20 md:left-8"
                onClick={(e) => {
                  e.stopPropagation();
                  go(-1);
                }}
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('places:nextPhoto')}
                className="absolute right-3 h-11 w-11 rounded-full bg-white/10 text-white hover:bg-white/20 md:right-8"
                onClick={(e) => {
                  e.stopPropagation();
                  go(1);
                }}
              >
                <ChevronRight className="h-5 w-5" />
              </Button>
            </>
          ) : null}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={current.url}
            alt={current.altText || placeName}
            className="max-h-[90vh] max-w-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : null}
    </div>
  );
}
