import type { CSSProperties, HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type SkeletonProps = HTMLAttributes<HTMLDivElement> & {
  /** Stagger index for wave animation (0-based). */
  waveIndex?: number;
  /** Disable wave motion (still shows pulse fill). */
  static?: boolean;
};

/**
 * Layout-matching loading placeholder with optional staggered wave motion.
 * Honors `prefers-reduced-motion`.
 */
export function Skeleton({
  className,
  waveIndex = 0,
  static: isStatic = false,
  style,
  ...rest
}: SkeletonProps) {
  const waveStyle: CSSProperties | undefined = isStatic
    ? style
    : {
        ...style,
        ['--skeleton-wave-delay' as string]: `${Math.min(waveIndex, 12) * 70}ms`,
      };

  return (
    <div
      aria-hidden
      className={cn(
        'rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)]',
        !isStatic && 'hg-skeleton-wave',
        isStatic && 'animate-pulse',
        className,
      )}
      style={waveStyle}
      {...rest}
    />
  );
}

type SkeletonTextProps = {
  lines?: number;
  className?: string;
};

export function SkeletonText({ lines = 3, className }: SkeletonTextProps) {
  return (
    <div className={cn('space-y-2', className)}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton
          key={i}
          waveIndex={i}
          className={cn('h-3.5', i === lines - 1 ? 'w-2/3' : 'w-full')}
        />
      ))}
    </div>
  );
}
