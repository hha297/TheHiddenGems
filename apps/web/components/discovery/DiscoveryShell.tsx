'use client';

import dynamic from 'next/dynamic';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  buildStraightCollectionRouteSegments,
  fetchCollectionRouteSegments,
  suggestPlaces,
  type CollectionRouteSegment,
} from '@hiddengems/api/mapbox';
import type { PlaceCategorySlug } from '@hiddengems/categories';
import type {
  Coordinates,
  MapMarker,
  MapStyleId,
  MapViewport,
  PlaceSummary,
  TemporaryMapPin,
} from '@hiddengems/types';
import { AuthRequiredDialog } from '@/components/auth/AuthRequiredDialog';
import { DiscoveryListView } from '@/components/discovery/DiscoveryListView';
import { AppNavbar } from '@/components/layout/AppNavbar';
import type { ContributeAction } from '@/components/layout/ContributeMenu';
import { ContributePlacePicker } from '@/components/layout/ContributePlacePicker';
import { SuggestEditDialog } from '@/components/place/SuggestEditDialog';
import type { SearchHit } from '@/components/layout/SearchField';
import { CollectionMapPanel } from '@/components/maps/CollectionMapPanel';
import { ContributePickBanner } from '@/components/maps/ContributePickBanner';
import { IntroBanner } from '@/components/maps/IntroBanner';
import {
  DiscoveryToolbar,
  emptyAdvancedFilters,
  type AdvancedDiscoveryFilters,
} from '@/components/maps/DiscoveryToolbar';
import { MapControls } from '@/components/maps/MapControls';
import type { ScreenPoint } from '@/components/maps/MapAnchorPopover';
import { MapSpotCard, type MapSpotInfo } from '@/components/maps/MapSpotCard';
import { PlacePreviewCard } from '@/components/maps/PlacePreviewCard';
import {
  QuickAddPanel,
  type QuickAddDraft,
  type QuickAddPhoto,
} from '@/components/maps/QuickAddPanel';
import type {
  DiscoveryMapHandle,
  MapProjectionMode,
} from '@/components/maps/DiscoveryMap';
import {
  clearAuthReturn,
  persistAuthReturn,
  readAuthReturn,
  useAuth,
} from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/toast';
import { buildAuthHref } from '@/lib/auth/redirect';
import { loadEditablePlace } from '@/lib/place-edit';
import {
  fetchCollectionMapPlaces,
  getCollectionById,
  readMapCollectionId,
  stripMapCollectionParam,
} from '@/lib/collections';
import {
  collectionCameraPadding,
  validCollectionCoordinates,
} from '@/lib/map-camera';
import {
  mapFocusFlyPadding,
  mapFocusPreviewPadding,
  mapInspectSpotPadding,
  readMapFocusPlaceId,
  stripMapFocusParams,
} from '@/lib/map-focus';
import { LocateUserError, poiInspectZoom } from '@/lib/map-interactions';
import {
  readMapStylePreference,
  writeMapStylePreference,
} from '@/lib/map-preferences';
import { MAP_OVERLAY } from '@/lib/map-overlay';
import {
  clearQuickAddDraft,
  createPlaceFromDraft,
  fetchPlaceSummaryById,
  getCachedPlaceSummaryForMap,
  fetchPlacesInViewport,
  filterPlaces,
  findNearbyDuplicatesRemote,
  findNearestPlace,
  getCachedPlacePreview,
  loadPlacePreview,
  patchCachedPlacePreview,
  peekPlacesInViewport,
  persistQuickAddDraft,
  prefetchPlacePreviews,
  readLatestViewportPlaces,
  readQuickAddDraft,
  searchCommunityPlaces,
  toViewportCacheScope,
  type PlacePostPreview,
  type PlacePreviewDetails,
  type QuickAddSessionDraft,
} from '@/lib/places';
import { prefetchCategoryMarkerImages } from '@/lib/map-category-markers';
import {
  getCachedReverseGeocode,
  loadReverseGeocode,
  prefetchReverseGeocode,
} from '@/lib/reverse-geocode-cache';
import { cn } from '@/lib/utils';

function locateErrorCode(err: unknown): string | null {
  if (err instanceof LocateUserError) return err.code;
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === 'string' ? code : null;
  }
  return null;
}

function locateErrorToast(
  err: unknown,
  t: (key: string) => string,
): { tone: 'error'; title: string; description?: string } {
  switch (locateErrorCode(err)) {
    case 'denied':
      return {
        tone: 'error',
        title: t('map:locationDenied'),
        description: t('map:locationDeniedHelp'),
      };
    case 'unsupported':
      return { tone: 'error', title: t('map:locationUnsupported') };
    case 'unavailable':
      return { tone: 'error', title: t('map:locationUnavailable') };
    case 'timeout':
      return { tone: 'error', title: t('map:locationTimeout') };
    default:
      return { tone: 'error', title: t('map:locationUnknownError') };
  }
}

const DiscoveryMap = dynamic(
  () => import('@/components/maps/DiscoveryMap').then((mod) => mod.DiscoveryMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center bg-[var(--color-surface-soft)] text-sm text-[var(--color-muted)]">
        Loading map…
      </div>
    ),
  },
);

const emptyDraft: QuickAddDraft = {
  name: '',
  categorySlug: '',
  placeType: '',
  description: '',
  story: '',
  tip: '',
};

const emptyAdvanced: AdvancedDiscoveryFilters = emptyAdvancedFilters;

type DiscoveryShellProps = {
  mapboxToken: string;
};

