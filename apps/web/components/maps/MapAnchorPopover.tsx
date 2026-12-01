'use client';

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type ScreenPoint = { x: number; y: number };

type MapAnchorPopoverProps = {
  anchor: ScreenPoint | null;
  children: ReactNode;
  className?: string;
  offset?: number;
  showCaret?: boolean;
  'aria-label'?: string;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
};

type Placement = {
  left: number;
  top: number;
  side: 'left' | 'right';
};

/**
 * Floating card anchored next to a map screen point (clamped inside the parent).
 */
export function MapAnchorPopover({
  anchor,
  children,
  className,
  offset = 18,
  showCaret = true,
  'aria-label': ariaLabel,
  onPointerEnter,
  onPointerLeave,
}: MapAnchorPopoverProps) {
  const ref = useRef<HTMLElement>(null);
  const [placement, setPlacement] = useState<Placement | null>(null);

  useLayoutEffect(() => {
    if (!anchor) {
      setPlacement(null);
      return;
    }

    const node = ref.current;
    const parent = node?.offsetParent as HTMLElement | null;
    const cardWidth = node?.offsetWidth || 340;
    const cardHeight = node?.offsetHeight || 280;
    const parentWidth = parent?.clientWidth ?? window.innerWidth;
    const parentHeight = parent?.clientHeight ?? window.innerHeight;
    const pad = 12;

    const side: 'left' | 'right' =
      anchor.x + offset + cardWidth + pad <= parentWidth ? 'right' : 'left';

    let left = side === 'right' ? anchor.x + offset : anchor.x - offset - cardWidth;
    left = Math.min(Math.max(pad, left), Math.max(pad, parentWidth - cardWidth - pad));

    let top = anchor.y - cardHeight / 2;
    top = Math.min(Math.max(pad, top), Math.max(pad, parentHeight - cardHeight - pad));

    setPlacement({ left, top, side });
  }, [anchor, offset, children]);

  if (!anchor) return null;

  return (
    <aside
      ref={ref}
      aria-label={ariaLabel}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      className={cn(
        'pointer-events-auto absolute z-[45] w-[min(calc(100%-1.5rem),360px)]',
        'rounded-[var(--radius-xl)] border border-[var(--color-border)]/80 bg-[var(--color-surface)] p-0 shadow-[var(--shadow-high)]',
        !placement && 'invisible',
        className,
      )}
      style={
        placement
          ? { left: placement.left, top: placement.top }
          : { left: anchor.x + offset, top: anchor.y }
      }
    >
      {placement && showCaret ? (
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute top-1/2 h-3 w-3 -translate-y-1/2 rotate-45',
            'border border-[var(--color-border)] bg-[var(--color-surface)]',
            placement.side === 'right'
              ? 'left-0 -translate-x-1/2 border-t-0 border-r-0'
              : 'right-0 translate-x-1/2 border-b-0 border-l-0',
          )}
        />
      ) : null}
      {children}
    </aside>
  );
}
