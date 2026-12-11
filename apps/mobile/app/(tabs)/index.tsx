import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SlidersHorizontal } from 'lucide-react-native';
import { reverseGeocode } from '@hiddengems/api/mapbox';
import type { PlaceCategorySlug } from '@hiddengems/categories';
import type { Coordinates, GeoBounds, MapStyleId, PlaceSummary } from '@hiddengems/types';
import { ExploreFilterSheet } from '@/components/maps/ExploreFilterSheet';
import { ExploreListView } from '@/components/maps/ExploreListView';
import { ExploreSearchOverlay } from '@/components/maps/ExploreSearchOverlay';
import {
  MapCanvas,
  type MapCameraTarget,
  type MapPressPayload,
} from '@/components/maps/MapCanvas';
import { MapSpotSheet, type MapSpotInfo } from '@/components/maps/MapSpotSheet';
import { MapStyleSheet } from '@/components/maps/MapStyleSheet';
import { PlacePreviewSheet } from '@/components/maps/PlacePreviewSheet';
import {
  ViewModeToggle,
  type ExploreViewMode,
} from '@/components/maps/ViewModeToggle';
import { FloatingControl } from '@/components/ui/FloatingControl';
import { useAppSheet } from '@/components/sheets/SheetProvider';
import { useConfirmDialog } from '@/components/feedback/ConfirmDialog';
import { useToast } from '@/components/feedback/ToastProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { useAuth } from '@/components/providers/AuthProvider';
import {
  advancedFiltersActive,
  EMPTY_ADVANCED_FILTERS,
  filterPlaces,
  type AdvancedMapFilters,
} from '@/lib/filter-places';
import { readMapStylePreference, writeMapStylePreference } from '@/lib/map-preferences';
import { fetchPlacesInViewport } from '@/lib/places-viewport';
import { locateUser } from '@/lib/user-location';
import { getMapboxToken } from '@/lib/env';
import { theme } from '@/constants/theme';

/** Seeded local places cluster (Vantaa / Myyrmäki) — used when GPS is unavailable. */
const FALLBACK_MAP = { longitude: 24.86, latitude: 60.27, zoom: 12 } as const;

/**
 * Bottom camera padding when opening place preview.
 * Sheet snap is ~64%; use a milder inset so the pin sits just above the sheet
 * (not centered in the tiny top band, which felt too high).
 */
const PLACE_PREVIEW_PADDING_FRACTION = 0.1;

/**
 * Explore — full-bleed map, no topbar.
 * Viewport Places via `places_in_viewport_markers` + search/category filters.
 */
