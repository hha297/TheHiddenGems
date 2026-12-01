'use client';

import { CategoryVisual } from '@/components/place/CategoryVisual';
import { cn } from '@/lib/utils';

type CategoryEmptyCoverProps = {
  categorySlug: string | null;
  className?: string;
};

/** @deprecated Prefer CategoryVisual — kept for map preview compatibility. */
export function CategoryEmptyCover({ categorySlug, className }: CategoryEmptyCoverProps) {
  return (
    <CategoryVisual
      categorySlug={categorySlug}
      size="md"
      className={cn('h-36 rounded-[var(--radius-md)] border border-[var(--color-border)]', className)}
    />
  );
}
