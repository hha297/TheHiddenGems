'use client';

import { useMemo } from 'react';
import makiData from '@/lib/vendor/maki-icons.json';
import { cn } from '@/lib/utils';

const KNOWN_SLUGS = new Set(makiData.layouts as string[]);
const ICONS = makiData.icons as Record<string, string>;

/** Streets / Standard class names that aren't exact Maki filenames. */
const MAKI_ALIASES: Record<string, string> = {
  clinic: 'hospital',
  medical: 'hospital',
  'medical-facility': 'hospital',
  healthcare: 'hospital',
  chemist: 'pharmacy',
  drugstore: 'pharmacy',
  // streets-v8 transit `mode` → Maki glyph
  tram: 'rail-light',
  'light-rail': 'rail-light',
  'light_rail': 'rail-light',
  train: 'rail',
  'metro-rail': 'rail-metro',
  'metro_rail': 'rail-metro',
  metro: 'rail-metro',
  subway: 'rail-metro',
  'bicycle-share': 'bicycle-share',
  'bicycle_share': 'bicycle-share',
  'bike-share': 'bicycle-share',
  bike_share: 'bicycle-share',
  gondola: 'aerialway',
  funicular: 'aerialway',
  'cable-car': 'aerialway',
};

/** Normalize Mapbox `maki` / class strings to Maki slug (`shop`, `grocery`, …). */
export function resolveMakiSlug(
  ...candidates: Array<string | null | undefined>
): string | null {
  for (const raw of candidates) {
    if (!raw?.trim()) continue;
    const slug = raw.trim().toLowerCase().replace(/_/g, '-');
    const aliased = MAKI_ALIASES[slug] ?? slug;
    if (KNOWN_SLUGS.has(aliased)) return aliased;
    if (KNOWN_SLUGS.has(slug)) return slug;
    const base = slug.split('-')[0];
    if (base && KNOWN_SLUGS.has(base)) return base;
  }
  return null;
}

/**
 * Decode XML entities — older Maki SVGs (pharmacy/hospital) use `&#xA;` etc.
 */
function sanitizeMakiSvg(xml: string, color: string, size: number): string {
  return xml
    .replace(/<\?xml[^?]*\?>/gi, '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    )
    .replace(/&#([0-9]+);/g, (_, dec: string) =>
      String.fromCharCode(Number.parseInt(dec, 10)),
    )
    .replace(/\sfill="[^"]*"/gi, '')
    .replace(/<path\b/gi, `<path fill="${color}"`)
    .replace(/\swidth="15"/i, ` width="${size}"`)
    .replace(/\sheight="15"/i, ` height="${size}"`);
}

export function getMakiSvgXml(slug: string, color: string, size = 20): string | null {
  const raw = ICONS[slug];
  if (!raw) return null;
  return sanitizeMakiSvg(raw, color, size);
}

/** Official Mapbox Maki glyph — same icon set used on Mapbox basemap POIs. */
export function MapboxMakiIcon({
  name,
  color,
  size = 20,
  className,
}: {
  name: string;
  color: string;
  size?: number;
  className?: string;
}) {
  const xml = useMemo(() => getMakiSvgXml(name, color, size), [name, color, size]);
  if (!xml) return null;
  return (
    <span
      className={cn('inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
      aria-hidden
      dangerouslySetInnerHTML={{ __html: xml }}
    />
  );
}