export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useAppChrome();
  const { t, i18n } = useTranslation(['navigation', 'places', 'common', 'categories', 'map', 'auth']);
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const { confirm } = useConfirmDialog();
  const { present, dismiss } = useAppSheet();
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [selectedCategories, setSelectedCategories] = useState<PlaceCategorySlug[]>([]);
  const [advancedFilters, setAdvancedFilters] = useState<AdvancedMapFilters>(EMPTY_ADVANCED_FILTERS);
  const [, setLoadingPlaces] = useState(false);
  const [cameraTarget, setCameraTarget] = useState<MapCameraTarget | null>({
    longitude: FALLBACK_MAP.longitude,
    latitude: FALLBACK_MAP.latitude,
    zoom: FALLBACK_MAP.zoom,
    key: 0,
  });
  const [styleId, setStyleId] = useState<MapStyleId>('standard');
  const [tempPin, setTempPin] = useState<Coordinates | null>(null);
  const [userLocationVisible, setUserLocationVisible] = useState(false);
  const [locating, setLocating] = useState(false);
  const [searchActive, setSearchActive] = useState(false);
  const [searchDismissSignal, setSearchDismissSignal] = useState(0);
  const [viewMode, setViewMode] = useState<ExploreViewMode>('map');
  const cameraKey = useRef(0);
  const requestGen = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const geocodeAbort = useRef<AbortController | null>(null);
  const didAutoLocate = useRef(false);

  useEffect(() => {
    void readMapStylePreference().then(setStyleId);
  }, []);

  /** Pan camera; pass zoom only when you intentionally change it (locate / cluster). */
  const flyTo = useCallback(
    (
      longitude: number,
      latitude: number,
      zoom?: number,
      options?: {
        duration?: number;
        /** Bottom inset so the target sits in the middle of the remaining map. */
        paddingBottom?: number;
      },
    ) => {
      cameraKey.current += 1;
      setCameraTarget({
        longitude,
        latitude,
        ...(zoom != null ? { zoom } : {}),
        ...(options?.duration != null ? { duration: options.duration } : {}),
        padding: {
          paddingTop: 0,
          paddingLeft: 0,
          paddingRight: 0,
          paddingBottom: options?.paddingBottom ?? 0,
        },
        key: cameraKey.current,
      });
    },
    [],
  );

  const visiblePlaces = useMemo(
    () =>
      filterPlaces(places, {
        categories: selectedCategories,
        requireLocality: advancedFilters.requireLocality,
        countryCode: advancedFilters.countryCode,
        region: advancedFilters.region,
        locality: advancedFilters.locality,
      }),
    [places, selectedCategories, advancedFilters],
  );

  const filterActive =
    selectedCategories.length > 0 || advancedFiltersActive(advancedFilters);

  const openPreview = useCallback(
    (place: PlaceSummary) => {
      setSelectedPlaceId(place.id);
      setTempPin(null);

      // Nudge the pin just above the sheet — same zoom.
      flyTo(place.coordinates.longitude, place.coordinates.latitude, undefined, {
        duration: 420,
        paddingBottom: Dimensions.get('window').height * PLACE_PREVIEW_PADDING_FRACTION,
      });

      present({
        id: `place-preview-${place.id}`,
        size: 'expanded',
        onDismiss: () => setSelectedPlaceId(null),
        children: (
          <PlacePreviewSheet
            place={place}
            onClose={() => {
              dismiss();
              setSelectedPlaceId(null);
            }}
            onDeleted={() => {
              setPlaces((current) => current.filter((item) => item.id !== place.id));
              dismiss();
              setSelectedPlaceId(null);
            }}
          />
        ),
      });
    },
    [dismiss, flyTo, present],
  );

  const openFilters = useCallback(() => {
    present({
      id: 'explore-filters',
      title: t('navigation:filters'),
      size: 'full',
      children: (
        <ExploreFilterSheet
          selected={selectedCategories}
          advanced={advancedFilters}
          onChangeCategories={setSelectedCategories}
          onChangeAdvanced={setAdvancedFilters}
          onDone={() => dismiss()}
        />
      ),
    });
  }, [advancedFilters, dismiss, present, selectedCategories, t]);

  const openStylePicker = useCallback(() => {
    present({
      id: 'map-styles',
      title: t('map:layers'),
      size: 'expanded',
      children: (
        <MapStyleSheet
          selected={styleId}
          onSelect={(id) => {
            setStyleId(id);
            void writeMapStylePreference(id);
            dismiss();
          }}
        />
      ),
    });
  }, [dismiss, present, styleId, t]);

  const handleLocate = useCallback(
    async (options?: { silent?: boolean }) => {
      setLocating(true);
      try {
        const result = await locateUser();
        if (!result.ok) {
          if (!options?.silent) {
            showToast(
              result.code === 'denied'
                ? t('map:locationDenied')
                : result.code === 'timeout'
                  ? t('map:locationTimeout')
                  : t('map:locationUnavailable'),
              'danger',
            );
          }
          // World zoom breaks geography RPC — land near known places instead.
          flyTo(FALLBACK_MAP.longitude, FALLBACK_MAP.latitude, FALLBACK_MAP.zoom);
          return;
        }
        setUserLocationVisible(true);
        flyTo(result.coordinates.longitude, result.coordinates.latitude, 14);
      } finally {
        setLocating(false);
      }
    },
    [flyTo, showToast, t],
  );

  useEffect(() => {
    if (didAutoLocate.current) return;
    didAutoLocate.current = true;
    void handleLocate({ silent: true });
  }, [handleLocate]);

  const handleViewModeChange = useCallback(
    (mode: ExploreViewMode) => {
      const leavingList = viewMode === 'list' && mode === 'map';
      setViewMode(mode);
      if (leavingList) {
        void handleLocate({ silent: true });
      }
    },
    [handleLocate, viewMode],
  );

  const requireSignInForAdd = useCallback(() => {
    confirm({
      title: t('auth:signInToAddPlaceTitle'),
      body: t('auth:signInToAddPlaceBody'),
      confirmLabel: t('common:signIn'),
      cancelLabel: t('auth:keepExploring'),
      onConfirm: () => {
        router.push('/(auth)/sign-in' as Href);
      },
    });
  }, [confirm, router, t]);

  const openSpotSheet = useCallback(
    (spot: MapSpotInfo, onAdd: () => void) => {
      present({
        id: 'map-spot',
        size: 'expanded',
        onDismiss: () => setTempPin(null),
        children: (
          <MapSpotSheet
            spot={spot}
            styleId={styleId}
            onClose={() => {
              dismiss();
              setTempPin(null);
            }}
            onAddPlace={onAdd}
          />
        ),
      });
    },
    [dismiss, present, styleId],
  );

  const openSpotAtCoordinates = useCallback(
    async (payload: MapPressPayload & { featureName?: string | null }) => {
      const coordinates: Coordinates = {
        longitude: payload.longitude,
        latitude: payload.latitude,
      };
      setSelectedPlaceId(null);
      setTempPin(coordinates);
      flyTo(coordinates.longitude, coordinates.latitude);

      const hitMaki =
        typeof payload.properties?.maki === 'string' ? payload.properties.maki : null;
      const hitMode =
        typeof payload.properties?.mode === 'string' ? payload.properties.mode : null;
      const hitType =
        typeof payload.properties?.type === 'string' ? payload.properties.type : null;
      const spotRef: { current: MapSpotInfo } = {
        current: {
          coordinates,
          loading: true,
          featureName: payload.featureName ?? null,
          matchedNearbyPoi: Boolean(payload.featureName),
          // Transit stops often only have `mode` (bus / rail / bicycle) — treat as maki fallback.
          poiMaki: hitMaki || hitMode,
          featureType: hitType || hitMode,
          properties: payload.properties ?? null,
        },
      };

      const goAdd = () => {
        const info = spotRef.current;
        dismiss();
        setTempPin(null);
        if (!isAuthenticated) {
          requireSignInForAdd();
          return;
        }
        const params = new URLSearchParams({
          lat: String(info.coordinates.latitude),
          lng: String(info.coordinates.longitude),
        });
        if (info.featureName) params.set('name', info.featureName);
        if (info.address) params.set('address', info.address);
        if (info.locality) params.set('locality', info.locality);
        if (info.region) params.set('region', info.region);
        if (info.countryCode) params.set('countryCode', info.countryCode);
        router.push(`/create/place?${params.toString()}` as Href);
      };

      openSpotSheet(spotRef.current, goAdd);

      const token = getMapboxToken();
      if (!token) {
        spotRef.current = { ...spotRef.current, loading: false };
        openSpotSheet(spotRef.current, goAdd);
        return;
      }

      geocodeAbort.current?.abort();
      const controller = new AbortController();
      geocodeAbort.current = controller;
      try {
        const result = await reverseGeocode({
          config: { accessToken: token },
          coordinates,
          language: i18n.language,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        // Prefer map-hit POI label (Fitness247 / K-Market) over reverse street name — same as web.
        spotRef.current = {
          coordinates,
          loading: false,
          featureName: payload.featureName || result.placeName || null,
          address: result.fullAddress,
          locality: result.locality,
          region: result.region,
          countryCode: result.countryCode,
          matchedNearbyPoi: Boolean(payload.featureName) || result.matchedNearbyPoi,
          // Prefer map-hit maki/mode/type so sheet icon matches the basemap (not a nearby reverse POI).
          poiCategory: result.poiCategory,
          poiMaki: hitMaki || hitMode || result.poiMaki,
          featureType: hitType || hitMode || result.featureType,
          properties: payload.properties ?? null,
        };
        openSpotSheet(spotRef.current, goAdd);
      } catch {
        if (controller.signal.aborted) return;
        spotRef.current = { ...spotRef.current, loading: false };
        openSpotSheet(spotRef.current, goAdd);
      }
    },
    [
      dismiss,
      flyTo,
      i18n.language,
      isAuthenticated,
      openSpotSheet,
      requireSignInForAdd,
      router,
    ],
  );

  const onBoundsChange = useCallback(
    async (bounds: GeoBounds, _zoom: number) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const gen = ++requestGen.current;
      setLoadingPlaces(true);
      try {
        const next = await fetchPlacesInViewport(bounds, {
          limit: 120,
          signal: controller.signal,
        });
        if (gen !== requestGen.current || controller.signal.aborted) return;
        setPlaces(next);
      } catch (error) {
        if (controller.signal.aborted) return;
        if (gen !== requestGen.current) return;
        const message = error instanceof Error ? error.message : t('common:retry');
        showToast(message, 'danger');
      } finally {
        if (gen === requestGen.current) setLoadingPlaces(false);
      }
    },
    [showToast, t],
  );

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      geocodeAbort.current?.abort();
    };
  }, []);

  const chromeTop =
    Math.max(insets.top, theme.spacing.sm) + theme.spacing.sm;
  const searchRowHeight = theme.interaction.touchTargetMin + theme.spacing.sm;
  /** Vertical map/list toggle: pad 4 + 36 + gap 2 + 36 + pad 4 */
  const viewModeToggleHeight = 82;
  const viewModeTop = chromeTop + searchRowHeight + theme.spacing.sm;
  /** Clear search + toggle so map style/locate sit below. */
  const belowViewMode =
    viewModeTop + viewModeToggleHeight + theme.spacing.md;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {viewMode === 'map' ? (
        <MapCanvas
          controlsOffsetTop={belowViewMode}
          places={visiblePlaces}
          selectedPlaceId={selectedPlaceId}
          cameraTarget={cameraTarget}
          styleId={styleId}
          tempPin={tempPin}
          userLocationVisible={userLocationVisible}
          locating={locating}
          onBoundsChange={onBoundsChange}
          onSelectPlace={(placeId) => {
            const place = visiblePlaces.find((item) => item.id === placeId);
            if (place) openPreview(place);
          }}
          onSelectCluster={(longitude, latitude, zoom) => {
            flyTo(longitude, latitude, zoom, { duration: 500 });
          }}
          onMapPress={(payload) => {
            void openSpotAtCoordinates(payload);
          }}
          onRequestStylePicker={openStylePicker}
          onLocatePress={() => {
            void handleLocate({ silent: false });
          }}
        />
      ) : (
        <ExploreListView
          categories={selectedCategories}
          onChangeCategories={setSelectedCategories}
          advancedFilters={advancedFilters}
          onChangeAdvanced={setAdvancedFilters}
          topInset={chromeTop}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          onOpenFilters={openFilters}
        />
      )}

      {/* Catches map taps while search is open — dismiss only, no add-place. */}
      {searchActive && viewMode === 'map' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common:close')}
          onPress={() => setSearchDismissSignal((n) => n + 1)}
          style={styles.searchDismissLayer}
        />
      ) : null}

      {viewMode === 'map' ? (
        <>
          <View
            pointerEvents="box-none"
            style={[styles.topControls, { top: chromeTop }]}
          >
            <ExploreSearchOverlay
              dismissSignal={searchDismissSignal}
              onActiveChange={setSearchActive}
              onSelectPlace={(place) => {
                setPlaces((prev) =>
                  prev.some((item) => item.id === place.id) ? prev : [place, ...prev],
                );
                openPreview(place);
              }}
              onSelectMapLocation={(suggestion) => {
                if (!suggestion.coordinates) return;
                void openSpotAtCoordinates({
                  longitude: suggestion.coordinates.longitude,
                  latitude: suggestion.coordinates.latitude,
                  featureName: suggestion.name,
                  properties: null,
                });
              }}
            />
            <FloatingControl
              accessibilityLabel={t('navigation:filters')}
              onPress={openFilters}
              haptic
            >
              <SlidersHorizontal
                size={18}
                color={filterActive ? colors.primary : colors.text}
              />
            </FloatingControl>
          </View>

          <View
            pointerEvents="box-none"
            style={[styles.viewModeDock, { top: viewModeTop }]}
          >
            <ViewModeToggle viewMode={viewMode} onViewModeChange={handleViewModeChange} />
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  searchDismissLayer: {
    ...StyleSheet.absoluteFill,
    zIndex: 25,
  },
  topControls: {
    position: 'absolute',
    left: theme.spacing.md,
    right: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    zIndex: 30,
  },
  viewModeDock: {
    position: 'absolute',
    right: theme.spacing.md,
    zIndex: 30,
  },
});
