'use client';

import { useMemo } from 'react';
import { getCategoryBySlug, DEFAULT_CATEGORY_COLOR } from '@hiddengems/categories';
import { buildMarkerSvg } from '@/lib/map-category-markers';
import { cn } from '@/lib/utils';

type CategoryMarkerIconProps = {
  /** Category slug — resolves color + Lucide icon path used on the map. */
  slug?: string | null;
  /** Or pass icon/color directly when slug is unavailable. */
  iconName?: string;
  color?: string;
  selected?: boolean;
  size?: number;
  className?: string;
  alt?: string;
};

/**
 * Same circular brand-framed marker artwork as community pins on the map.
 * Use in toolbars / sheets so category UI matches map markers exactly.
 */
export function CategoryMarkerIcon({
  slug,
  iconName,
  color,
  selected = false,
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
        buildMarkerSvg(resolvedColor, resolvedIcon, selected),
      )}`,
    [resolvedColor, resolvedIcon, selected],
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
