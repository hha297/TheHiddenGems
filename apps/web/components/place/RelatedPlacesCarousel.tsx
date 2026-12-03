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

/** Up to 3 wider cards visible; arrows + drag/swipe/wheel scroll. */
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

  // Prefer horizontal browsing with the mouse wheel while hovered.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    function onWheel(event: WheelEvent) {
      if (!el) return;
      const dominantX = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const delta = dominantX ? event.deltaX : event.deltaY;
      if (delta === 0) return;
      // Only hijack vertical wheel when there is something to scroll sideways.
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
    const delta = Math.max(el.clientWidth * 0.92, 240) * direction;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  }

  function onPointerDown(event: React.PointerEvent<HTMLUListElement>) {
    if (event.button !== 0) return;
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
    // Block the click that follows a drag so cards don't open accidentally.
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
    <div className={cn('relative overflow-visible', className)}>
      <div
        className={cn(
          'relative overflow-visible',
          canPrev &&
            'before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:z-10 before:w-10 before:bg-gradient-to-r before:from-[var(--color-canvas)] before:to-transparent before:content-[""] sm:before:w-14',
          canNext &&
            'after:pointer-events-none after:absolute after:inset-y-0 after:right-0 after:z-10 after:w-10 after:bg-gradient-to-l after:from-[var(--color-canvas)] after:to-transparent after:content-[""] sm:after:w-14',
        )}
      >
        <ul
          ref={scrollerRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className={cn(
            'flex touch-pan-x gap-4 overflow-x-auto scroll-smooth pb-1 select-none',
            '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            'snap-x snap-mandatory',
            dragging ? 'cursor-grabbing' : 'cursor-grab',
          )}
        >
          {places.map((place) => (
            <li
              key={place.id}
              className={cn(
                'shrink-0 snap-start',
                // 1 / 2 / 3 visible — wider cards than the old 4-up grid.
                'w-[min(100%,18.5rem)] sm:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)]',
              )}
            >
              <PlaceCard variant="compact" place={place} />
            </li>
          ))}
        </ul>

        {places.length > 1 ? (
          <>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className={cn(
                'absolute top-1/2 left-0 z-20 h-12 w-12 -translate-x-1/3 -translate-y-1/2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/95 shadow-[var(--shadow-medium)] backdrop-blur-sm sm:h-14 sm:w-14 sm:-translate-x-1/2',
                !canPrev && 'pointer-events-none opacity-0',
              )}
              disabled={!canPrev}
              aria-label={t('previous')}
              onClick={() => scrollByPage(-1)}
            >
              <ChevronLeft className="h-6 w-6 sm:h-7 sm:w-7" />
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="icon"
              className={cn(
                'absolute top-1/2 right-0 z-20 h-12 w-12 translate-x-1/3 -translate-y-1/2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/95 shadow-[var(--shadow-medium)] backdrop-blur-sm sm:h-14 sm:w-14 sm:translate-x-1/2',
                !canNext && 'pointer-events-none opacity-0',
              )}
              disabled={!canNext}
              aria-label={t('next')}
              onClick={() => scrollByPage(1)}
            >
              <ChevronRight className="h-6 w-6 sm:h-7 sm:w-7" />
            </Button>
          </>
        ) : null}
      </div>
    </div>
  );
}
