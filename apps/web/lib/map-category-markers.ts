import {
  DEFAULT_CATEGORY_COLOR,
  PLACE_CATEGORIES,
  getCategoryBySlug,
} from '@hiddengems/categories';
import type { Map as MapboxMap } from 'mapbox-gl';

/** Lucide 24×24 path data used to stamp white icons onto colored marker discs. */
const ICON_PATHS: Record<string, string[]> = {
  Trees: [
    'M10 10v.2A3 3 0 0 1 7.9 16H5a3 3 0 0 1-1-5.8V10a3 3 0 0 1 6 0Z',
    'M7 16v6',
    'M13 19v3',
    'M12 19h8.3a1 1 0 0 0 .7-1.7L18 14h.3a1 1 0 0 0 .7-1.7L16 9h.2a1 1 0 0 0 .8-1.7L13 3l-1.4 1.5',
  ],
  Landmark: [
    'M10 18v-7',
    'M11.12 2.198a2 2 0 0 1 1.76.006l7.866 3.847a1 1 0 0 1-.5 1.9H3.75a1 1 0 0 1-.5-1.9z',
    'M14 18v-7',
    'M18 18v-7',
    'M3 22h18',
    'M6 18v-7',
  ],
  Coffee: [
    'M10 2v2',
    'M14 2v2',
    'M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1',
    'M6 2v2',
  ],
  BedDouble: [
    'M2 20v-8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8',
    'M4 10V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4',
    'M12 4v6',
    'M2 18h20',
  ],
  Palette: [
    'M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0 0 3.5H14',
    'M13.5 6.5h.01',
    'M17.5 10.5h.01',
    'M8.5 7.5h.01',
    'M6.5 12h.01',
  ],
  HeartPulse: [
    'M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z',
    'M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27',
  ],
  MoonStar: [
    'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9',
    'M20 3v4',
    'M22 5h-4',
  ],
  ShoppingBag: [
    'M16 10a4 4 0 0 1-8 0',
    'M3.103 6.034h17.794',
    'M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z',
  ],
  Wrench: [
    'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
  ],
  Briefcase: [
    'M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16',
    'M20 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2',
  ],
  Home: [
    'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8',
    'M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  ],
};

/** Bump when SVG artwork changes so Mapbox/cache cannot keep stale bitmaps. */
export const MARKER_IMAGE_VERSION = 'v4';

export const DEFAULT_MARKER_IMAGE_ID = `hg-cat-${MARKER_IMAGE_VERSION}-default`;

/** @deprecated Badge is baked into marker SVGs; kept for cleanup of old layers. */
export const VERIFIED_MARKER_BADGE_IMAGE_ID = `hg-verified-badge-${MARKER_IMAGE_VERSION}`;

/** Messenger-style verified disc stamped on the bottom-right of the pin. */
function verifiedBadgeMarkup(): string {
  // Badge center near the white ring / category fill edge.
  return `<g>
  <circle cx="48" cy="48" r="11.5" fill="#FFFFFF"/>
  <circle cx="48" cy="48" r="8.75" fill="#A8D96C"/>
  <path d="M43.2 48.1l2.7 2.7 6.1-6.2" fill="none" stroke="#174C3C" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
</g>`;
}

/** Screen-pixel radius for community marker hit testing (matches ~1.2× icon size). */
export const COMMUNITY_MARKER_HIT_RADIUS_PX = 30;

export function categoryMarkerImageId(slug: string | null | undefined): string {
  if (!slug || !getCategoryBySlug(slug)) return DEFAULT_MARKER_IMAGE_ID;
  return `hg-cat-${MARKER_IMAGE_VERSION}-${slug}`;
}

export function isCommunityMarkerImageId(id: string): boolean {
  return id.startsWith(`hg-cat-${MARKER_IMAGE_VERSION}-`);
}

function loadSvgImage(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('marker_svg_load_failed'));
    };
    image.src = url;
  });
}

/**
 * Toolbar / filter chip disc — category color + white glyph only.
 * No white ring, halo, or forest outline (those are for map pins only).
 */
