'use client';

import { useTranslation } from 'react-i18next';
import { getCategoryBySlug, getCategoryColor } from '@hiddengems/categories';
import { getCategoryIcon } from '@/lib/category-icons';
import { cn } from '@/lib/utils';

type CategoryVisualProps = {
  categorySlug: string | null;
  className?: string;
  /** denser composition for compact cards */
  size?: 'sm' | 'md' | 'lg' | 'hero';
  showLabel?: boolean;
};

/**
 * Intentional category cover — geometric texture + icon, never a fake photo.
 */
export function CategoryVisual({
  categorySlug,
  className,
  size = 'md',
  showLabel = true,
}: CategoryVisualProps) {
  const { t } = useTranslation(['categories', 'places']);
  const category = categorySlug ? getCategoryBySlug(categorySlug) : undefined;
  const color = getCategoryColor(categorySlug);
  const Icon = category ? getCategoryIcon(category.icon) : null;
  const label = category ? t(`categories:${category.labelKey}`) : t('places:preview');

  const iconBox =
    size === 'hero'
      ? 'h-16 w-16 sm:h-20 sm:w-20'
      : size === 'lg'
        ? 'h-14 w-14'
        : size === 'sm'
          ? 'h-10 w-10'
          : 'h-12 w-12';
  const iconSize =
    size === 'hero' ? 'h-8 w-8 sm:h-9 sm:w-9' : size === 'lg' ? 'h-7 w-7' : size === 'sm' ? 'h-5 w-5' : 'h-6 w-6';
  const labelClass =
    size === 'hero'
      ? 'mt-4 text-base font-semibold tracking-wide sm:text-lg'
      : size === 'sm'
        ? 'mt-1.5 text-xs font-semibold'
        : 'mt-2 text-sm font-semibold';

  return (
    <div
      className={cn(
        'relative flex w-full flex-col items-center justify-center overflow-hidden',
        className,
      )}
      style={{
        backgroundColor: `${color}12`,
        backgroundImage: [
          `linear-gradient(145deg, ${color}22 0%, transparent 55%)`,
          `linear-gradient(325deg, ${color}18 0%, transparent 58%)`,
          `repeating-linear-gradient(90deg, transparent, transparent 11px, ${color}0a 11px, ${color}0a 12px)`,
          `repeating-linear-gradient(0deg, transparent, transparent 11px, ${color}08 11px, ${color}08 12px)`,
        ].join(', '),
      }}
      aria-hidden
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage: `radial-gradient(ellipse at 70% 18%, ${color}28, transparent 60%)`,
        }}
      />
      <div
        className={cn(
          'relative z-[1] flex items-center justify-center rounded-full text-white shadow-[var(--shadow-medium)] ring-1 ring-white/25',
          iconBox,
        )}
        style={{ backgroundColor: color }}
      >
        {Icon ? <Icon className={iconSize} strokeWidth={1.85} /> : null}
      </div>
      {showLabel ? (
        <p className={cn('relative z-[1] text-[var(--color-ink)]', labelClass)}>{label}</p>
      ) : null}
    </div>
  );
}
