'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PlaceCard, type PlaceCardData } from '@/components/place/PlaceCard';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type RelatedPlacesCarouselProps = {
  places: PlaceCardData[];
  className?: string;
};

/**
 * Horizontal related-places rail.
 * Clipped so absolute arrows / wide cards never spill into page chrome.
 */
export function RelatedPlacesCarousel({ places, className }: RelatedPlacesCarouselProps) {
  const { t } = useTranslation('common');
  const scrollerRef = useRef<HTMLUListElement | null>(null);
  const dragRef = useRef<{
    pointerId: number | null;
    startX: number;
    startScroll: number;
    moved: boolean;
  }>({ pointerId: null, startX: 0, startScroll: 0, moved: false });
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);
  const [dragging, setDragging] = useState(false);

  const syncEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft < max - 4);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    syncEdges();
    el.addEventListener('scroll', syncEdges, { passive: true });
    const resize = new ResizeObserver(() => syncEdges());
    resize.observe(el);
    return () => {
      el.removeEventListener('scroll', syncEdges);
      resize.disconnect();
    };
  }, [places.length, syncEdges]);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    function onWheel(event: WheelEvent) {
      if (!el) return;
      if (window.matchMedia('(max-width: 767px)').matches) return;
      const dominantX = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const delta = dominantX ? event.deltaX : event.deltaY;
      if (delta === 0) return;
      if (!dominantX && el.scrollWidth <= el.clientWidth + 4) return;
      event.preventDefault();
      el.scrollLeft += delta;
    }
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [places.length]);

  function scrollByPage(direction: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    const delta = Math.max(el.clientWidth * 0.85, 200) * direction;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  }

  function onPointerDown(event: React.PointerEvent<HTMLUListElement>) {
    if (event.button !== 0) return;
    if (event.pointerType === 'touch') return;
    const el = scrollerRef.current;
    if (!el) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScroll: el.scrollLeft,
      moved: false,
    };
    setDragging(true);
    el.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event: React.PointerEvent<HTMLUListElement>) {
    const drag = dragRef.current;
    const el = scrollerRef.current;
    if (drag.pointerId !== event.pointerId || !el) return;
    const dx = event.clientX - drag.startX;
    if (!drag.moved && Math.abs(dx) < 6) return;
    drag.moved = true;
    el.scrollLeft = drag.startScroll - dx;
  }

  function endDrag(event: React.PointerEvent<HTMLUListElement>) {
    const drag = dragRef.current;
    const el = scrollerRef.current;
    if (drag.pointerId !== event.pointerId) return;
    if (el?.hasPointerCapture(event.pointerId)) {
      el.releasePointerCapture(event.pointerId);
    }
    if (drag.moved) {
      const blockClick = (clickEvent: MouseEvent) => {
        clickEvent.preventDefault();
        clickEvent.stopPropagation();
      };
      el?.addEventListener('click', blockClick, true);
      window.setTimeout(() => el?.removeEventListener('click', blockClick, true), 0);
    }
    dragRef.current = { pointerId: null, startX: 0, startScroll: 0, moved: false };
    setDragging(false);
  }

  if (places.length === 0) return null;

  return (
    <div className={cn('relative min-w-0', className)}>
      <div className="min-w-0 overflow-x-clip">
        <ul
          ref={scrollerRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className={cn(
            'flex min-w-0 touch-pan-x snap-x snap-mandatory gap-2.5 overflow-x-auto overscroll-x-contain scroll-smooth pb-1 select-none md:gap-3',
            '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            dragging ? 'cursor-grabbing' : 'cursor-grab',
          )}
        >
          {places.map((place) => (
            <li
              key={place.id}
              className={cn(
                'min-w-0 shrink-0 snap-start',
                'w-[11.25rem] sm:w-[13rem] md:w-[min(16.5rem,calc((100%-0.75rem)/2))] lg:w-[min(17.5rem,calc((100%-1.5rem)/3))]',
              )}
            >
              <PlaceCard variant="compact" place={place} />
            </li>
          ))}
        </ul>
      </div>

      {places.length > 1 ? (
        <>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className={cn(
              'absolute top-1/2 left-0 z-10 inline-flex size-10 -translate-x-1/3 -translate-y-1/2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/95 p-0 shadow-[var(--shadow-medium)] backdrop-blur-sm sm:size-11',
              !canPrev && 'pointer-events-none opacity-0',
            )}
            disabled={!canPrev}
            aria-label={t('previous')}
            onClick={() => scrollByPage(-1)}
          >
            <ChevronLeft className="size-5" />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            className={cn(
              'absolute top-1/2 right-0 z-10 inline-flex size-10 translate-x-1/3 -translate-y-1/2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/95 p-0 shadow-[var(--shadow-medium)] backdrop-blur-sm sm:size-11',
              !canNext && 'pointer-events-none opacity-0',
            )}
            disabled={!canNext}
            aria-label={t('next')}
            onClick={() => scrollByPage(1)}
          >
            <ChevronRight className="size-5" />
          </Button>
        </>
      ) : null}
    </div>
  );
}
