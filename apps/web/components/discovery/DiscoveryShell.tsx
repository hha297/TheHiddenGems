'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { reverseGeocode, suggestPlaces } from '@hiddengems/api/mapbox';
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
import { AppNavbar } from '@/components/layout/AppNavbar';
import type { SearchHit } from '@/components/layout/SearchField';
import { IntroBanner } from '@/components/maps/IntroBanner';
import {
  DiscoveryToolbar,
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
import { LocateUserError } from '@/lib/map-interactions';
import {
  clearQuickAddDraft,
  createPlaceFromDraft,
  fetchPlacePosts,
  fetchPlacePreviewDetails,
  fetchPlacesInViewport,
  filterPlaces,
  findNearbyDuplicates,
  findNearestPlace,
  persistQuickAddDraft,
  readQuickAddDraft,
  type PlacePostPreview,
  type PlacePreviewDetails,
  type QuickAddSessionDraft,
} from '@/lib/places';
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
  description: '',
  story: '',
  tip: '',
};

const emptyAdvanced: AdvancedDiscoveryFilters = {
  requireLocality: false,
  countryCodes: [],
};

type DiscoveryShellProps = {
  mapboxToken: string;
};

export function DiscoveryShell({ mapboxToken }: DiscoveryShellProps) {
  const router = useRouter();
  const { locale } = useAppChrome();
  const { isAuthenticated, ready: authReady } = useAuth();
  const { pushToast } = useToast();
  const { t } = useTranslation(['places', 'common', 'map', 'auth', 'forms']);
  const mapRef = useRef<DiscoveryMapHandle>(null);
  const locatePendingRef = useRef(false);
  const placeCardHoverRef = useRef(false);
  const placeHoverClearTimerRef = useRef<number | null>(null);

  const [authPrompt, setAuthPrompt] = useState<null | {
    path: string;
    intent: 'add-place' | 'continue-create';
  }>(null);

  function promptAuth(path: string, intent: 'add-place' | 'continue-create') {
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

  const [styleId, setStyleId] = useState<MapStyleId>('standard');
  const [projection, setProjection] = useState<MapProjectionMode>('globe');
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategories, setActiveCategories] = useState<PlaceCategorySlug[]>([]);
  const [advancedFilters, setAdvancedFilters] =
    useState<AdvancedDiscoveryFilters>(emptyAdvanced);
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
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

  const availableCountryCodes = useMemo(() => {
    const codes = new Set<string>();
    for (const place of places) {
      if (place.countryCode) codes.add(place.countryCode.toUpperCase());
    }
    return Array.from(codes).sort();
  }, [places]);

  const visiblePlaces = useMemo(
    () =>
      filterPlaces(places, {
        categories: activeCategories,
        query: searchQuery,
        requireLocality: advancedFilters.requireLocality,
        countryCodes: advancedFilters.countryCodes,
      }),
    [places, activeCategories, searchQuery, advancedFilters],
  );

  const markers: MapMarker[] = useMemo(
    () =>
      visiblePlaces.map((place) => ({
        id: place.id,
        coordinates: place.coordinates,
        label: place.name,
        categorySlug: place.primaryCategorySlug,
        selected: place.id === selectedPlaceId,
      })),
    [visiblePlaces, selectedPlaceId],
  );

  const loadViewport = useCallback(async (viewport: MapViewport) => {
    const next = await fetchPlacesInViewport(viewport.bounds);
    setPlaces(next);
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchHits([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const suggestions = await suggestPlaces({
            config: { accessToken: mapboxToken },
            query: searchQuery,
            language: locale,
            limit: 6,
            signal: controller.signal,
          });
          setSearchHits(
            suggestions.map((item) => ({
              id: item.mapboxId,
              name: item.name,
              subtitle: item.fullAddress,
              coordinates: item.coordinates,
            })),
          );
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
        const result = await reverseGeocode({
          config: { accessToken: mapboxToken },
          coordinates,
          language: locale,
        });
        setTempPin((prev) =>
          prev
            ? {
                ...prev,
                // Keep map hit-label only as a soft fallback; fullAddress drives Selected location.
                featureName: result.placeName || prev.featureName || null,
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
    async (coordinates: Coordinates, featureName?: string | null) => {
      const nearest = findNearestPlace(places, coordinates);
      if (nearest) {
        setInspectSpot(null);
        setTempPin(null);
        setSelectedPlaceId(nearest.id);
        return;
      }

      setSelectedPlaceId(null);
      setInspectSpot({
        coordinates,
        featureName: featureName ?? null,
        loading: true,
      });
      setTempPin({
        coordinates,
        featureName: featureName ?? null,
      });

      try {
        const result = await reverseGeocode({
          config: { accessToken: mapboxToken },
          coordinates,
          language: locale,
        });
        setInspectSpot({
          coordinates,
          featureName: featureName || result.placeName || null,
          address: result.fullAddress,
          locality: result.locality,
          region: result.region,
          countryCode: result.countryCode,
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

  const handleBackgroundClick = useCallback(
    (payload: { coordinates: Coordinates; featureName?: string | null }) => {
      if (quickOpen && draftDirty) {
        setConfirmMove(payload);
        return;
      }
      if (quickOpen) {
        closeQuickAdd({ force: true });
      }
      void inspectMapSpot(payload.coordinates, payload.featureName);
    },
    // closeQuickAdd is stable enough via render; inspect is the main dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draftDirty, inspectMapSpot, quickOpen],
  );

  useEffect(() => {
    if (!selectedPlaceId) {
      setSelectedPlacePosts([]);
      setSelectedPlacePostsLoading(false);
      setSelectedPlaceDetails(null);
      setSelectedPlaceDetailsLoading(false);
      return;
    }
    let cancelled = false;
    setSelectedPlacePostsLoading(true);
    setSelectedPlaceDetailsLoading(true);

    void Promise.all([
      fetchPlacePosts(selectedPlaceId),
      fetchPlacePreviewDetails(selectedPlaceId),
    ])
      .then(([posts, details]) => {
        if (cancelled) return;
        setSelectedPlacePosts(posts);
        setSelectedPlaceDetails(details);
        if (details.coverMediaUrl) {
          setPlaces((prev) =>
            prev.map((place) =>
              place.id === selectedPlaceId && !place.coverMediaUrl
                ? { ...place, coverMediaUrl: details.coverMediaUrl }
                : place,
            ),
          );
        }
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

  function restoreSessionDraft(session: QuickAddSessionDraft) {
    setDraft({
      name: session.name,
      categorySlug: (session.categorySlug as PlaceCategorySlug) || '',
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot hydrate on mount
  }, []);

  // Resume pending map actions after returning from dedicated auth pages.
  useEffect(() => {
    if (!authReady || !isAuthenticated) return;
    const stored = readAuthReturn();
    if (!stored) return;
    if (stored.intent === 'add-place') {
      clearAuthReturn();
      const center = mapRef.current?.getCenter();
      if (center) void applyPin(center, null);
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
    setInspectSpot(null);
    if (!quickOpen) setTempPin(null);
  }

  function buildSessionDraft(pin = tempPin): QuickAddSessionDraft | null {
    if (!pin || !draft.categorySlug) return null;
    return {
      name: draft.name.trim(),
      categorySlug: draft.categorySlug,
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
      const nearby = findNearbyDuplicates(places, session.name, session.coordinates);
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
      });

      const created: PlaceSummary = {
        id: result.id,
        slug: result.slug,
        name: session.name,
        coordinates: session.coordinates,
        locality: session.locality ?? null,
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
    if (hit.coordinates) {
      mapRef.current?.flyTo(hit.coordinates, 12);
      setViewMode('map');
    }
    setSearchQuery(hit.name);
    setSearchHits([]);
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
        onAddPlace={() => {
          if (authReady && !isAuthenticated) {
            promptAuth('/', 'add-place');
            return;
          }
          const center = mapRef.current?.getCenter();
          if (center) void applyPin(center, null);
          else setQuickOpen(true);
        }}
      />

      <AuthRequiredDialog
        open={Boolean(authPrompt)}
        onOpenChange={(open) => {
          if (!open) setAuthPrompt(null);
        }}
        title={
          authPrompt?.intent === 'continue-create'
            ? t('auth:signInToContinueTitle')
            : t('auth:signInToAddPlaceTitle')
        }
        description={
          authPrompt?.intent === 'continue-create'
            ? t('auth:signInToContinueBody')
            : t('auth:signInToAddPlaceBody')
        }
        onSignIn={() => goAuthFromPrompt('sign-in')}
        onCreateAccount={() => goAuthFromPrompt('sign-up')}
      />

      <div className="relative min-h-0 flex-1">
        <DiscoveryToolbar
          activeCategories={activeCategories}
          onToggleCategory={(slug) => {
            setActiveCategories((prev) =>
              prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
            );
          }}
          onClearCategories={() => setActiveCategories([])}
          advancedFilters={advancedFilters}
          onAdvancedFiltersChange={setAdvancedFilters}
          availableCountryCodes={availableCountryCodes}
        />

        {/* Keep map mounted across list/map toggle to avoid globe remount races. */}
        <div
          className={cn(
            'absolute inset-0',
            viewMode !== 'map' && 'invisible pointer-events-none',
          )}
          aria-hidden={viewMode !== 'map'}
        >
          <DiscoveryMap
            ref={mapRef}
            accessToken={mapboxToken}
            styleId={styleId}
            projection={projection}
            markers={markers}
            selectedMarkerId={selectedPlaceId}
            temporaryPin={tempPin?.coordinates ?? null}
            onViewportChange={loadViewport}
            onCameraMove={syncCardAnchor}
            onBackgroundClick={handleBackgroundClick}
            onMarkerClick={(id) => {
              setInspectSpot(null);
              setTempPin(null);
              setSelectedPlaceId(id);
              setQuickOpen(false);
            }}
            onMarkerHover={(id) => {
              if (quickOpen) return;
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
                if (!placeCardHoverRef.current) {
                  setSelectedPlaceId(null);
                }
              }, 220);
            }}
          />
        </div>

        <MapControls
          styleId={styleId}
          onStyleChange={setStyleId}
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
          onViewModeChange={setViewMode}
        />

        {viewMode === 'map' ? (
          <>
            {!quickOpen && !selectedPlace && !inspectSpot ? <IntroBanner /> : null}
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
                  setSelectedPlaceId(null);
                }}
                onClose={() => {
                  placeCardHoverRef.current = false;
                  setSelectedPlaceId(null);
                  setSelectedPlacePosts([]);
                  setSelectedPlaceDetails(null);
                }}
              />
            ) : null}
            {inspectSpot && !quickOpen && !selectedPlace ? (
              <MapSpotCard
                spot={inspectSpot}
                anchor={cardAnchor}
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
        ) : (
          <div className="absolute inset-0 z-[20] overflow-auto bg-[var(--color-canvas)] p-4 pt-16 md:p-6 md:pt-16">
            <div className="mx-auto grid max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visiblePlaces.length === 0 ? (
                <p className="col-span-full text-sm text-[var(--color-muted)]">
                  {t('places:noPlacesInView')}
                </p>
              ) : (
                visiblePlaces.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => {
                      setViewMode('map');
                      setSelectedPlaceId(place.id);
                      mapRef.current?.flyTo(place.coordinates, 13);
                    }}
                    className="cursor-pointer rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-left shadow-[var(--shadow-low)] transition hover:border-[var(--color-border-strong)]"
                  >
                    <h3 className="font-semibold text-[var(--color-ink)]">{place.name}</h3>
                    <p className="mt-1 text-sm text-[var(--color-muted)]">
                      {[place.locality, place.countryCode].filter(Boolean).join(', ') || '—'}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        )}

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