export function buildCategoryDiscSvg(color: string, iconName: string): string {
  const paths = ICON_PATHS[iconName] ?? [];
  const pathMarkup = paths.map((d) => `<path d="${d}" />`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <circle cx="32" cy="32" r="28" fill="${color}" />
  <g transform="translate(20 20)" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
    ${pathMarkup}
  </g>
</svg>`;
}

/**
 * Community marker disc — brand-framed so it reads as Hidden Gems content,
 * not a Mapbox basemap POI. Soft forest halo + thick white separation ring +
 * forest outline + category fill (+ lime ring when selected).
 * Verified pins get a Messenger-style check stamped on the bottom-right rim.
 */
export function buildMarkerSvg(
  color: string,
  iconName: string,
  selected = false,
  verified = false,
): string {
  const paths = ICON_PATHS[iconName] ?? [];
  const pathMarkup = paths.map((d) => `<path d="${d}" />`).join('');
  const selectedRing = selected
    ? `<circle cx="32" cy="32" r="30" fill="none" stroke="#A8D96C" stroke-width="4" />`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <circle cx="32" cy="32" r="31.5" fill="#174C3C" opacity="0.28" />
  <circle cx="32" cy="32" r="28.5" fill="#FFFFFF" stroke="#174C3C" stroke-width="2.75" />
  <circle cx="32" cy="32" r="22" fill="${color}" />
  ${selectedRing}
  <g transform="translate(20 20)" fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
    ${pathMarkup}
  </g>
  ${verified ? verifiedBadgeMarkup() : ''}
</svg>`;
}

function markerImageSuffix(selected: boolean, verified: boolean): string {
  if (selected && verified) return '-selected-verified';
  if (verified) return '-verified';
  if (selected) return '-selected';
  return '';
}

/** Decoded marker bitmaps — warmed from Place Details before the map mounts. */
const markerImageCache = new Map<string, Promise<HTMLImageElement>>();

function cachedMarkerImage(
  id: string,
  color: string,
  iconName: string,
  selected = false,
  verified = false,
): Promise<HTMLImageElement> {
  const existing = markerImageCache.get(id);
  if (existing) return existing;
  const job = loadSvgImage(buildMarkerSvg(color, iconName, selected, verified));
  markerImageCache.set(id, job);
  return job;
}

/**
 * Warm category marker bitmaps in the browser (no Mapbox instance required).
 * Call from Place Details so "View on map" can paint the pin immediately.
 */
export function prefetchCategoryMarkerImages(categorySlug?: string | null): void {
  if (typeof window === 'undefined') return;

  for (const selected of [false, true]) {
    for (const verified of [false, true]) {
      const suffix = markerImageSuffix(selected, verified);
      void cachedMarkerImage(
        `${DEFAULT_MARKER_IMAGE_ID}${suffix}`,
        DEFAULT_CATEGORY_COLOR,
        'Home',
        selected,
        verified,
      );
    }
  }

  const category = categorySlug ? getCategoryBySlug(categorySlug) : null;
  const targets = category ? [category] : PLACE_CATEGORIES;
  for (const item of targets) {
    for (const selected of [false, true]) {
      for (const verified of [false, true]) {
        const suffix = markerImageSuffix(selected, verified);
        void cachedMarkerImage(
          `${categoryMarkerImageId(item.slug)}${suffix}`,
          item.color,
          item.icon,
          selected,
          verified,
        );
      }
    }
  }
}

/**
 * Registers category marker images on the Mapbox map (safe to call after style reload).
 */
async function registerMarkerImage(
  map: MapboxMap,
  id: string,
  color: string,
  iconName: string,
  selected = false,
  verified = false,
): Promise<void> {
  if (map.hasImage(id)) return;
  const image = await cachedMarkerImage(id, color, iconName, selected, verified);
  if (!map.hasImage(id)) {
    map.addImage(id, image, { pixelRatio: 2 });
  }
}

/** Resolve artwork for a community marker image id (incl. selected/verified). */
export function resolveCommunityMarkerArtwork(imageId: string): {
  color: string;
  iconName: string;
  selected: boolean;
  verified: boolean;
} | null {
  if (!isCommunityMarkerImageId(imageId)) return null;

  let rest = imageId;
  let selected = false;
  let verified = false;
  if (rest.endsWith('-selected-verified')) {
    selected = true;
    verified = true;
    rest = rest.slice(0, -'-selected-verified'.length);
  } else if (rest.endsWith('-verified')) {
    verified = true;
    rest = rest.slice(0, -'-verified'.length);
  } else if (rest.endsWith('-selected')) {
    selected = true;
    rest = rest.slice(0, -'-selected'.length);
  }

  if (rest === DEFAULT_MARKER_IMAGE_ID) {
    return { color: DEFAULT_CATEGORY_COLOR, iconName: 'Home', selected, verified };
  }
  const prefix = `hg-cat-${MARKER_IMAGE_VERSION}-`;
  if (!rest.startsWith(prefix)) return null;
  const slug = rest.slice(prefix.length);
  const category = getCategoryBySlug(slug);
  if (!category) return { color: DEFAULT_CATEGORY_COLOR, iconName: 'Home', selected, verified };
  return { color: category.color, iconName: category.icon, selected, verified };
}

/**
 * Registers a single missing community marker image (for `styleimagemissing`).
 */
export async function ensureCommunityMarkerImage(
  map: MapboxMap,
  imageId: string,
): Promise<boolean> {
  const artwork = resolveCommunityMarkerArtwork(imageId);
  if (!artwork) return false;
  try {
    await registerMarkerImage(
      map,
      imageId,
      artwork.color,
      artwork.iconName,
      artwork.selected,
      artwork.verified,
    );
    return map.hasImage(imageId);
  } catch (error) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn('[map-category-markers] failed to register', imageId, error);
    }
    return false;
  }
}

