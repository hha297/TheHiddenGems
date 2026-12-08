import type { GeoBounds, PlaceSummary } from '@hiddengems/types';

/** Bump when PlaceSummary shape used for markers changes. */
export const VIEWPORT_PLACES_CACHE_VERSION = 3;

const STORAGE_KEY = 'hiddengems.viewportPlaces.v1';
const STALE_MS = 45_000;
const MEMORY_GC_MS = 30 * 60_000;
const PERSIST_TTL_MS = 24 * 60 * 60_000;
const PERSIST_MAX_ENTRIES = 24;

export type ViewportCacheScope = 'anon' | `u:${string}`;

export type ViewportPlacesCacheEntry = {
  key: string;
  scope: ViewportCacheScope;
  bounds: GeoBounds;
  zoom: number | null;
  places: PlaceSummary[];
  fetchedAt: number;
};

type PersistedStore = {
  version: number;
  entries: ViewportPlacesCacheEntry[];
};

const memory = new Map<string, ViewportPlacesCacheEntry>();
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let hydratedFromDisk = false;

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** Coarser quantize at low zoom so pans share a key; finer near street level. */
export function quantizePrecision(zoom: number | null | undefined): number {
  if (zoom == null || !Number.isFinite(zoom)) return 2;
  if (zoom < 5) return 1;
  if (zoom < 10) return 2;
  if (zoom < 14) return 3;
  return 4;
}

function quantizeCoord(value: number, precision: number): number {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

export function quantizeBounds(bounds: GeoBounds, zoom?: number | null): GeoBounds {
  const precision = quantizePrecision(zoom);
  return {
    southWest: {
      latitude: quantizeCoord(bounds.southWest.latitude, precision),
      longitude: quantizeCoord(bounds.southWest.longitude, precision),
    },
    northEast: {
      latitude: quantizeCoord(bounds.northEast.latitude, precision),
      longitude: quantizeCoord(bounds.northEast.longitude, precision),
    },
  };
}

export function viewportPlacesCacheKey(
  bounds: GeoBounds,
  options?: { zoom?: number | null; scope?: ViewportCacheScope },
): string {
  const scope = options?.scope ?? 'anon';
  const zoom = options?.zoom;
  const q = quantizeBounds(bounds, zoom);
  const z = zoom == null || !Number.isFinite(zoom) ? 'na' : String(Math.round(zoom));
  return [
    VIEWPORT_PLACES_CACHE_VERSION,
    scope,
    z,
    q.southWest.latitude,
    q.southWest.longitude,
    q.northEast.latitude,
    q.northEast.longitude,
  ].join('|');
}

export function toViewportCacheScope(userId: string | null | undefined): ViewportCacheScope {
  const id = userId?.trim();
  return id ? `u:${id}` : 'anon';
}

export function isViewportCacheFresh(entry: ViewportPlacesCacheEntry, now = Date.now()): boolean {
  return now - entry.fetchedAt < STALE_MS;
}

export function isViewportCacheExpired(entry: ViewportPlacesCacheEntry, now = Date.now()): boolean {
  return now - entry.fetchedAt > MEMORY_GC_MS;
}

function boundsOverlap(a: GeoBounds, b: GeoBounds): boolean {
  return !(
    a.northEast.latitude < b.southWest.latitude ||
    a.southWest.latitude > b.northEast.latitude ||
    a.northEast.longitude < b.southWest.longitude ||
    a.southWest.longitude > b.northEast.longitude
  );
}

export function placeInBounds(place: PlaceSummary, bounds: GeoBounds): boolean {
  const { latitude, longitude } = place.coordinates;
  return (
    latitude >= bounds.southWest.latitude &&
    latitude <= bounds.northEast.latitude &&
    longitude >= bounds.southWest.longitude &&
    longitude <= bounds.northEast.longitude
  );
}

function isValidPlaceSummary(value: unknown): value is PlaceSummary {
  if (!value || typeof value !== 'object') return false;
  const place = value as PlaceSummary;
  return (
    typeof place.id === 'string' &&
    typeof place.slug === 'string' &&
    typeof place.name === 'string' &&
    typeof place.coordinates?.latitude === 'number' &&
    typeof place.coordinates?.longitude === 'number' &&
    Number.isFinite(place.coordinates.latitude) &&
    Number.isFinite(place.coordinates.longitude)
  );
}

function sanitizeEntry(raw: unknown): ViewportPlacesCacheEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const entry = raw as ViewportPlacesCacheEntry;
  if (typeof entry.key !== 'string' || typeof entry.fetchedAt !== 'number') return null;
  if (!entry.bounds?.southWest || !entry.bounds?.northEast) return null;
  if (!Array.isArray(entry.places)) return null;
  const places = entry.places.filter(isValidPlaceSummary).map((place) => ({
    id: place.id,
    slug: place.slug,
    name: place.name,
    coordinates: {
      latitude: place.coordinates.latitude,
      longitude: place.coordinates.longitude,
    },
    addressLine: place.addressLine ?? null,
    locality: place.locality ?? null,
    region: place.region ?? null,
    countryCode: place.countryCode ?? null,
    status: place.status ?? 'published',
    primaryCategorySlug: place.primaryCategorySlug ?? null,
    coverMediaUrl: null,
  }));
  return {
    key: entry.key,
    scope: entry.scope === 'anon' || (typeof entry.scope === 'string' && entry.scope.startsWith('u:'))
      ? entry.scope
      : 'anon',
    bounds: entry.bounds,
    zoom: typeof entry.zoom === 'number' ? entry.zoom : null,
    places,
    fetchedAt: entry.fetchedAt,
  };
}

