'use client';

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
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

type Side = 'left' | 'right' | 'top' | 'bottom';

type Placement = {
  left: number;
  top: number;
  side: Side;
  /** Caret position along the attached edge, relative to the card. */
  caretAlong: number;
};

const EDGE_PAD = 12;
/** Keep clear of the floating map control column on the right. */
const CONTROLS_GUTTER = 56;
const CARET_INSET = 18;

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(min, value), Math.max(min, max));
}

function fits(available: number, need: number) {
  return available >= need;
}

/**
 * Floating card anchored to a map screen point.
 * Chooses the best of four sides (right → left → bottom → top) by free space,
 * and slides the caret along the attached edge so it stays aimed at the marker.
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
    const rightPad = Math.max(EDGE_PAD, CONTROLS_GUTTER);

    const spaceRight = parentWidth - rightPad - (anchor.x + offset);
    const spaceLeft = anchor.x - offset - EDGE_PAD;
    const spaceBelow = parentHeight - EDGE_PAD - (anchor.y + offset);
    const spaceAbove = anchor.y - offset - EDGE_PAD;

    const needW = cardWidth;
    const needH = cardHeight;

    const candidates: { side: Side; score: number; ok: boolean }[] = [
      { side: 'right', score: spaceRight, ok: fits(spaceRight, needW) },
      { side: 'left', score: spaceLeft, ok: fits(spaceLeft, needW) },
      { side: 'bottom', score: spaceBelow, ok: fits(spaceBelow, needH) },
      { side: 'top', score: spaceAbove, ok: fits(spaceAbove, needH) },
    ];

    const fitting = candidates.filter((c) => c.ok);
    const pool = fitting.length > 0 ? fitting : candidates;
    pool.sort((a, b) => b.score - a.score);
    const side = pool[0]!.side;

    let left: number;
    let top: number;

    if (side === 'right' || side === 'left') {
      left = side === 'right' ? anchor.x + offset : anchor.x - offset - cardWidth;
      left = clamp(left, EDGE_PAD, parentWidth - cardWidth - rightPad);
      top = clamp(anchor.y - cardHeight / 2, EDGE_PAD, parentHeight - cardHeight - EDGE_PAD);
    } else {
      left = clamp(anchor.x - cardWidth / 2, EDGE_PAD, parentWidth - cardWidth - rightPad);
      top =
        side === 'bottom'
          ? anchor.y + offset
          : anchor.y - offset - cardHeight;
      top = clamp(top, EDGE_PAD, parentHeight - cardHeight - EDGE_PAD);
    }

    const caretAlong =
      side === 'top' || side === 'bottom'
        ? clamp(anchor.x - left, CARET_INSET, cardWidth - CARET_INSET)
        : clamp(anchor.y - top, CARET_INSET, cardHeight - CARET_INSET);

    setPlacement({ left, top, side, caretAlong });
  }, [anchor, offset, children]);

  if (!anchor) return null;

  const caretStyle: CSSProperties | undefined = placement
    ? placement.side === 'top' || placement.side === 'bottom'
      ? { left: placement.caretAlong }
      : { top: placement.caretAlong }
    : undefined;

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
          style={caretStyle}
          className={cn(
            'pointer-events-none absolute h-3 w-3 rotate-45 border border-[var(--color-border)] bg-[var(--color-surface)]',
            placement.side === 'right' &&
              'left-0 -translate-x-1/2 -translate-y-1/2 border-t-0 border-r-0',
            placement.side === 'left' &&
              'right-0 translate-x-1/2 -translate-y-1/2 border-b-0 border-l-0',
            placement.side === 'bottom' &&
              'top-0 -translate-x-1/2 -translate-y-1/2 border-b-0 border-r-0',
            placement.side === 'top' &&
              'bottom-0 -translate-x-1/2 translate-y-1/2 border-t-0 border-l-0',
          )}
        />
      ) : null}
      {children}
    </aside>
  );
}
