/**
 * URL helpers for Place Details → main map deep-links.
 * Prefer a stable place ID; coordinates are loaded from the place record.
 */

import type { PlaceSummary } from '@hiddengems/types';

export const MAP_FOCUS_PARAM = 'focusPlace';

/** Build a map marker summary from Place Details (for prefetch / focus cache). */
export function placeDetailToMapSummary(input: {
  id: string;
  slug: string;
  name: string;
  coordinates: PlaceSummary['coordinates'] | null;
  locality: string | null;
  region: string | null;
  countryCode: string | null;
  status: string;
  primaryCategorySlug: string | null;
  coverMediaUrl?: string | null;
}): PlaceSummary | null {
  if (
    !input.coordinates ||
    !Number.isFinite(input.coordinates.latitude) ||
    !Number.isFinite(input.coordinates.longitude)
  ) {
    return null;
  }
  return {
    id: input.id,
    slug: input.slug,
    name: input.name,
    coordinates: input.coordinates,
    locality: input.locality,
    region: input.region,
    countryCode: input.countryCode,
    status: input.status as PlaceSummary['status'],
    primaryCategorySlug: input.primaryCategorySlug,
    coverMediaUrl: input.coverMediaUrl ?? null,
  };
}

export function buildMapFocusHref(placeId: string): string {
  const id = placeId.trim();
  if (!id) return '/';
  return `/?${MAP_FOCUS_PARAM}=${encodeURIComponent(id)}`;
}

/** Absolute URL for sharing a map focus deep-link (client-only). */
export function buildAbsoluteMapFocusShareUrl(placeId: string): string {
  if (typeof window === 'undefined') {
    return buildMapFocusHref(placeId);
  }
  return `${window.location.origin}${buildMapFocusHref(placeId)}`;
}

export function readMapFocusPlaceId(searchParams: URLSearchParams): string | null {
  const focused = searchParams.get(MAP_FOCUS_PARAM)?.trim();
  if (focused) return focused;
  // Legacy deep-link from earlier View on map implementation.
  const legacy = searchParams.get('place')?.trim();
  return legacy || null;
}

export function stripMapFocusParams(searchParams: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(searchParams.toString());
  next.delete(MAP_FOCUS_PARAM);
  next.delete('place');
  next.delete('lat');
  next.delete('lng');
  return next;
}

type CameraPadding = {
  top: number;
  bottom: number;
  left: number;
  right: number;
};

/** First fly: keep the pin centered / clearly in frame (preview still closed). */
export function mapFocusFlyPadding(viewportWidth: number): CameraPadding {
  const narrow = viewportWidth < 768;
  return {
    top: narrow ? 80 : 88,
    bottom: narrow ? 64 : 72,
    left: narrow ? 24 : 48,
    right: narrow ? 24 : 48,
  };
}

/** After preview opens: offset so the pin isn’t covered by the (centered) card. */
export function mapFocusPreviewPadding(viewportWidth: number): CameraPadding {
  const narrow = viewportWidth < 768;
  return {
    top: narrow ? 72 : 96,
    bottom: narrow ? 340 : 56,
    left: narrow ? 24 : 48,
    right: narrow ? 24 : 380,
  };
}

/**
 * Spot / POI inspect — on mobile the card is centered, so bias the camera
 * upward so the pin sits in the free map band above the modal.
 */
export function mapInspectSpotPadding(viewportWidth: number): CameraPadding {
  const narrow = viewportWidth < 768;
  return {
    top: narrow ? 72 : 88,
    bottom: narrow ? 340 : 80,
    left: narrow ? 20 : 48,
    right: narrow ? 56 : 72,
  };
}

/** @deprecated Prefer mapFocusFlyPadding / mapFocusPreviewPadding */
export function mapFocusCameraPadding(viewportWidth: number): CameraPadding {
  return mapFocusPreviewPadding(viewportWidth);
}
