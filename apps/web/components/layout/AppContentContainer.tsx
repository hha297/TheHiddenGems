import type { ElementType, ReactNode } from 'react';
import { cn } from '@/lib/utils';

type AppContentContainerProps = {
  children: ReactNode;
  className?: string;
  /** Extra classes for horizontal padding when defaults are not enough. */
  as?: ElementType;
};

/**
 * Shared chrome width — matches AppNavbar (`max-w-[1600px]` / `--max-width-content`).
 * Use for navbars, footers, and page shells so gutters align.
 */
export function AppContentContainer({
  children,
  className,
  as: Comp = 'div',
}: AppContentContainerProps) {
  return (
    <Comp
      className={cn(
        'mx-auto w-full max-w-[var(--max-width-content,1600px)]',
        className,
      )}
    >
      {children}
    </Comp>
  );
}
