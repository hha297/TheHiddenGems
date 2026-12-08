'use client';

import { useMemo } from 'react';
import { getCategoryBySlug, DEFAULT_CATEGORY_COLOR } from '@hiddengems/categories';
import { buildCategoryDiscSvg, buildMarkerSvg } from '@/lib/map-category-markers';
import { cn } from '@/lib/utils';

type CategoryMarkerIconProps = {
  /** Category slug — resolves color + Lucide icon path used on the map. */
  slug?: string | null;
  /** Or pass icon/color directly when slug is unavailable. */
  iconName?: string;
  color?: string;
  selected?: boolean;
  /**
   * `marker` — map pin artwork (white ring + forest frame).
   * `disc` — plain category fill for toolbar / filters (no white border).
   */
  variant?: 'marker' | 'disc';
  size?: number;
  className?: string;
  alt?: string;
};

/**
 * Category color disc. Use `variant="disc"` in toolbars; `marker` matches map pins.
 */
export function CategoryMarkerIcon({
  slug,
  iconName,
  color,
  selected = false,
  variant = 'marker',
  size = 22,
  className,
  alt = '',
}: CategoryMarkerIconProps) {
  const category = slug ? getCategoryBySlug(slug) : undefined;
  const resolvedColor = color ?? category?.color ?? DEFAULT_CATEGORY_COLOR;
  const resolvedIcon = iconName ?? category?.icon ?? 'Trees';

  const src = useMemo(
    () =>
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
        variant === 'disc'
          ? buildCategoryDiscSvg(resolvedColor, resolvedIcon)
          : buildMarkerSvg(resolvedColor, resolvedIcon, selected),
      )}`,
    [resolvedColor, resolvedIcon, selected, variant],
  );

  return (
    // eslint-disable-next-line @next/next/no-img-element -- inline SVG data URI, not remote media
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      className={cn('shrink-0 object-contain', className)}
      aria-hidden={alt ? undefined : true}
    />
  );
}
