'use client';

import {
  useCallback,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type BottomSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  /** Accessible label for the close control */
  closeLabel: string;
  className?: string;
  /**
   * Desktop: constrain width and center the sheet (still slides from bottom).
   * Mobile always uses full width.
   */
  desktopMaxWidthClassName?: string;
};

const DISMISS_DRAG_PX = 88;

/**
 * Mobile-first bottom sheet built on Radix Dialog.
 * Supports overlay dismiss, close button, Escape, and drag-down on the handle.
 * On md+ screens the panel is centered with a sensible max width.
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  closeLabel,
  className,
  desktopMaxWidthClassName = 'md:mx-auto md:max-w-lg md:rounded-t-[var(--radius-xl)]',
}: BottomSheetProps) {
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startYRef = useRef(0);

  const resetDrag = useCallback(() => {
    setDragY(0);
    setDragging(false);
  }, []);

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next) resetDrag();
      onOpenChange(next);
    },
    [onOpenChange, resetDrag],
  );

  function onHandlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    startYRef.current = event.clientY;
    setDragging(true);
  }

  function onHandlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    const delta = Math.max(0, event.clientY - startYRef.current);
    setDragY(delta);
  }

  function onHandlePointerUp() {
    if (!dragging) return;
    if (dragY >= DISMISS_DRAG_PX) {
      handleOpenChange(false);
      return;
    }
    resetDrag();
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          className={cn(
            'fixed inset-0 z-[80] bg-[var(--color-overlay)]',
            'data-[state=open]:animate-[sheet-fade-in_180ms_ease-out]',
            'data-[state=closed]:animate-[sheet-fade-out_140ms_ease-in]',
          )}
        />
        <Dialog.Content
          className={cn(
            'fixed inset-x-0 bottom-0 z-[81] flex w-full max-h-[min(88dvh,40rem)] flex-col',
            'rounded-t-[var(--radius-xl)] border border-[var(--color-border)] border-b-0',
            'bg-[var(--color-surface)] shadow-[var(--shadow-high)]',
            'pb-[max(0.75rem,env(safe-area-inset-bottom))] outline-none',
            'data-[state=open]:animate-[sheet-slide-in_220ms_cubic-bezier(0.22,1,0.36,1)]',
            'data-[state=closed]:animate-[sheet-slide-out_160ms_ease-in]',
            'md:max-h-[min(72dvh,36rem)]',
            desktopMaxWidthClassName,
            className,
          )}
          style={dragY ? { transform: `translateY(${dragY}px)` } : undefined}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            // Allow dismiss; map under overlay should not receive clicks while open.
            void event;
          }}
        >
          <div
            className="flex cursor-grab touch-none flex-col items-center pt-2.5 pb-1 active:cursor-grabbing"
            onPointerDown={onHandlePointerDown}
            onPointerMove={onHandlePointerMove}
            onPointerUp={onHandlePointerUp}
            onPointerCancel={resetDrag}
          >
            <div
              className="h-1 w-10 rounded-full bg-[var(--color-border-strong)]"
              aria-hidden
            />
          </div>

          <div className="flex items-start justify-between gap-3 px-4 pt-1 pb-3">
            <div className="min-w-0 pt-0.5">
              <Dialog.Title className="text-base font-semibold text-[var(--color-ink)]">
                {title}
              </Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-1 text-sm leading-relaxed text-[var(--color-muted)]">
                  {description}
                </Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={closeLabel}
                className="h-10 w-10 min-h-10 shrink-0"
              >
                <X className="h-4 w-4" />
              </Button>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-2">
            {children}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
