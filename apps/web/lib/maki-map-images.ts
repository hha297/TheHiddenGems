import type { Map as MapboxMap } from 'mapbox-gl';
import makiData from '@/lib/vendor/maki-icons.json';

const ICONS = makiData.icons as Record<string, string>;
const KNOWN = new Set(makiData.layouts as string[]);

const MAKI_ALIASES: Record<string, string> = {
  clinic: 'hospital',
  medical: 'hospital',
  'medical-facility': 'hospital',
  healthcare: 'hospital',
  chemist: 'pharmacy',
  drugstore: 'pharmacy',
  marker: 'circle',
};

export function normalizeMakiSlug(raw: string | null | undefined): string | null {
  if (!raw?.trim()) return null;
  const slug = raw.trim().toLowerCase().replace(/_/g, '-');
  const aliased = MAKI_ALIASES[slug] ?? slug;
  if (KNOWN.has(aliased)) return aliased;
  if (KNOWN.has(slug)) return slug;
  const base = slug.split('-')[0];
  if (base && KNOWN.has(base)) return base;
  return null;
}

function sanitizeSvg(xml: string, fill: string): string {
  return xml
    .replace(/<\?xml[^?]*\?>/gi, '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    )
    .replace(/&#([0-9]+);/g, (_, dec: string) =>
      String.fromCharCode(Number.parseInt(dec, 10)),
    )
    .replace(/\sfill="[^"]*"/gi, '')
    .replace(/<path\b/gi, `<path fill="${fill}"`);
}

export function makiImageId(slug: string): string {
  return `hg-maki-${slug}`;
}

/**
 * Rasterize a Maki SVG into the map style so symbol layers can use `icon-image`.
 */
export async function ensureMakiMapImage(
  map: MapboxMap,
  rawMaki: string,
  fill = '#1f2933',
): Promise<string | null> {
  const slug = normalizeMakiSlug(rawMaki);
  if (!slug) return null;
  const id = makiImageId(slug);
  if (map.hasImage(id)) return id;

  const raw = ICONS[slug];
  if (!raw) return null;

  const svg = sanitizeSvg(raw, fill);
  // 2× raster for crisp retina pins (Maki viewBox is 15×15).
  const size = 30;
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image(size, size);
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`maki load failed: ${slug}`));
      img.src = url;
    });
    if (!map.hasImage(id)) {
      map.addImage(id, image, { pixelRatio: 2 });
    }
    return id;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function ensureMakiMapImages(
  map: MapboxMap,
  makis: Iterable<string>,
): Promise<void> {
  const unique = [...new Set([...makis].map((m) => normalizeMakiSlug(m)).filter(Boolean))] as string[];
  await Promise.all(unique.map((slug) => ensureMakiMapImage(map, slug)));
}