export function DiscoveryShell({ mapboxToken }: DiscoveryShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { locale } = useAppChrome();
  const { isAuthenticated, ready: authReady, user } = useAuth();
  const { pushToast } = useToast();
  const { t } = useTranslation(['places', 'common', 'map', 'auth', 'forms', 'navigation']);
  const mapRef = useRef<DiscoveryMapHandle>(null);
  const locatePendingRef = useRef(false);
  const placeCardHoverRef = useRef(false);
  const placeHoverClearTimerRef = useRef<number | null>(null);
  const viewportGenRef = useRef(0);
  const viewportDebounceRef = useRef<number | null>(null);
  const viewportScopeRef = useRef(toViewportCacheScope(user?.id));

  const [authPrompt, setAuthPrompt] = useState<null | {
    path: string;
    intent: 'add-place' | 'continue-create' | 'share-experience' | 'suggest-edit';
  }>(null);

  function promptAuth(
    path: string,
    intent: 'add-place' | 'continue-create' | 'share-experience' | 'suggest-edit',
  ) {
    setAuthPrompt({ path, intent });
  }

  function goAuthFromPrompt(mode: 'sign-in' | 'sign-up') {
    if (!authPrompt) return;
    persistAuthReturn({ path: authPrompt.path, intent: authPrompt.intent });
    router.push(
      buildAuthHref(mode === 'sign-in' ? '/sign-in' : '/sign-up', {
        next: authPrompt.path,
      }),
    );
  }

  const [styleId, setStyleId] = useState<MapStyleId>(() => readMapStylePreference('standard'));
  const handleStyleChange = useCallback((next: MapStyleId) => {
    writeMapStylePreference(next);
    setStyleId(next);
  }, []);
  const [projection, setProjection] = useState<MapProjectionMode>('globe');
  const [viewMode, setViewMode] = useState<'map' | 'list'>(() =>
    searchParams.get('view') === 'list' ? 'list' : 'map',
  );
  const [searchQuery, setSearchQuery] = useState('');

  const setDiscoveryView = useCallback(
    (mode: 'map' | 'list') => {
      setViewMode(mode);
      const next = new URLSearchParams(searchParams.toString());
      if (mode === 'list') {
        next.set('view', 'list');
        if (searchQuery.trim() && !next.get('q')) next.set('q', searchQuery.trim());
      } else {
        next.delete('view');
      }
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams, searchQuery],
  );

  useEffect(() => {
    const fromUrl = searchParams.get('view') === 'list' ? 'list' : 'map';
    setViewMode((prev) => (prev === fromUrl ? prev : fromUrl));
  }, [searchParams]);

  const [activeCategories, setActiveCategories] = useState<PlaceCategorySlug[]>([]);
  const [advancedFilters, setAdvancedFilters] =
    useState<AdvancedDiscoveryFilters>(emptyAdvanced);
  const viewportScope = toViewportCacheScope(user?.id);
  viewportScopeRef.current = viewportScope;
  const [places, setPlaces] = useState<PlaceSummary[]>(() =>
    readLatestViewportPlaces(toViewportCacheScope(undefined)),
  );
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [selectedPlacePosts, setSelectedPlacePosts] = useState<PlacePostPreview[]>([]);
  const [selectedPlacePostsLoading, setSelectedPlacePostsLoading] = useState(false);
  const [selectedPlaceDetails, setSelectedPlaceDetails] = useState<PlacePreviewDetails | null>(
    null,
  );
  const [selectedPlaceDetailsLoading, setSelectedPlaceDetailsLoading] = useState(false);
  const [inspectSpot, setInspectSpot] = useState<MapSpotInfo | null>(null);
  const [cardAnchor, setCardAnchor] = useState<ScreenPoint | null>(null);
  const [tempPin, setTempPin] = useState<TemporaryMapPin | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [locationPickMode, setLocationPickMode] = useState(false);
  const [shareExperienceOpen, setShareExperienceOpen] = useState(false);
  const [suggestEditPickerOpen, setSuggestEditPickerOpen] = useState(false);
  const [suggestEditTarget, setSuggestEditTarget] = useState<{
    placeId: string;
    name: string;
    description: string | null;
    addressLine: string | null;
    locality: string | null;
    region: string | null;
    countryCode: string | null;
  } | null>(null);
  /** Prevents hover-clear from dismissing a deep-linked place preview. */
  const selectionPinnedRef = useRef(false);
  /** Bumps on inspect open/close so late reverse-geocode cannot revive a dismissed pin. */
  const inspectSessionRef = useRef(0);
  /** Ignore map clicks briefly after closing the spot card (X click-through). */
  const suppressMapClickUntilRef = useRef(0);
  const focusPlaceHandledRef = useRef<string | null>(null);
  /** Keeps a deep-linked place in marker data before the preview selection opens. */
  const [focusInjectPlace, setFocusInjectPlace] = useState<PlaceSummary | null>(null);
  const [collectionFilter, setCollectionFilter] = useState<{
    id: string;
    name: string;
    placeIds: Set<string>;
    places: PlaceSummary[];
  } | null>(null);
  const [collectionRouteSegments, setCollectionRouteSegments] = useState<
    CollectionRouteSegment[]
  >([]);
  const [collectionRoutePending, setCollectionRoutePending] = useState(false);
  const [collectionHoverPlaceId, setCollectionHoverPlaceId] = useState<string | null>(null);
  const collectionHandledRef = useRef<string | null>(null);
  /** Monotonic activation id — guards stale Directions responses across switches. */
  const collectionActivationRef = useRef(0);
  const collectionRoutesAbortRef = useRef<AbortController | null>(null);
  const [draft, setDraft] = useState<QuickAddDraft>(emptyDraft);
  const [photos, setPhotos] = useState<QuickAddPhoto[]>([]);
  const [geocodePending, setGeocodePending] = useState(false);
  const [confirmMove, setConfirmMove] = useState<null | {
    coordinates: Coordinates;
    featureName?: string | null;
  }>(null);
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [duplicates, setDuplicates] = useState<PlaceSummary[]>([]);
  const [savingPlace, setSavingPlace] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingSubmitStatus, setPendingSubmitStatus] = useState<'draft' | 'published' | null>(
    null,
  );
  const draftDirty =
    draft.name.trim().length > 0 ||
    draft.description.trim().length > 0 ||
    draft.story.trim().length > 0 ||
    draft.tip.trim().length > 0 ||
    photos.length > 0 ||
    Boolean(draft.categorySlug);

  function clearPhotos(next: QuickAddPhoto[] = []) {
    for (const photo of photos) {
      URL.revokeObjectURL(photo.previewUrl);
    }
    setPhotos(next);
  }

  const selectedPlace = useMemo(
    () => places.find((place) => place.id === selectedPlaceId) ?? null,
    [places, selectedPlaceId],
  );

  const cardAnchorCoordinates = useMemo(() => {
    if (quickOpen) return null;
    if (inspectSpot) return inspectSpot.coordinates;
    if (selectedPlace) return selectedPlace.coordinates;
    return null;
  }, [inspectSpot, quickOpen, selectedPlace]);

  const syncCardAnchor = useCallback(() => {
    if (!cardAnchorCoordinates) {
      setCardAnchor(null);
      return;
    }
    setCardAnchor(mapRef.current?.projectToScreen(cardAnchorCoordinates) ?? null);
  }, [cardAnchorCoordinates]);

  useEffect(() => {
    syncCardAnchor();
  }, [syncCardAnchor]);

  /**
   * Place Details → map: `/?focusPlace=<place-id>`
   * Fetches the place by ID, flies the camera with padding, opens the preview card.
   */
  const focusPlaceId = readMapFocusPlaceId(searchParams);
  const syncCardAnchorRef = useRef(syncCardAnchor);
  syncCardAnchorRef.current = syncCardAnchor;
  const searchParamsRef = useRef(searchParams);
  searchParamsRef.current = searchParams;
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;

  useEffect(() => {
    if (!focusPlaceId) {
      // Allow the same place to be focused again on a later "View on map" click.
      focusPlaceHandledRef.current = null;
      return;
    }
    if (focusPlaceHandledRef.current === focusPlaceId) return;
    focusPlaceHandledRef.current = focusPlaceId;

    let cancelled = false;
    let completed = false;
    const timers: number[] = [];

    async function waitForMapReady(timeoutMs = 8000) {
      const started = Date.now();
      while (!cancelled) {
        if (mapRef.current?.isReady()) return true;
        if (Date.now() - started > timeoutMs) return false;
        await new Promise((resolve) => window.setTimeout(resolve, 40));
      }
      return false;
    }

    function clearFocusParams() {
      const cleaned = stripMapFocusParams(searchParamsRef.current);
      cleaned.delete('view');
      const qs = cleaned.toString();
      const path = pathnameRef.current;
      router.replace(qs ? `${path}?${qs}` : path, { scroll: false });
    }

    async function waitForMarker(placeId: string, timeoutMs = 4000) {
      const started = Date.now();
      while (!cancelled) {
        if (mapRef.current?.hasMarker(placeId)) return true;
        if (Date.now() - started > timeoutMs) return false;
        await new Promise((resolve) => window.setTimeout(resolve, 32));
      }
      return false;
    }

    void (async () => {
      setViewMode('map');
      setInspectSpot(null);
      setTempPin(null);
      setQuickOpen(false);
      setLocationPickMode(false);
      setShareExperienceOpen(false);
      // Keep the preview closed until the camera lands and the pin is present.
      setSelectedPlaceId(null);
      selectionPinnedRef.current = false;
      placeCardHoverRef.current = false;

      // Prefer the summary warmed on Place Details so the pin can paint immediately.
      const cached = getCachedPlaceSummaryForMap(focusPlaceId);
      if (cached) {
        setFocusInjectPlace(cached);
        setPlaces((prev) => {
          const without = prev.filter((place) => place.id !== cached.id);
          return [cached, ...without];
        });
      }

      const summary = cached ?? (await fetchPlaceSummaryById(focusPlaceId));
      if (cancelled) return;

      if (
        !summary ||
        !Number.isFinite(summary.coordinates.latitude) ||
        !Number.isFinite(summary.coordinates.longitude)
      ) {
        pushToast({
          tone: 'error',
          title: t('places:mapFocusFailed'),
        });
        completed = true;
        clearFocusParams();
        return;
      }

      if (!cached || cached.id !== summary.id) {
        setFocusInjectPlace(summary);
        setPlaces((prev) => {
          const without = prev.filter((place) => place.id !== summary.id);
          return [summary, ...without];
        });
      }

      const ready = await waitForMapReady();
      if (cancelled) return;

      const viewportWidth =
        typeof window !== 'undefined' ? window.innerWidth : 1280;

      if (ready && mapRef.current) {
        await waitForMarker(summary.id);
        if (cancelled) return;
        // Two frames: let GeoJSON + prefetched icon images commit before flying.
        await new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined)));
        await new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined)));
        if (cancelled) return;

        // Comfortable fly — pin should already be in data; duration gives paint time.
        mapRef.current.flyTo(summary.coordinates, {
          zoom: 15,
          duration: 1100,
          padding: mapFocusFlyPadding(viewportWidth),
        });
        await mapRef.current.onceMoveEnd(1600);
        if (cancelled) return;
      }

      // Pin is on-screen — now open preview and nudge for card clearance.
      selectionPinnedRef.current = true;
      placeCardHoverRef.current = true;
      setSelectedPlaceId(summary.id);
      setFocusInjectPlace(null);

      if (mapRef.current?.isReady()) {
        mapRef.current.flyTo(summary.coordinates, {
          zoom: 15,
          duration: 450,
          padding: mapFocusPreviewPadding(viewportWidth),
        });
      }

      timers.push(
        window.setTimeout(() => {
          if (!cancelled) syncCardAnchorRef.current();
        }, 40),
        window.setTimeout(() => {
          if (!cancelled) syncCardAnchorRef.current();
        }, 500),
      );

      completed = true;
      clearFocusParams();
    })();

    return () => {
      cancelled = true;
      for (const timer of timers) window.clearTimeout(timer);
      // Strict Mode / interrupted run: allow a fresh attempt.
      if (!completed) {
        focusPlaceHandledRef.current = null;
        setFocusInjectPlace(null);
      }
    };
  }, [focusPlaceId, router, pushToast, t]);

  const collectionPlaceIds = collectionFilter?.placeIds ?? null;

  useEffect(() => {
    const collectionId = readMapCollectionId(searchParams);
    if (!collectionId) {
      collectionHandledRef.current = null;
      return;
    }
    if (collectionHandledRef.current === collectionId) return;
    collectionHandledRef.current = collectionId;

    let cancelled = false;
    let completed = false;
    const activation = ++collectionActivationRef.current;
    collectionRoutesAbortRef.current?.abort();

    void (async () => {
      setViewMode('map');
      // Clear competing filters so the collection is the only visible set.
      setActiveCategories([]);
      setSearchQuery('');
      setAdvancedFilters({
        requireLocality: false,
        countryCode: null,
        region: null,
        locality: null,
      });
      // Drop stale route state + painted geometry so collection B never flashes A.
      // The route effect uses a cancelled snapshot so this [] cannot wipe a later stamp.
      setCollectionRouteSegments([]);
      mapRef.current?.syncRoutes([]);
      setCollectionRoutePending(false);
      setCollectionHoverPlaceId(null);

      try {
        const [meta, mapPlaces] = await Promise.all([
          getCollectionById(collectionId),
          fetchCollectionMapPlaces(collectionId),
        ]);
        if (cancelled || activation !== collectionActivationRef.current) return;
        if (!meta) {
          pushToast({ tone: 'error', title: t('places:collectionFilterFailed') });
          setCollectionRouteSegments([]);
          const cleaned = stripMapCollectionParam(searchParamsRef.current);
          const qs = cleaned.toString();
          router.replace(qs ? `${pathnameRef.current}?${qs}` : pathnameRef.current, {
            scroll: false,
          });
          return;
        }

        const placeIds = new Set(mapPlaces.map((place) => place.id));
        const routePoints = validCollectionCoordinates(mapPlaces);
        // Straight connectors first — instant, no network. Directions upgrade is deferred.
        const straight =
          routePoints.length > 1
            ? buildStraightCollectionRouteSegments(routePoints)
            : [];

        setCollectionFilter({
          id: meta.id,
          name: meta.isDefault ? t('places:defaultCollection') : meta.name,
          placeIds,
          places: mapPlaces,
        });
        setCollectionRouteSegments(straight);
        setPlaces((prev) => {
          const byId = new Map(prev.map((place) => [place.id, place]));
          for (const place of mapPlaces) byId.set(place.id, place);
          return [...byId.values()];
        });

        if (routePoints.length === 0) {
          pushToast({ tone: 'error', title: t('places:collectionFilterFailed') });
          completed = true;
          const cleaned = stripMapCollectionParam(searchParamsRef.current);
          const qs = cleaned.toString();
          router.replace(qs ? `${pathnameRef.current}?${qs}` : pathnameRef.current, {
            scroll: false,
          });
          return;
        }

        const readyStarted = Date.now();
        while (!cancelled && !mapRef.current?.isReady()) {
          if (Date.now() - readyStarted > 8000) break;
          await new Promise((resolve) => window.setTimeout(resolve, 40));
        }
        if (cancelled || activation !== collectionActivationRef.current) return;

        // Two frames: let filtered markers + route layers commit before camera move.
        await new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        });
        if (cancelled || activation !== collectionActivationRef.current) return;

        // Frame once from place coordinates — never wait on Directions, never re-frame later.
        if (mapRef.current?.isReady()) {
          const viewportWidth =
            typeof window !== 'undefined' ? window.innerWidth : 1280;
          const padding = collectionCameraPadding(viewportWidth);
          if (routePoints.length === 1) {
            mapRef.current.flyTo(routePoints[0]!, {
              zoom: 15,
              duration: 900,
              padding,
            });
          } else {
            mapRef.current.fitBounds(routePoints, {
              padding,
              maxZoom: 14,
              duration: 900,
            });
          }
          // Stamp with local geometry immediately (before React prop flush).
          mapRef.current.syncRoutes(straight);
          // One more frame: places/cluster rebuild can race the first stamp.
          requestAnimationFrame(() => {
            if (cancelled || activation !== collectionActivationRef.current) return;
            mapRef.current?.syncRoutes(straight);
          });
        }

        // Soft-upgrade short hops to Mapbox Directions after framing (no camera change).
        if (straight.length > 0 && mapboxToken) {
          const routesAbort = new AbortController();
          collectionRoutesAbortRef.current = routesAbort;
          void fetchCollectionRouteSegments({
            config: { accessToken: mapboxToken },
            points: routePoints,
            signal: routesAbort.signal,
          })
            .then((segments) => {
              if (
                cancelled ||
                routesAbort.signal.aborted ||
                activation !== collectionActivationRef.current
              ) {
                return;
              }
              if (segments.length > 0) {
                setCollectionRouteSegments(segments);
                // Directions upgrade must re-stamp layers without waiting on effects.
                mapRef.current?.syncRoutes(segments);
              }
            })
            .catch(() => {
              /* straight segments already visible */
            });
        }

        completed = true;
      } catch {
        if (!cancelled && activation === collectionActivationRef.current) {
          pushToast({ tone: 'error', title: t('places:collectionFilterFailed') });
        }
      } finally {
        if (!cancelled && activation === collectionActivationRef.current) {
          const cleaned = stripMapCollectionParam(searchParamsRef.current);
          const qs = cleaned.toString();
          router.replace(qs ? `${pathnameRef.current}?${qs}` : pathnameRef.current, {
            scroll: false,
          });
        }
      }
    })();

    return () => {
      cancelled = true;
      collectionRoutesAbortRef.current?.abort();
      // Strict Mode / interrupted run: allow a fresh attempt.
      if (!completed) {
        collectionHandledRef.current = null;
      }
    };
  }, [searchParams, router, pushToast, t, mapboxToken]);

  useEffect(() => {
    if (collectionFilter) return;
    collectionRoutesAbortRef.current?.abort();
    collectionRoutesAbortRef.current = null;
    setCollectionRouteSegments([]);
    setCollectionRoutePending(false);
    setCollectionHoverPlaceId(null);
    mapRef.current?.syncRoutes([]);
  }, [collectionFilter]);

  // Safety net: keep map GeoJSON aligned with collection route state.
  // Covers interrupted activation, Strict Mode remounts, and "React has
  // segments but the Mapbox source was left empty" races.
  useEffect(() => {
    if (!collectionFilter || collectionFilter.places.length < 2) return;

    const stamp = () => {
      let segments = collectionRouteSegments;
      if (segments.length === 0) {
        const routePoints = validCollectionCoordinates(collectionFilter.places);
        if (routePoints.length < 2) return;
        segments = buildStraightCollectionRouteSegments(routePoints);
        if (segments.length === 0) return;
        setCollectionRouteSegments(segments);
      }
      mapRef.current?.syncRoutes(segments);
    };

    // Immediate + delayed stamps cover map-ready races after collection framing.
    const t0 = window.setTimeout(stamp, 0);
    const t1 = window.setTimeout(stamp, 250);
    const t2 = window.setTimeout(stamp, 1000);

    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [collectionFilter, collectionRouteSegments]);

  const redrawCollectionRoutes = useCallback(() => {
    const places = collectionFilter?.places;
    if (!places || places.length < 2) return;

    const activation = ++collectionActivationRef.current;
    const routePoints = validCollectionCoordinates(places);
    if (routePoints.length < 2) return;

    const straight = buildStraightCollectionRouteSegments(routePoints);
    setCollectionRouteSegments(straight);

    // Explicit user action — reframing is intentional here.
    const viewportWidth = typeof window !== 'undefined' ? window.innerWidth : 1280;
    if (mapRef.current?.isReady()) {
      mapRef.current.fitBounds(routePoints, {
        padding: collectionCameraPadding(viewportWidth),
        maxZoom: 14,
        duration: 700,
      });
    }

    // Straight connectors first — never wait on Directions (or a missing token).
    mapRef.current?.syncRoutes(straight);

    if (!mapboxToken) return;

    collectionRoutesAbortRef.current?.abort();
    const routesAbort = new AbortController();
    collectionRoutesAbortRef.current = routesAbort;
    setCollectionRoutePending(true);

    void fetchCollectionRouteSegments({
      config: { accessToken: mapboxToken },
      points: routePoints,
      signal: routesAbort.signal,
    })
      .then((segments) => {
        if (
          routesAbort.signal.aborted ||
          activation !== collectionActivationRef.current
        ) {
          return;
        }
        if (segments.length > 0) {
          setCollectionRouteSegments(segments);
          mapRef.current?.syncRoutes(segments);
        }
      })
      .catch(() => {
        /* keep straight segments */
      })
      .finally(() => {
        if (
          !routesAbort.signal.aborted &&
          activation === collectionActivationRef.current
        ) {
          setCollectionRoutePending(false);
        }
      });
  }, [collectionFilter?.places, mapboxToken]);

  const visiblePlaces = useMemo(() => {
    // Collection filter: show only those places (hide everything else).
    const base = collectionFilter ? collectionFilter.places : places;

    return filterPlaces(base, {
      categories: activeCategories,
      query: searchQuery,
      requireLocality: advancedFilters.requireLocality,
      countryCode: advancedFilters.countryCode,
      region: advancedFilters.region,
      locality: advancedFilters.locality,
      collectionPlaceIds,
    });
  }, [places, activeCategories, searchQuery, advancedFilters, collectionPlaceIds, collectionFilter]);

  const markers: MapMarker[] = useMemo(() => {
    const highlightedId = selectedPlaceId ?? focusInjectPlace?.id ?? null;
    const byId = new Map(
      visiblePlaces.map((place) => [
        place.id,
        {
          id: place.id,
          coordinates: place.coordinates,
          label: place.name,
          categorySlug: place.primaryCategorySlug,
          status: place.status,
          verified: place.verificationStatus === 'verified',
          selected: place.id === highlightedId,
        } satisfies MapMarker,
      ]),
    );
    // Keep a focused / deep-linked place visible even if filters exclude it.
    const inject = selectedPlace ?? focusInjectPlace;
    if (inject && !byId.has(inject.id)) {
      byId.set(inject.id, {
        id: inject.id,
        coordinates: inject.coordinates,
        label: inject.name,
        categorySlug: inject.primaryCategorySlug,
        status: inject.status,
        verified: inject.verificationStatus === 'verified',
        selected: inject.id === highlightedId,
      });
    } else if (inject && highlightedId && byId.has(inject.id)) {
      const current = byId.get(inject.id);
      if (current) {
        byId.set(inject.id, { ...current, selected: inject.id === highlightedId });
      }
    }
    return Array.from(byId.values());
  }, [visiblePlaces, selectedPlaceId, selectedPlace, focusInjectPlace]);

  const applyViewportPlaces = useCallback(
    (
      next: PlaceSummary[],
      bounds: MapViewport['bounds'],
      mode: 'cache' | 'network',
    ) => {
      setPlaces((prev) => {
        const inBounds = (place: PlaceSummary) => {
          const { latitude, longitude } = place.coordinates;
          return (
            latitude >= bounds.southWest.latitude &&
            latitude <= bounds.northEast.latitude &&
            longitude >= bounds.southWest.longitude &&
            longitude <= bounds.northEast.longitude
          );
        };

        if (mode === 'cache') {
          // Union only — never drop markers while waiting for the network.
          const byId = new Map(prev.map((place) => [place.id, place]));
          for (const place of next) byId.set(place.id, place);
          return Array.from(byId.values());
        }

        // Network is authoritative inside the viewport; keep out-of-view pins
        // and optimistic deep-link / just-created pins the RPC may still omit.
        const byId = new Map<string, PlaceSummary>();
        for (const place of prev) {
          if (!inBounds(place)) byId.set(place.id, place);
        }
        for (const place of next) byId.set(place.id, place);
        for (const place of prev) {
          if (byId.has(place.id) || !inBounds(place)) continue;
          if (getCachedPlaceSummaryForMap(place.id)) byId.set(place.id, place);
        }
        return Array.from(byId.values());
      });
    },
    [],
  );

  const loadViewport = useCallback(
    (viewport: MapViewport) => {
      const scope = viewportScopeRef.current;
      const cached = peekPlacesInViewport(viewport.bounds, {
        zoom: viewport.zoom,
        scope,
      });
      // Instant paint from memory / restored localStorage — never clear markers first.
      if (cached.length > 0) {
        applyViewportPlaces(cached, viewport.bounds, 'cache');
      }

      if (viewportDebounceRef.current != null) {
        window.clearTimeout(viewportDebounceRef.current);
      }

      viewportDebounceRef.current = window.setTimeout(() => {
        viewportDebounceRef.current = null;
        const gen = ++viewportGenRef.current;
        void (async () => {
          const next = await fetchPlacesInViewport(viewport.bounds, {
            zoom: viewport.zoom,
            scope,
          });
          if (gen !== viewportGenRef.current) return;
          applyViewportPlaces(next, viewport.bounds, 'network');
        })();
      }, 120);
    },
    [applyViewportPlaces],
  );

  useEffect(() => {
    prefetchCategoryMarkerImages();
    return () => {
      if (viewportDebounceRef.current != null) {
        window.clearTimeout(viewportDebounceRef.current);
      }
    };
  }, []);

  useEffect(() => {
    // After auth resolves, prefer user-scoped snapshot when available.
    if (!authReady) return;
    const scoped = readLatestViewportPlaces(viewportScope);
    if (scoped.length === 0) return;
    setPlaces((prev) => {
      if (prev.length === 0) return scoped;
      const byId = new Map(prev.map((place) => [place.id, place]));
      for (const place of scoped) {
        if (!byId.has(place.id)) byId.set(place.id, place);
      }
      return Array.from(byId.values());
    });
  }, [authReady, viewportScope]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchHits([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const [community, suggestions] = await Promise.all([
            searchCommunityPlaces(searchQuery, {
              limit: 5,
              signal: controller.signal,
              locale,
            }),
            suggestPlaces({
              config: { accessToken: mapboxToken },
              query: searchQuery,
              language: locale,
              limit: 5,
              signal: controller.signal,
            }),
          ]);
          if (controller.signal.aborted) return;
          const mapHits: SearchHit[] = suggestions.map((item) => ({
            id: `mapbox:${item.mapboxId}`,
            name: item.name,
            subtitle: item.fullAddress,
            coordinates: item.coordinates,
            source: 'mapbox' as const,
          }));
          setSearchHits([
            ...community.map((hit) => ({ ...hit, source: 'community' as const })),
            ...mapHits,
          ]);
        } catch {
          /* aborted or network — ignore */
        }
      })();
    }, 280);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [searchQuery, mapboxToken, locale]);

  const applyPin = useCallback(
    async (
      coordinates: Coordinates,
      featureName?: string | null,
      prefilled?: Partial<TemporaryMapPin>,
    ) => {
      setSelectedPlaceId(null);
      setInspectSpot(null);
      setQuickOpen(true);
      setTempPin({
        coordinates,
        featureName: featureName ?? prefilled?.featureName ?? null,
        address: prefilled?.address ?? null,
        locality: prefilled?.locality ?? null,
        region: prefilled?.region ?? null,
        countryCode: prefilled?.countryCode ?? null,
      });

      if (prefilled?.address) {
        const suggestedName = featureName || prefilled.featureName;
        if (!draft.name && suggestedName) {
          setDraft((prev) => ({
            ...prev,
            name: prev.name || suggestedName,
          }));
        }
        return;
      }

      setGeocodePending(true);
      try {
        const result = await loadReverseGeocode({
          accessToken: mapboxToken,
          coordinates,
          language: locale,
        });
        setTempPin((prev) =>
          prev
            ? {
                ...prev,
                // Prefer map / nearby POI label over street-only reverse names.
                featureName: prev.featureName || result.placeName || null,
                address: result.fullAddress,
                locality: result.locality,
                region: result.region,
                countryCode: result.countryCode,
              }
            : prev,
        );
        // Draft place name: prefer street/feature label, not the entire postal address.
        const suggestedName = featureName || result.placeName;
        if (!draft.name && suggestedName) {
          setDraft((prev) => ({
            ...prev,
            name: prev.name || suggestedName,
          }));
        }
      } catch {
        /* non-blocking */
      } finally {
        setGeocodePending(false);
      }
    },
    [draft.name, locale, mapboxToken],
  );

  const inspectMapSpot = useCallback(
    async (
      coordinates: Coordinates,
      featureName?: string | null,
      properties?: Record<string, unknown> | null,
    ) => {
      const flyToSpot = (target: Coordinates) => {
        const map = mapRef.current;
        if (!map?.isReady()) return;
        const viewportWidth =
          typeof window !== 'undefined' ? window.innerWidth : 1280;
        const narrow = viewportWidth < 768;
        const targetZoom = poiInspectZoom(viewportWidth);
        const currentZoom = map.getZoom() ?? targetZoom;
        // Desktop: only zoom in (never zoom out mid-browse).
        // Mobile: settle at a milder zoom + bottom padding so the sheet leaves the pin visible.
        const nextZoom = narrow
          ? targetZoom
          : currentZoom < targetZoom
            ? targetZoom
            : currentZoom;
        const zoomDelta = Math.abs(nextZoom - currentZoom);
        map.flyTo(target, {
          zoom: nextZoom,
          duration: zoomDelta > 0.05 ? 750 : 420,
          padding: mapInspectSpotPadding(viewportWidth),
        });
      };

      // Only open an existing community place when the labels match (or no basemap POI
      // name). A 70m snap used to steal K-Citymarket clicks onto nearby Fazer.
      const nearest = findNearestPlace(places, coordinates, featureName ? 80 : 25);
      const nearestMatches =
        nearest &&
        (!featureName ||
          nearest.name.toLowerCase().includes(featureName.trim().toLowerCase()) ||
          featureName.trim().toLowerCase().includes(nearest.name.toLowerCase()));
      if (nearest && nearestMatches) {
        setInspectSpot(null);
        setTempPin(null);
        selectionPinnedRef.current = true;
        placeCardHoverRef.current = true;
        setSelectedPlaceId(nearest.id);
        flyToSpot(nearest.coordinates);
        return;
      }

      setSelectedPlaceId(null);
      flyToSpot(coordinates);

      const session = ++inspectSessionRef.current;

      const cached = getCachedReverseGeocode(coordinates);
      if (cached) {
        setInspectSpot({
          coordinates,
          featureName: featureName || cached.placeName || null,
          address: cached.fullAddress,
          locality: cached.locality,
          region: cached.region,
          countryCode: cached.countryCode,
          properties: properties ?? null,
          loading: false,
        });
        setTempPin({
          coordinates,
          featureName: featureName || cached.placeName || null,
          address: cached.fullAddress,
          locality: cached.locality,
          region: cached.region,
          countryCode: cached.countryCode,
        });
        return;
      }

      setInspectSpot({
        coordinates,
        featureName: featureName ?? null,
        properties: properties ?? null,
        loading: true,
      });
      setTempPin({
        coordinates,
        featureName: featureName ?? null,
      });

      try {
        const result = await loadReverseGeocode({
          accessToken: mapboxToken,
          coordinates,
          language: locale,
        });
        if (inspectSessionRef.current !== session) return;
        setInspectSpot({
          coordinates,
          featureName: featureName || result.placeName || null,
          address: result.fullAddress,
          locality: result.locality,
          region: result.region,
          countryCode: result.countryCode,
          properties: properties ?? null,
          loading: false,
        });
        setTempPin({
          coordinates,
          featureName: featureName || result.placeName || null,
          address: result.fullAddress,
          locality: result.locality,
          region: result.region,
          countryCode: result.countryCode,
        });
      } catch {
        if (inspectSessionRef.current !== session) return;
        setInspectSpot((prev) =>
          prev
            ? {
                ...prev,
                loading: false,
              }
            : prev,
        );
      }
    },
    [locale, mapboxToken, places],
  );

  const handleSpotHover = useCallback(
    (
      payload: {
        coordinates: Coordinates;
        featureName?: string | null;
      } | null,
    ) => {
      if (!payload || !mapboxToken) return;
      prefetchReverseGeocode({
        accessToken: mapboxToken,
        coordinates: payload.coordinates,
        language: locale,
      });
    },
    [locale, mapboxToken],
  );

  const handleBackgroundClick = useCallback(
    (payload: {
      coordinates: Coordinates;
      featureName?: string | null;
      properties?: Record<string, unknown> | null;
    }) => {
      if (Date.now() < suppressMapClickUntilRef.current) return;
      if (quickOpen && draftDirty) {
        setConfirmMove(payload);
        return;
      }
      if (quickOpen) {
        closeQuickAdd({ force: true });
      }
      if (locationPickMode) {
        setLocationPickMode(false);
        void applyPin(payload.coordinates, payload.featureName);
        return;
      }
      selectionPinnedRef.current = false;
      placeCardHoverRef.current = false;
      void inspectMapSpot(payload.coordinates, payload.featureName, payload.properties);
    },
    // closeQuickAdd is stable enough via render; inspect is the main dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [applyPin, draftDirty, inspectMapSpot, locationPickMode, quickOpen],
  );

  function handleContributeAction(action: ContributeAction) {
    if (authReady && !isAuthenticated) {
      promptAuth(
        '/',
        action === 'add-place'
          ? 'add-place'
          : action === 'suggest-edit'
            ? 'suggest-edit'
            : 'share-experience',
      );
      return;
    }
    if (action === 'add-place') {
      setShareExperienceOpen(false);
      setSuggestEditPickerOpen(false);
      setSelectedPlaceId(null);
      setInspectSpot(null);
      setViewMode('map');
      setLocationPickMode(true);
      return;
    }
    if (action === 'share-experience') {
      setLocationPickMode(false);
      setSuggestEditPickerOpen(false);
      setShareExperienceOpen(true);
      return;
    }
    if (action === 'suggest-edit') {
      setLocationPickMode(false);
      setShareExperienceOpen(false);
      setSuggestEditPickerOpen(true);
    }
  }

  useEffect(() => {
    if (!selectedPlaceId) {
      setSelectedPlacePosts([]);
      setSelectedPlacePostsLoading(false);
      setSelectedPlaceDetails(null);
      setSelectedPlaceDetailsLoading(false);
      return;
    }

    const cached = getCachedPlacePreview(selectedPlaceId);
    if (cached) {
      setSelectedPlacePosts(cached.posts);
      setSelectedPlaceDetails(cached.details);
      setSelectedPlacePostsLoading(false);
      setSelectedPlaceDetailsLoading(false);
    } else {
      setSelectedPlacePosts([]);
      setSelectedPlaceDetails(null);
      setSelectedPlacePostsLoading(true);
      setSelectedPlaceDetailsLoading(true);
    }

    let cancelled = false;
    void loadPlacePreview(selectedPlaceId)
      .then((bundle) => {
        if (cancelled) return;
        setSelectedPlacePosts(bundle.posts);
        setSelectedPlaceDetails(bundle.details);
        if (bundle.details.coverMediaUrl || bundle.details.addressLine) {
          setPlaces((prev) =>
            prev.map((place) => {
              if (place.id !== selectedPlaceId) return place;
              return {
                ...place,
                coverMediaUrl: place.coverMediaUrl ?? bundle.details.coverMediaUrl,
                addressLine: place.addressLine ?? bundle.details.addressLine,
              };
            }),
          );
        }
      })
      .catch(() => {
        /* keep cached / empty state */
      })
      .finally(() => {
        if (cancelled) return;
        setSelectedPlacePostsLoading(false);
        setSelectedPlaceDetailsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedPlaceId]);

  // Warm community-notes / attribution cache for markers currently on screen.
  useEffect(() => {
    const ids = visiblePlaces.slice(0, 16).map((place) => place.id);
    if (ids.length === 0) return;
    const timer = window.setTimeout(() => {
      prefetchPlacePreviews(ids);
    }, 120);
    return () => {
      window.clearTimeout(timer);
    };
  }, [visiblePlaces]);

  function restoreSessionDraft(session: QuickAddSessionDraft) {
    setDraft({
      name: session.name,
      categorySlug: (session.categorySlug as PlaceCategorySlug) || '',
      placeType: (session.placeType as QuickAddDraft['placeType']) || '',
      description: session.description,
      story: session.story ?? '',
      tip: session.tip ?? '',
    });
    setTempPin({
      coordinates: session.coordinates,
      featureName: session.featureName ?? null,
      address: session.addressLine ?? null,
      locality: session.locality ?? null,
      region: session.region ?? null,
      countryCode: session.countryCode ?? null,
    });
    setQuickOpen(true);
    setViewMode('map');
    mapRef.current?.flyTo(session.coordinates, 14);
  }

  // Restore an in-progress add if the user landed from the legacy /places/new route.
  useEffect(() => {
    const session = readQuickAddDraft();
    if (!session) return;
    restoreSessionDraft(session);
     
  }, []);

  // Resume pending map actions after returning from dedicated auth pages.
  useEffect(() => {
    if (!authReady || !isAuthenticated) return;
    const stored = readAuthReturn();
    if (!stored) return;
    if (stored.intent === 'add-place') {
      clearAuthReturn();
      setViewMode('map');
      setLocationPickMode(true);
      return;
    }
    if (stored.intent === 'share-experience') {
      clearAuthReturn();
      setLocationPickMode(false);
      setSuggestEditPickerOpen(false);
      setShareExperienceOpen(true);
      return;
    }
    if (stored.intent === 'suggest-edit') {
      clearAuthReturn();
      setLocationPickMode(false);
      setShareExperienceOpen(false);
      setSuggestEditPickerOpen(true);
      return;
    }
    if (stored.intent === 'continue-create') {
      clearAuthReturn();
      const session = readQuickAddDraft();
      if (session) {
        restoreSessionDraft(session);
        const preferDraft = stored.path.includes('mode=draft');
        void submitQuickAdd(preferDraft ? 'draft' : 'published', true, session);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- auth resume only
  }, [authReady, isAuthenticated]);

  useEffect(() => {
    if (!locationPickMode) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setLocationPickMode(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [locationPickMode]);

  function closeQuickAdd(options?: { force?: boolean }) {
    if (savingPlace && !options?.force) return;
    setQuickOpen(false);
    setTempPin(null);
    setDraft(emptyDraft);
    clearPhotos([]);
    setDuplicates([]);
    setConfirmMove(null);
    setSaveError(null);
    setPendingSubmitStatus(null);
    setSavingPlace(false);
    clearQuickAddDraft();
  }

  function closeInspectSpot() {
    inspectSessionRef.current += 1;
    suppressMapClickUntilRef.current = Date.now() + 450;
    setInspectSpot(null);
    // Always drop the temp map pin when dismissing the spot card (X / close).
    setTempPin(null);
  }

  function buildSessionDraft(pin = tempPin): QuickAddSessionDraft | null {
    if (!pin || !draft.categorySlug || !draft.placeType) return null;
    return {
      name: draft.name.trim(),
      categorySlug: draft.categorySlug,
      placeType: draft.placeType,
      description: draft.description.trim(),
      story: draft.story.trim(),
      tip: draft.tip.trim(),
      coordinates: pin.coordinates,
      addressLine: pin.address ?? null,
      locality: pin.locality ?? null,
      region: pin.region ?? null,
      countryCode: pin.countryCode ?? null,
      featureName: pin.featureName ?? null,
    };
  }

  async function submitQuickAdd(
    status: 'draft' | 'published',
    skipDuplicateCheck = false,
    sessionOverride?: QuickAddSessionDraft,
  ) {
    const session = sessionOverride ?? buildSessionDraft();
    if (!session) return;

    if (!skipDuplicateCheck) {
      const nearby = await findNearbyDuplicatesRemote(session.name, session.coordinates, {
        fallbackPlaces: places,
      });
      if (nearby.length > 0) {
        setPendingSubmitStatus(status);
        setDuplicates(nearby);
        return;
      }
    }

    persistQuickAddDraft(session);
    setPendingSubmitStatus(status);
    setSaveError(null);

    if (!isAuthenticated) {
      promptAuth(status === 'draft' ? '/?mode=draft' : '/', 'continue-create');
      return;
    }

    setSavingPlace(true);
    try {
      const result = await createPlaceFromDraft(session, status, {
        photoFiles: photos.map((photo) => photo.file),
      });
      if (!result.ok) {
        if (result.code === 'unauthenticated') {
          promptAuth(status === 'draft' ? '/?mode=draft' : '/', 'continue-create');
          return;
        }
        if (result.code === 'upload') {
          setSaveError(t('places:photoUploadFailed'));
          return;
        }
        if (result.code === 'permission') {
          setSaveError(t('places:publishPermissionDenied'));
          return;
        }
        if (result.code === 'profile') {
          setSaveError(t('places:publishProfileMissing'));
          return;
        }
        setSaveError(t('places:publishFailed'));
        return;
      }

      pushToast({
        tone: 'success',
        title: status === 'draft' ? t('places:draftSaved') : t('places:published'),
        ...(status === 'draft' ? { description: t('places:draftSavedHint') } : {}),
      });

      const created: PlaceSummary = {
        id: result.id,
        slug: result.slug,
        name: session.name,
        coordinates: session.coordinates,
        locality: session.locality ?? null,
        region: session.region ?? null,
        countryCode: session.countryCode ?? null,
        status: result.status,
        primaryCategorySlug: session.categorySlug,
        coverMediaUrl: result.coverMediaUrl,
      };
      setPlaces((prev) => {
        if (prev.some((place) => place.id === created.id)) return prev;
        return [created, ...prev];
      });
      setSelectedPlaceId(result.id);
      mapRef.current?.flyTo(session.coordinates, 14);
      closeQuickAdd({ force: true });
    } finally {
      setSavingPlace(false);
    }
  }

  function selectSearchHit(hit: SearchHit) {
    setSearchQuery(hit.name);
    setSearchHits([]);
    if (locationPickMode && hit.coordinates) {
      setLocationPickMode(false);
      setViewMode('map');
      mapRef.current?.flyTo(hit.coordinates, 14);
      void applyPin(hit.coordinates, hit.name);
      return;
    }
    if (hit.source === 'community' && hit.slug) {
      router.push(`/places/${hit.slug}`);
      return;
    }
    if (hit.coordinates) {
      mapRef.current?.flyTo(hit.coordinates, 12);
      setViewMode('map');
    }
  }

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[var(--color-canvas)]">
      <AppNavbar
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        onSearchSubmit={() => {
          const hit = searchHits[0];
          if (hit) {
            selectSearchHit(hit);
            return;
          }
          if (visiblePlaces[0]) {
            mapRef.current?.flyTo(visiblePlaces[0].coordinates, 13);
            setSelectedPlaceId(visiblePlaces[0].id);
          }
        }}
        searchHits={searchHits}
        onSelectSearchHit={selectSearchHit}
        onContributeAction={handleContributeAction}
      />

      <AuthRequiredDialog
        open={Boolean(authPrompt)}
        onOpenChange={(open) => {
          if (!open) setAuthPrompt(null);
        }}
        title={
          authPrompt?.intent === 'add-place'
            ? t('auth:signInToAddPlaceTitle')
            : t('auth:signInToContinueTitle')
        }
        description={
          authPrompt?.intent === 'add-place'
            ? t('auth:signInToAddPlaceBody')
            : t('auth:signInToContinueBody')
        }
        onSignIn={() => goAuthFromPrompt('sign-in')}
        onCreateAccount={() => goAuthFromPrompt('sign-up')}
      />

      <ContributePlacePicker
        open={shareExperienceOpen}
        onOpenChange={setShareExperienceOpen}
        targetHash="#contribute"
        title={t('navigation:contributeShareExperience')}
        description={t('navigation:contributeShareExperiencePickerBody')}
      />

      <ContributePlacePicker
        open={suggestEditPickerOpen}
        onOpenChange={setSuggestEditPickerOpen}
        title={t('navigation:contributeSuggestEdit')}
        description={t('navigation:contributeSuggestEditPickerBody')}
        onSelectPlace={async (hit) => {
          const editable = await loadEditablePlace(hit.id);
          if (!editable) {
            pushToast({ tone: 'error', title: t('places:suggestEditFailed') });
            return;
          }
          // Owners edit directly — don't open the community suggestion form.
          if (user?.id) {
            const { createClient } = await import('@/lib/supabase/client');
            const supabase = createClient();
            const { data: owned } = await supabase
              .from('places')
              .select('created_by')
              .eq('id', hit.id)
              .maybeSingle();
            if (owned?.created_by === user.id) {
              pushToast({ tone: 'error', title: t('places:suggestEditOwnerBlocked') });
              return;
            }
          }
          setSuggestEditTarget({
            placeId: editable.id,
            name: editable.name,
            description: editable.description,
            addressLine: editable.addressLine,
            locality: editable.locality,
            region: editable.region,
            countryCode: editable.countryCode,
          });
        }}
      />

      {suggestEditTarget ? (
        <SuggestEditDialog
          open
          onOpenChange={(open) => {
            if (!open) setSuggestEditTarget(null);
          }}
          placeId={suggestEditTarget.placeId}
          initial={{
            name: suggestEditTarget.name,
            description: suggestEditTarget.description,
            addressLine: suggestEditTarget.addressLine,
            locality: suggestEditTarget.locality,
            region: suggestEditTarget.region,
            countryCode: suggestEditTarget.countryCode,
          }}
          onSubmitted={() => {
            setSuggestEditTarget(null);
            pushToast({ tone: 'success', title: t('places:suggestEditSubmitted') });
          }}
        />
      ) : null}

      {viewMode === 'list' ? (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <DiscoveryListView
            initialQuery={searchQuery}
            onSwitchToMap={() => setDiscoveryView('map')}
          />
        </div>
      ) : null}

      <div
        className={cn('relative min-h-0 flex-1', viewMode === 'list' && 'hidden')}
        aria-hidden={viewMode === 'list'}
      >
        <DiscoveryToolbar
          activeCategories={activeCategories}
          onToggleCategory={(slug) => {
            setActiveCategories((prev) =>
              prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
            );
          }}
          onClearCategories={() => setActiveCategories([])}
          onSetCategories={setActiveCategories}
          advancedFilters={advancedFilters}
          onAdvancedFiltersChange={setAdvancedFilters}
        />

        {collectionFilter ? (
          <div className={cn(MAP_OVERLAY.banner, 'top-16 md:top-[4.5rem]')}>
            <CollectionMapPanel
              name={collectionFilter.name}
              places={collectionFilter.places}
              highlightedPlaceId={collectionHoverPlaceId}
              routePending={collectionRoutePending}
              routeSegmentCount={collectionRouteSegments.length}
              onHighlightPlace={setCollectionHoverPlaceId}
              onLocatePlace={(placeId) => {
                const place = collectionFilter.places.find((item) => item.id === placeId);
                if (!place) return;
                setCollectionHoverPlaceId(placeId);
                mapRef.current?.flyTo(place.coordinates, {
                  zoom: Math.max(mapRef.current.getZoom() ?? 12, 14),
                  duration: 700,
                  padding: { top: 120, bottom: 140, left: 56, right: 56 },
                });
              }}
              onSelectPlace={(placeId) => {
                selectionPinnedRef.current = true;
                setSelectedPlaceId(placeId);
                setCollectionHoverPlaceId(placeId);
                const place = collectionFilter.places.find((item) => item.id === placeId);
                if (place) {
                  mapRef.current?.flyTo(place.coordinates, {
                    zoom: Math.max(mapRef.current.getZoom() ?? 12, 14),
                    duration: 700,
                    padding: { top: 120, bottom: 140, left: 56, right: 56 },
                  });
                }
              }}
              onRedrawRoute={redrawCollectionRoutes}
              onClear={() => {
                setCollectionFilter(null);
                setCollectionRouteSegments([]);
                setCollectionHoverPlaceId(null);
              }}
            />
          </div>
        ) : null}

        <div className="absolute inset-0">
          <DiscoveryMap
            ref={mapRef}
            accessToken={mapboxToken}
            styleId={styleId}
            projection={projection}
            markers={markers}
            selectedMarkerId={selectedPlaceId ?? focusInjectPlace?.id ?? null}
            highlightedMarkerId={collectionFilter ? collectionHoverPlaceId : null}
            disableClustering={Boolean(collectionFilter)}
            temporaryPin={tempPin?.coordinates ?? null}
            routeSegments={collectionRouteSegments}
            onViewportChange={loadViewport}
            onCameraMove={syncCardAnchor}
            onBackgroundClick={handleBackgroundClick}
            onSpotHover={handleSpotHover}
            onMarkerClick={(id) => {
              // Pin on click/tap so touch devices don't lose the preview to hover-leave noise.
              selectionPinnedRef.current = true;
              placeCardHoverRef.current = true;
              setInspectSpot(null);
              setTempPin(null);
              setSelectedPlaceId(id);
              setQuickOpen(false);
            }}
            onMarkerHover={(id) => {
              if (quickOpen) return;
              if (selectionPinnedRef.current) return;
              // Touch / coarse pointers: selection is click-driven only.
              if (
                typeof window !== 'undefined' &&
                window.matchMedia('(hover: none)').matches
              ) {
                return;
              }
              if (placeHoverClearTimerRef.current != null) {
                window.clearTimeout(placeHoverClearTimerRef.current);
                placeHoverClearTimerRef.current = null;
              }
              if (id) {
                setInspectSpot(null);
                setTempPin(null);
                setSelectedPlaceId(id);
                return;
              }
              // Delay clear so the pointer can move from the pin onto the card.
              placeHoverClearTimerRef.current = window.setTimeout(() => {
                placeHoverClearTimerRef.current = null;
                if (!placeCardHoverRef.current && !selectionPinnedRef.current) {
                  setSelectedPlaceId(null);
                }
              }, 220);
            }}
          />
        </div>

        <MapControls
          styleId={styleId}
          onStyleChange={handleStyleChange}
          projection={projection}
          onProjectionChange={setProjection}
          onZoomIn={() => mapRef.current?.zoomIn()}
          onZoomOut={() => mapRef.current?.zoomOut()}
          onResetNorth={() => mapRef.current?.resetNorth()}
          onLocate={() => {
            if (viewMode !== 'map') setViewMode('map');
            if (locatePendingRef.current) return;
            locatePendingRef.current = true;
            void mapRef.current
              ?.locateUser()
              .catch((err) => {
                pushToast(locateErrorToast(err, t));
              })
              .finally(() => {
                locatePendingRef.current = false;
              });
          }}
          viewMode={viewMode}
          onViewModeChange={setDiscoveryView}
        />

        <>
            {locationPickMode ? (
              <ContributePickBanner onCancel={() => setLocationPickMode(false)} />
            ) : null}
            {!quickOpen && !selectedPlace && !inspectSpot && !locationPickMode ? (
              <IntroBanner />
            ) : null}
            {selectedPlace && !quickOpen ? (
              <PlacePreviewCard
                place={selectedPlace}
                anchor={cardAnchor}
                details={selectedPlaceDetails}
                detailsLoading={selectedPlaceDetailsLoading}
                posts={selectedPlacePosts}
                postsLoading={selectedPlacePostsLoading}
                onPointerEnter={() => {
                  placeCardHoverRef.current = true;
                  if (placeHoverClearTimerRef.current != null) {
                    window.clearTimeout(placeHoverClearTimerRef.current);
                    placeHoverClearTimerRef.current = null;
                  }
                }}
                onPointerLeave={() => {
                  placeCardHoverRef.current = false;
                  if (selectionPinnedRef.current) return;
                  if (
                    typeof window !== 'undefined' &&
                    window.matchMedia('(hover: none)').matches
                  ) {
                    return;
                  }
                  setSelectedPlaceId(null);
                }}
                onClose={() => {
                  selectionPinnedRef.current = false;
                  placeCardHoverRef.current = false;
                  setSelectedPlaceId(null);
                  setSelectedPlacePosts([]);
                  setSelectedPlaceDetails(null);
                }}
                onLikeChange={(liked, count) => {
                  setSelectedPlaceDetails((prev) =>
                    prev
                      ? { ...prev, likedByMe: liked, likeCount: count }
                      : prev,
                  );
                  patchCachedPlacePreview(selectedPlace.id, {
                    likedByMe: liked,
                    likeCount: count,
                  });
                }}
                onSaveChange={(saved) => {
                  setSelectedPlaceDetails((prev) =>
                    prev ? { ...prev, savedByMe: saved } : prev,
                  );
                  patchCachedPlacePreview(selectedPlace.id, { savedByMe: saved });
                }}
                onDeleted={() => {
                  const id = selectedPlace.id;
                  selectionPinnedRef.current = false;
                  placeCardHoverRef.current = false;
                  setSelectedPlaceId(null);
                  setSelectedPlacePosts([]);
                  setSelectedPlaceDetails(null);
                  setPlaces((prev) => prev.filter((place) => place.id !== id));
                }}
              />
            ) : null}
            {inspectSpot && !quickOpen && !selectedPlace ? (
              <MapSpotCard
                spot={inspectSpot}
                anchor={cardAnchor}
                styleId={styleId}
                onClose={closeInspectSpot}
                onAddPlace={() => {
                  void applyPin(inspectSpot.coordinates, inspectSpot.featureName, {
                    featureName: inspectSpot.featureName,
                    address: inspectSpot.address,
                    locality: inspectSpot.locality,
                    region: inspectSpot.region,
                    countryCode: inspectSpot.countryCode,
                  });
                }}
              />
            ) : null}
            <QuickAddPanel
              open={quickOpen}
              pin={tempPin}
              draft={draft}
              photos={photos}
              geocodePending={geocodePending}
              saving={savingPlace}
              error={saveError}
              onDraftChange={(next) => {
                setSaveError(null);
                setDraft(next);
              }}
              onPhotosChange={setPhotos}
              onClose={() => closeQuickAdd()}
              onPublish={() => void submitQuickAdd('published')}
              onSaveDraft={() => void submitQuickAdd('draft')}
            />
        </>

        {confirmMove ? (
          <div className="absolute inset-0 z-[70] flex items-center justify-center bg-black/30 p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="confirm-move-title"
              className="w-full max-w-sm rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-medium)]"
            >
              <h3
                id="confirm-move-title"
                className="text-base font-semibold text-[var(--color-ink)]"
              >
                {t('places:confirmMoveTitle')}
              </h3>
              <p className="mt-2 text-sm text-[var(--color-body)]">{t('places:confirmMoveBody')}</p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  className="h-10 flex-1 cursor-pointer rounded-[var(--radius-sm)] border border-[var(--color-border)] text-sm font-semibold"
                  onClick={() => setConfirmMove(null)}
                >
                  {t('places:keepEditing')}
                </button>
                <button
                  type="button"
                  className="h-10 flex-1 cursor-pointer rounded-[var(--radius-sm)] bg-[var(--color-primary)] text-sm font-semibold text-[var(--color-on-primary)]"
                  onClick={() => {
                    const next = confirmMove;
                    setConfirmMove(null);
                    void applyPin(next.coordinates, next.featureName);
                  }}
                >
                  {t('places:movePin')}
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {duplicates.length > 0 ? (
          <div className="absolute inset-0 z-[70] flex items-center justify-center bg-black/30 p-4">
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-sm rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-medium)]"
            >
              <h3 className="text-base font-semibold text-[var(--color-ink)]">
                {t('places:similarNearby')}
              </h3>
              <ul className="mt-3 space-y-2">
                {duplicates.map((place) => (
                  <li key={place.id}>
                    <button
                      type="button"
                      className="w-full cursor-pointer rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 py-2 text-left text-sm hover:bg-[var(--color-surface-soft)]"
                      onClick={() => {
                        setDuplicates([]);
                        setQuickOpen(false);
                        setSelectedPlaceId(place.id);
                        mapRef.current?.flyTo(place.coordinates, 14);
                      }}
                    >
                      {place.name}
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                className="mt-4 h-10 w-full cursor-pointer rounded-[var(--radius-sm)] bg-[var(--color-primary)] text-sm font-semibold text-[var(--color-on-primary)]"
                onClick={() => {
                  setDuplicates([]);
                  void submitQuickAdd(pendingSubmitStatus ?? 'published', true);
                }}
              >
                {t('common:continue')}
              </button>
            </div>
          </div>
        ) : null}
      </div>

    </div>
  );
}