function hydrateFromDisk(): void {
  if (hydratedFromDisk || typeof window === 'undefined') return;
  hydratedFromDisk = true;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as PersistedStore;
    if (parsed.version !== VIEWPORT_PLACES_CACHE_VERSION || !Array.isArray(parsed.entries)) {
      window.localStorage.removeItem(STORAGE_KEY);
      return;
    }
    const now = Date.now();
    for (const item of parsed.entries) {
      const entry = sanitizeEntry(item);
      if (!entry) continue;
      if (now - entry.fetchedAt > PERSIST_TTL_MS) continue;
      if (!memory.has(entry.key)) memory.set(entry.key, entry);
    }
  } catch {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }
}

function schedulePersist(): void {
  if (typeof window === 'undefined') return;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      const now = Date.now();
      const entries = Array.from(memory.values())
        .filter((entry) => now - entry.fetchedAt <= PERSIST_TTL_MS)
        .sort((a, b) => b.fetchedAt - a.fetchedAt)
        .slice(0, PERSIST_MAX_ENTRIES)
        .map((entry) => ({
          ...entry,
          // Persist marker-minimal payload only.
          places: entry.places.map((place) => ({
            id: place.id,
            slug: place.slug,
            name: place.name,
            coordinates: place.coordinates,
            addressLine: place.addressLine ?? null,
            locality: place.locality,
            region: place.region,
            countryCode: place.countryCode,
            status: place.status,
            primaryCategorySlug: place.primaryCategorySlug,
            coverMediaUrl: null,
          })),
        }));
      const store: PersistedStore = { version: VIEWPORT_PLACES_CACHE_VERSION, entries };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      /* quota / private mode */
    }
  }, 250);
}

export function rememberViewportPlaces(
  bounds: GeoBounds,
  places: PlaceSummary[],
  options?: { zoom?: number | null; scope?: ViewportCacheScope },
): ViewportPlacesCacheEntry {
  hydrateFromDisk();
  const scope = options?.scope ?? 'anon';
  const zoom = options?.zoom ?? null;
  const key = viewportPlacesCacheKey(bounds, { zoom, scope });
  const entry: ViewportPlacesCacheEntry = {
    key,
    scope,
    bounds: quantizeBounds(bounds, zoom),
    zoom: zoom == null || !Number.isFinite(zoom) ? null : zoom,
    places: places.map((place) => ({
      ...place,
      coverMediaUrl: null,
    })),
    fetchedAt: Date.now(),
  };
  memory.set(key, entry);
  schedulePersist();
  return entry;
}

export function getExactViewportPlaces(
  bounds: GeoBounds,
  options?: { zoom?: number | null; scope?: ViewportCacheScope },
): ViewportPlacesCacheEntry | null {
  hydrateFromDisk();
  const key = viewportPlacesCacheKey(bounds, options);
  const entry = memory.get(key);
  if (!entry) return null;
  if (isViewportCacheExpired(entry)) {
    memory.delete(key);
    return null;
  }
  return entry;
}

/**
 * Best-effort markers for a viewport: exact cell, else union of overlapping
 * cached cells clipped to the requested bounds (geographic reuse).
 */