export async function ensureCategoryMarkerImages(map: MapboxMap): Promise<void> {
  const jobs: Array<Promise<void>> = [];

  const add = (
    id: string,
    color: string,
    iconName: string,
    selected = false,
    verified = false,
  ) => {
    if (map.hasImage(id)) return;
    jobs.push(registerMarkerImage(map, id, color, iconName, selected, verified));
  };

  for (const selected of [false, true]) {
    for (const verified of [false, true]) {
      const suffix = markerImageSuffix(selected, verified);
      add(
        `${DEFAULT_MARKER_IMAGE_ID}${suffix}`,
        DEFAULT_CATEGORY_COLOR,
        'Home',
        selected,
        verified,
      );
    }
  }

  for (const category of PLACE_CATEGORIES) {
    for (const selected of [false, true]) {
      for (const verified of [false, true]) {
        const suffix = markerImageSuffix(selected, verified);
        add(
          `${categoryMarkerImageId(category.slug)}${suffix}`,
          category.color,
          category.icon,
          selected,
          verified,
        );
      }
    }
  }

  const results = await Promise.allSettled(jobs);
  if (process.env.NODE_ENV !== 'production') {
    const failed = results.filter((r) => r.status === 'rejected');
    if (failed.length > 0) {
      console.warn('[map-category-markers] some images failed to register', failed.length);
    }
  }
}

function categoryMatchExpression(suffix: string): unknown[] {
  const expr: unknown[] = ['match', ['get', 'categorySlug']];
  for (const category of PLACE_CATEGORIES) {
    expr.push(category.slug, `${categoryMarkerImageId(category.slug)}${suffix}`);
  }
  expr.push(`${DEFAULT_MARKER_IMAGE_ID}${suffix}`);
  return expr;
}

/**
 * Mapbox expression: categorySlug + verified → icon image id.
 * Verified badge is baked into the bitmap (Messenger-style corner check).
 */
export function categoryIconImageExpression(selected = false): unknown[] {
  const plain = categoryMatchExpression(markerImageSuffix(selected, false));
  const verified = categoryMatchExpression(markerImageSuffix(selected, true));
  return [
    'case',
    ['==', ['to-number', ['get', 'verified']], 1],
    verified,
    plain,
  ];
}
