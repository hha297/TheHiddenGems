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
import { AuthDialog } from '@/components/auth/AuthDialog';
import { AppNavbar } from '@/components/layout/AppNavbar';
import type { SearchHit } from '@/components/layout/SearchField';
import { IntroBanner } from '@/components/maps/IntroBanner';
import {
  DiscoveryToolbar,
  type AdvancedDiscoveryFilters,
} from '@/components/maps/DiscoveryToolbar';
import { MapControls } from '@/components/maps/MapControls';
import { PlacePreviewCard } from '@/components/maps/PlacePreviewCard';
import { QuickAddPanel, type QuickAddDraft } from '@/components/maps/QuickAddPanel';
import type { DiscoveryMapHandle } from '@/components/maps/DiscoveryMap';
import { persistAuthReturn, useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { useToast } from '@/components/ui/toast';
import { LocateUserError } from '@/lib/map-interactions';
import {
  fetchPlacesInViewport,
  filterPlaces,
  findNearbyDuplicates,
  persistQuickAddDraft,
} from '@/lib/places';

function locateErrorToast(
  err: unknown,
  t: (key: string) => string,
): { tone: 'error'; title: string; description?: string } {
  if (err instanceof LocateUserError) {
    switch (err.code) {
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
  return { tone: 'error', title: t('map:locationUnknownError') };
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
  const { t } = useTranslation(['places', 'common', 'map']);
  const mapRef = useRef<DiscoveryMapHandle>(null);
  const [authOpen, setAuthOpen] = useState(false);

  const [styleId, setStyleId] = useState<MapStyleId>('standard');
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategories, setActiveCategories] = useState<PlaceCategorySlug[]>([]);
  const [advancedFilters, setAdvancedFilters] =
    useState<AdvancedDiscoveryFilters>(emptyAdvanced);
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [tempPin, setTempPin] = useState<TemporaryMapPin | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [draft, setDraft] = useState<QuickAddDraft>(emptyDraft);
  const [geocodePending, setGeocodePending] = useState(false);
  const [confirmMove, setConfirmMove] = useState<null | {
    coordinates: Coordinates;
    featureName?: string | null;
  }>(null);
  const [searchHits, setSearchHits] = useState<SearchHit[]>([]);
  const [duplicates, setDuplicates] = useState<PlaceSummary[]>([]);
  const draftDirty =
    draft.name.trim().length > 0 ||
    draft.description.trim().length > 0 ||
    Boolean(draft.categorySlug);

  const selectedPlace = useMemo(
    () => places.find((place) => place.id === selectedPlaceId) ?? null,
    [places, selectedPlaceId],
  );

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
    async (coordinates: Coordinates, featureName?: string | null) => {
      setSelectedPlaceId(null);
      setQuickOpen(true);
      setTempPin({
        coordinates,
        featureName: featureName ?? null,
      });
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
                featureName: prev.featureName || result.placeName,
                address: result.fullAddress,
                locality: result.locality,
                region: result.region,
                countryCode: result.countryCode,
              }
            : prev,
        );
        if (!draft.name && (featureName || result.placeName)) {
          setDraft((prev) => ({
            ...prev,
            name: prev.name || featureName || result.placeName || '',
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

  const handleBackgroundClick = useCallback(
    (payload: { coordinates: Coordinates; featureName?: string | null }) => {
      if (quickOpen && draftDirty) {
        setConfirmMove(payload);
        return;
      }
      void applyPin(payload.coordinates, payload.featureName);
    },
    [applyPin, draftDirty, quickOpen],
  );

  function closeQuickAdd() {
    setQuickOpen(false);
    setTempPin(null);
    setDraft(emptyDraft);
    setDuplicates([]);
    setConfirmMove(null);
  }

  function handoffToFullCreate(status: 'draft' | 'continue', skipDuplicateCheck = false) {
    if (!tempPin || !draft.categorySlug) return;
    if (!skipDuplicateCheck) {
      const nearby = findNearbyDuplicates(places, draft.name, tempPin.coordinates);
      if (nearby.length > 0) {
        setDuplicates(nearby);
        return;
      }
    }
    persistQuickAddDraft({
      name: draft.name.trim(),
      categorySlug: draft.categorySlug,
      description: draft.description.trim(),
      coordinates: tempPin.coordinates,
      addressLine: tempPin.address ?? null,
      locality: tempPin.locality ?? null,
      region: tempPin.region ?? null,
      countryCode: tempPin.countryCode ?? null,
      featureName: tempPin.featureName ?? null,
    });

    if (!isAuthenticated) {
      persistAuthReturn({
        path: status === 'draft' ? '/places/new?mode=draft' : '/places/new',
        intent: 'continue-create',
      });
      setAuthOpen(true);
      return;
    }

    router.push(status === 'draft' ? '/places/new?mode=draft' : '/places/new');
  }

  function resumeAfterAuth() {
    const center = mapRef.current?.getCenter();
    if (center) void applyPin(center, null);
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
            persistAuthReturn({
              path: '/',
              intent: 'add-place',
            });
            setAuthOpen(true);
            return;
          }
          const center = mapRef.current?.getCenter();
          if (center) void applyPin(center, null);
          else setQuickOpen(true);
        }}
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

        {viewMode === 'map' ? (
          <>
            <DiscoveryMap
              ref={mapRef}
              accessToken={mapboxToken}
              styleId={styleId}
              markers={markers}
              selectedMarkerId={selectedPlaceId}
              temporaryPin={tempPin?.coordinates ?? null}
              onViewportChange={loadViewport}
              onBackgroundClick={handleBackgroundClick}
              onMarkerClick={(id) => {
                setSelectedPlaceId(id);
                setQuickOpen(false);
              }}
            />
            <MapControls
              styleId={styleId}
              onStyleChange={setStyleId}
              onZoomIn={() => mapRef.current?.zoomIn()}
              onZoomOut={() => mapRef.current?.zoomOut()}
              onResetNorth={() => mapRef.current?.resetNorth()}
              onLocate={() => {
                void mapRef.current?.locateUser().catch((err) => {
                  pushToast(locateErrorToast(err, t));
                });
              }}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />
            {!quickOpen && !selectedPlace ? <IntroBanner /> : null}
            {selectedPlace && !quickOpen ? (
              <PlacePreviewCard place={selectedPlace} onClose={() => setSelectedPlaceId(null)} />
            ) : null}
            <QuickAddPanel
              open={quickOpen}
              pin={tempPin}
              draft={draft}
              geocodePending={geocodePending}
              onDraftChange={setDraft}
              onClose={closeQuickAdd}
              onRemovePin={closeQuickAdd}
              onContinue={() => handoffToFullCreate('continue')}
              onSaveDraft={() => handoffToFullCreate('draft')}
            />
          </>
        ) : (
          <>
            <div className="h-full overflow-auto p-4 pt-16 md:p-6 md:pt-16">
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
            <MapControls
              styleId={styleId}
              onStyleChange={setStyleId}
              onZoomIn={() => mapRef.current?.zoomIn()}
              onZoomOut={() => mapRef.current?.zoomOut()}
              onResetNorth={() => mapRef.current?.resetNorth()}
              onLocate={() => {
                void mapRef.current?.locateUser().catch((err) => {
                  pushToast(locateErrorToast(err, t));
                });
              }}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />
          </>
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
                  handoffToFullCreate('continue', true);
                }}
              >
                {t('common:continue')}
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <AuthDialog
        open={authOpen}
        onOpenChange={setAuthOpen}
        onSuccess={() => {
          const intent = window.sessionStorage.getItem('hiddengems.authReturn');
          let parsed: { path?: string; intent?: string } | null = null;
          try {
            parsed = intent ? (JSON.parse(intent) as { path?: string; intent?: string }) : null;
          } catch {
            parsed = null;
          }
          if (parsed?.intent === 'continue-create' && parsed.path) {
            router.push(parsed.path);
            return;
          }
          if (parsed?.intent === 'add-place') {
            resumeAfterAuth();
          }
        }}
      />
    </div>
  );
}