export function lookupViewportPlaces(
  bounds: GeoBounds,
  options?: { zoom?: number | null; scope?: ViewportCacheScope },
): { places: PlaceSummary[]; exact: boolean; fresh: boolean; entry: ViewportPlacesCacheEntry | null } {
  hydrateFromDisk();
  const scope = options?.scope ?? 'anon';
  const exact = getExactViewportPlaces(bounds, options);
  if (exact) {
    return {
      places: exact.places,
      exact: true,
      fresh: isViewportCacheFresh(exact),
      entry: exact,
    };
  }

  const now = Date.now();
  const byId = new Map<string, PlaceSummary>();
  let newest: ViewportPlacesCacheEntry | null = null;
  for (const entry of memory.values()) {
    if (entry.scope !== scope) continue;
    if (isViewportCacheExpired(entry, now)) {
      memory.delete(entry.key);
      continue;
    }
    if (!boundsOverlap(entry.bounds, bounds)) continue;
    if (!newest || entry.fetchedAt > newest.fetchedAt) newest = entry;
    for (const place of entry.places) {
      if (placeInBounds(place, bounds)) byId.set(place.id, place);
    }
  }

  const places = Array.from(byId.values());
  return {
    places,
    exact: false,
    fresh: false,
    entry: newest,
  };
}

/** Instant shell hydration after F5 / remount — newest scope-matching snapshot. */
export function readLatestViewportPlaces(
  scope: ViewportCacheScope = 'anon',
): PlaceSummary[] {
  hydrateFromDisk();
  const now = Date.now();
  let best: ViewportPlacesCacheEntry | null = null;
  for (const entry of memory.values()) {
    if (entry.scope !== scope) continue;
    if (isViewportCacheExpired(entry, now)) {
      memory.delete(entry.key);
      continue;
    }
    if (!best || entry.fetchedAt > best.fetchedAt) best = entry;
  }
  return best?.places.slice() ?? [];
}

export function removePlaceFromViewportCache(placeId: string): void {
  hydrateFromDisk();
  const id = placeId.trim();
  if (!id) return;
  let changed = false;
  for (const [key, entry] of memory.entries()) {
    const next = entry.places.filter((place) => place.id !== id);
    if (next.length === entry.places.length) continue;
    memory.set(key, { ...entry, places: next });
    changed = true;
  }
  if (changed) schedulePersist();
}

export function upsertPlaceInViewportCache(place: PlaceSummary): void {
  hydrateFromDisk();
  if (!isValidPlaceSummary(place)) return;
  let changed = false;
  for (const [key, entry] of memory.entries()) {
    if (!placeInBounds(place, entry.bounds)) continue;
    const places = entry.places.slice();
    const index = places.findIndex((item) => item.id === place.id);
    const next = { ...place, coverMediaUrl: null };
    if (index >= 0) places[index] = next;
    else places.unshift(next);
    memory.set(key, { ...entry, places });
    changed = true;
  }
  if (changed) schedulePersist();
}

export function clearViewportPlacesCache(scope?: ViewportCacheScope): void {
  hydrateFromDisk();
  if (!scope) {
    memory.clear();
  } else {
    for (const [key, entry] of memory.entries()) {
      if (entry.scope === scope) memory.delete(key);
    }
  }
  schedulePersist();
}

/** Test helper — does not touch localStorage. */
export function __resetViewportPlacesCacheForTests(): void {
  memory.clear();
  hydratedFromDisk = true;
  if (persistTimer) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
}

export function __viewportPlacesCacheStatsForTests() {
  return {
    size: memory.size,
    staleMs: STALE_MS,
    persistMaxEntries: PERSIST_MAX_ENTRIES,
    persistTtlMs: PERSIST_TTL_MS,
  };
}

export function expandBounds(bounds: GeoBounds, padRatio = 0.15): GeoBounds {
  const latPad =
    Math.abs(bounds.northEast.latitude - bounds.southWest.latitude) * padRatio;
  const lngPad =
    Math.abs(bounds.northEast.longitude - bounds.southWest.longitude) * padRatio;
  return {
    southWest: {
      latitude: clamp(bounds.southWest.latitude - latPad, -90, 90),
      longitude: clamp(bounds.southWest.longitude - lngPad, -180, 180),
    },
    northEast: {
      latitude: clamp(bounds.northEast.latitude + latPad, -90, 90),
      longitude: clamp(bounds.northEast.longitude + lngPad, -180, 180),
    },
  };
}
