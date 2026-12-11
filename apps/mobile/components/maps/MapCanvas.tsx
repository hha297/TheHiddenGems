import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Layers, LocateFixed } from 'lucide-react-native';
import { createMapProviderConfig, WORLD_CAMERA } from '@hiddengems/api/mapbox';
import type { Coordinates, GeoBounds, MapStyleId, PlaceSummary } from '@hiddengems/types';
import type MapboxMaps from '@rnmapbox/maps';
import { CategoryMapPin } from '@/components/maps/CategoryMapPin';
import { useAppChrome } from '@/components/providers/AppProviders';
import { FloatingControl } from '@/components/ui/FloatingControl';
import { Text } from '@/components/ui/Text';
import { getMapboxToken } from '@/lib/env';
import { theme } from '@/constants/theme';

/**
 * Clustering (ShapeSource) while zoom ≤ CLUSTER_MAX_ZOOM.
 * Category pins only when zoom > CLUSTER_MAX_ZOOM.
 * Same threshold both ways — no gap (gap used to flash every point as forest circles).
 */
const CLUSTER_MAX_ZOOM = 12;
/** Slightly wider than web (42) so nearby loners merge more readily on mobile. */
const CLUSTER_RADIUS = 64;
const CLUSTER_COLOR = '#174C3C';

/**
 * Invisible streets-v8 POI hit targets — Standard basemap POIs are not
 * queryable via queryRenderedFeatures (same reason web adds this overlay).
 */
const POI_HIT_SOURCE = 'hg-poi-hit';
const POI_HIT_LAYER = 'hg-poi-hit-circles';
/** Bus / rail / metro / bike-share — separate streets-v8 layer from `poi_label`. */
const TRANSIT_HIT_LAYER = 'hg-transit-hit-circles';
/** Screen pad so labels slightly offset from the tap still resolve. */
const POI_HIT_PAD_PX = 32;

/** Classic map teardrop pin (round head + pointed tip) for the add-place temp marker. */
function TeardropTempPin({ color }: { color: string }) {
  return (
    <View collapsable={false} style={teardropStyles.wrap}>
      <View style={[teardropStyles.head, { backgroundColor: color, borderColor: '#FFFFFF' }]}>
        <View style={teardropStyles.innerDot} />
      </View>
      <View style={[teardropStyles.tip, { borderTopColor: color }]} />
      <View style={teardropStyles.shadow} />
    </View>
  );
}

const teardropStyles = StyleSheet.create({
  wrap: {
    width: 40,
    height: 52,
    alignItems: 'center',
  },
  head: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  innerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
  },
  tip: {
    width: 0,
    height: 0,
    marginTop: -4,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderTopWidth: 18,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    zIndex: 1,
  },
  shadow: {
    position: 'absolute',
    bottom: 2,
    width: 10,
    height: 4,
    borderRadius: 5,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
});

type MapboxModule = typeof MapboxMaps & {
  setAccessToken: (token: string | null) => void | Promise<string | null>;
  setLanguage?: (language: string | string[] | null) => Promise<void>;
};

export type MapCameraTarget = {
  longitude: number;
  latitude: number;
  /** Omit to pan while keeping the current zoom. */
  zoom?: number;
  /** Camera animation ms — defaults to 700. */
  duration?: number;
  /**
   * Viewport padding in points. Always pass all four edges when set so prior
   * sheet padding does not stick across unrelated camera moves.
   */
  padding?: {
    paddingTop: number;
    paddingBottom: number;
    paddingLeft: number;
    paddingRight: number;
  };
  /** Bump to re-trigger fly-to the same coordinates. */
  key: number;
};

export type MapPressPayload = Coordinates & {
  featureName?: string | null;
  properties?: Record<string, unknown> | null;
};

type MapCanvasProps = {
  controlsOffsetTop?: number;
  places?: PlaceSummary[];
  selectedPlaceId?: string | null;
  cameraTarget?: MapCameraTarget | null;
  styleId?: MapStyleId;
  tempPin?: Coordinates | null;
  userLocationVisible?: boolean;
  onBoundsChange?: (bounds: GeoBounds, zoom: number) => void;
  onSelectPlace?: (placeId: string) => void;
  onSelectCluster?: (longitude: number, latitude: number, zoom: number) => void;
  onMapPress?: (payload: MapPressPayload) => void;
  onRequestStylePicker?: () => void;
  onLocatePress?: () => void;
  locating?: boolean;
};

/**
 * Mapbox Standard label language via `Mapbox.setLanguage`.
 * Includes common app locales + Finnish (`fi` → Suomi) etc.
 * @see https://www.mapbox.com/blog/maps-internationalization-34-languages
 */
function mapLocaleForAppLanguage(language: string): string {
  const raw = language.trim().replace(/_/g, '-');
  const base = raw.split('-')[0]?.toLowerCase() ?? 'en';
  if (base === 'zh') {
    const region = raw.split('-')[1]?.toUpperCase() ?? '';
    if (region === 'TW' || region === 'HK' || region === 'MO' || /hant/i.test(raw)) {
      return 'zh-Hant';
    }
    return 'zh-Hans';
  }
  // Mapbox tile API language codes we intentionally support for country/place labels.
  const supported = new Set([
    'ar',
    'de',
    'en',
    'es',
    'fi',
    'fr',
    'it',
    'ja',
    'ko',
    'nl',
    'pl',
    'pt',
    'ru',
    'sv',
    'tr',
    'uk',
    'vi',
  ]);
  return supported.has(base) ? base : 'en';
}

function readFeatureName(properties: Record<string, unknown> | null | undefined): string | null {
  if (!properties) return null;
  // Prefer local `name` first (matches web extractMapFeatureName).
  for (const key of ['name', 'name_en', 'name_fi', 'name_sv', 'name_vi', 'name_int', 'text', 'label']) {
    const value = properties[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  for (const [key, value] of Object.entries(properties)) {
    if (
      (key.startsWith('name_') || key.startsWith('name:')) &&
      typeof value === 'string' &&
      value.trim()
    ) {
      return value.trim();
    }
  }
  return null;
}

function isPoiLikeProperties(properties: Record<string, unknown> | null | undefined): boolean {
  if (!properties || !readFeatureName(properties)) return false;
  if (typeof properties.maki === 'string' && properties.maki.trim()) return true;
  // streets-v8 transit_stop_label uses `mode` (bus, rail, metro_rail, …).
  if (typeof properties.mode === 'string' && properties.mode.trim()) return true;
  if (typeof properties.class === 'string' && properties.class.trim()) return true;
  if (typeof properties.category === 'string' && properties.category.trim()) return true;
  // streets-v8 poi_label uses `type` (Restaurant, Cafe, …).
  if (typeof properties.type === 'string' && properties.type.trim()) {
    const kind = properties.type.toLowerCase();
    if (kind === 'address' || kind === 'place' || kind === 'country' || kind === 'region') {
      return false;
    }
    return true;
  }
  return false;
}

function coordinatesFromFeature(
  feature: GeoJSON.Feature,
): Coordinates | null {
  const geometry = feature.geometry;
  if (!geometry) return null;
  if (geometry.type === 'Point' && Array.isArray(geometry.coordinates)) {
    const [longitude, latitude] = geometry.coordinates;
    if (typeof longitude === 'number' && typeof latitude === 'number') {
      return { longitude, latitude };
    }
  }
  return null;
}

function pickNamedPoiHit(
  collection: GeoJSON.FeatureCollection | undefined,
  tap: Coordinates,
): { name: string; properties: Record<string, unknown>; coordinates: Coordinates | null } | null {
  const features = collection?.features ?? [];
  let best: {
    name: string;
    properties: Record<string, unknown>;
    coordinates: Coordinates | null;
    dist: number;
  } | null = null;

  for (const feature of features) {
    const properties =
      feature.properties && typeof feature.properties === 'object'
        ? (feature.properties as Record<string, unknown>)
        : null;
    if (!isPoiLikeProperties(properties) || !properties) continue;
    const name = readFeatureName(properties);
    if (!name) continue;
    const coordinates = coordinatesFromFeature(feature);
    const dist = coordinates
      ? (coordinates.longitude - tap.longitude) ** 2 +
        (coordinates.latitude - tap.latitude) ** 2
      : Number.POSITIVE_INFINITY;
    if (!best || dist < best.dist) {
      best = { name, properties, coordinates, dist };
    }
  }

  return best
    ? { name: best.name, properties: best.properties, coordinates: best.coordinates }
    : null;
}

/**
 * Mobile Mapbox foundation via @rnmapbox/maps.
 * Place pins use MarkerView + CategoryMapPin (Lucide) — same artwork language as web.
 * Requires a development build — not supported in standard Expo Go.
 */
export function MapCanvas({
  controlsOffsetTop = theme.spacing.md,
  places = [],
  selectedPlaceId = null,
  cameraTarget = null,
  styleId = 'standard',
  tempPin = null,
  userLocationVisible = false,
  onBoundsChange,
  onSelectPlace,
  onSelectCluster,
  onMapPress,
  onRequestStylePicker,
  onLocatePress,
  locating = false,
}: MapCanvasProps) {
  const { t, i18n } = useTranslation(['map', 'navigation']);
  const { colors } = useAppChrome();
  const token = getMapboxToken();
  const cameraRef = useRef<{
    setCamera: (config: {
      centerCoordinate: [number, number];
      zoomLevel?: number;
      animationDuration: number;
      animationMode: 'flyTo';
      padding?: {
        paddingTop: number;
        paddingBottom: number;
        paddingLeft: number;
        paddingRight: number;
      };
    }) => void;
  } | null>(null);
  const shapeSourceRef = useRef<{
    getClusterExpansionZoom: (feature: GeoJSON.Feature) => Promise<number>;
  } | null>(null);
  const mapViewRef = useRef<{
    queryRenderedFeaturesAtPoint: (
      coordinate: [number, number],
      filter?: unknown[] | [],
      layerIDs?: string[],
    ) => Promise<GeoJSON.FeatureCollection | undefined>;
    queryRenderedFeaturesInRect: (
      bbox: [number, number, number, number] | [],
      filter?: unknown[] | [],
      layerIDs?: string[] | null,
    ) => Promise<GeoJSON.FeatureCollection | undefined>;
  } | null>(null);
  const zoomRef = useRef<number>(WORLD_CAMERA.zoom);
  const [Mapbox, setMapbox] = useState<MapboxModule | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [followUser, setFollowUser] = useState(false);
  /** Mutually exclusive with ShapeSource — true only above clusterMaxZoom. */
  const [showDetailPins, setShowDetailPins] = useState(
    () => WORLD_CAMERA.zoom > CLUSTER_MAX_ZOOM,
  );
  const markerPressRef = useRef(false);
  const boundsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mapLocale = mapLocaleForAppLanguage(i18n.language);

  const resolvePoiNearPress = useCallback(
    async (screenX: number, screenY: number, tap: Coordinates) => {
      const map = mapViewRef.current;
      if (!map) return null;

      const pad = POI_HIT_PAD_PX;
      const rect: [number, number, number, number] = [
        screenY - pad,
        screenX - pad,
        screenY + pad,
        screenX + pad,
      ];

      try {
        // Prefer invisible streets-v8 POI + transit hit layers (works on Standard).
        const hitLayer = await map.queryRenderedFeaturesInRect(
          rect,
          [],
          [POI_HIT_LAYER, TRANSIT_HIT_LAYER],
        );
        const fromHit = pickNamedPoiHit(hitLayer, tap);
        if (fromHit) return fromHit;

        // Classic styles: scan whatever is under the finger.
        const atPoint = await map.queryRenderedFeaturesAtPoint([screenX, screenY], [], []);
        const fromPoint = pickNamedPoiHit(atPoint, tap);
        if (fromPoint) return fromPoint;

        const inRect = await map.queryRenderedFeaturesInRect(rect, [], []);
        return pickNamedPoiHit(inRect, tap);
      } catch {
        return null;
      }
    },
    [],
  );

  const placesGeoJson = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: places.map((place) => ({
        type: 'Feature',
        id: place.id,
        properties: {
          id: place.id,
          name: place.name,
        },
        geometry: {
          type: 'Point',
          coordinates: [place.coordinates.longitude, place.coordinates.latitude],
        },
      })),
    }),
    [places],
  );

  useEffect(() => {
    let cancelled = false;

    try {
      // Prefer sync require — dynamic import() can hit stale Metro async-chunk IDs.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require('@rnmapbox/maps') as MapboxModule & { default?: MapboxModule };
      if (cancelled) return;
      const api = (mod.default ?? mod) as MapboxModule;
      if (token) {
        void api.setAccessToken(token);
      }
      setMapbox(api);
    } catch (error) {
      if (!cancelled) {
        const message = error instanceof Error ? error.message : String(error);
        setLoadError(message);
        if (__DEV__) console.warn('[MapCanvas]', message);
      }
    }

    return () => {
      cancelled = true;
      if (boundsTimer.current) clearTimeout(boundsTimer.current);
    };
  }, [token]);

  // Mapbox Standard: labels follow app language (Finland / Phần Lan / Suomi).
  useEffect(() => {
    if (!Mapbox || typeof Mapbox.setLanguage !== 'function') return;
    void Mapbox.setLanguage(mapLocale);
  }, [Mapbox, mapLocale]);

  useEffect(() => {
    if (!cameraTarget) return;
    setFollowUser(false);
    const nextZoom = cameraTarget.zoom ?? zoomRef.current;
    cameraRef.current?.setCamera({
      centerCoordinate: [cameraTarget.longitude, cameraTarget.latitude],
      zoomLevel: nextZoom,
      animationDuration: cameraTarget.duration ?? 700,
      animationMode: 'flyTo',
      padding: cameraTarget.padding ?? {
        paddingTop: 0,
        paddingBottom: 0,
        paddingLeft: 0,
        paddingRight: 0,
      },
    });
  }, [cameraTarget]);

  const config = useMemo(() => (token ? createMapProviderConfig(token) : null), [token]);

  const scheduleBounds = useCallback(
    (bounds: GeoBounds, zoom: number) => {
      if (!onBoundsChange) return;
      if (boundsTimer.current) clearTimeout(boundsTimer.current);
      boundsTimer.current = setTimeout(() => {
        onBoundsChange(bounds, zoom);
      }, 320);
    },
    [onBoundsChange],
  );

  const placeholderStyle = [styles.placeholder, { backgroundColor: colors.surfaceSoft }];

  if (!token) {
    return (
      <View style={placeholderStyle}>
        <Text variant="headingSm" align="center">
          Map ready for configuration
        </Text>
        <Text variant="bodySm" tone="muted" align="center">
          Add EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN to apps/mobile/.env to enable the map foundation.
        </Text>
      </View>
    );
  }

  if (loadError) {
    const isMissingNative =
      /native code not available|Expo Go|development build/i.test(loadError);
    return (
      <View style={placeholderStyle}>
        <Text variant="headingSm" align="center">
          {isMissingNative
            ? t('map:devBuildRequired', { defaultValue: 'Map needs a native build' })
            : t('map:loadFailed', { defaultValue: 'Map failed to load' })}
        </Text>
        <Text variant="bodySm" tone="muted" align="center">
          {isMissingNative
            ? t('map:devBuildBody', {
              defaultValue:
                'Expo Go cannot load @rnmapbox/maps. Run a development build (EAS or npx expo run:android / run:ios) to see the map.',
            })
            : loadError}
        </Text>
      </View>
    );
  }

  if (!Mapbox || !config) {
    return (
      <View style={placeholderStyle}>
        <ActivityIndicator color={colors.primary} />
        <Text variant="bodySm" tone="muted">
          {t('map:loading')}
        </Text>
      </View>
    );
  }

  const {
    MapView,
    Camera,
    UserLocation,
    MarkerView,
    ShapeSource,
    CircleLayer,
    SymbolLayer,
    VectorSource,
  } = Mapbox;

  return (
    <View style={styles.map}>
      <MapView
        ref={mapViewRef as never}
        style={styles.map}
        styleURL={config.styles[styleId].styleUri}
        compassEnabled={false}
        scaleBarEnabled={false}
        attributionEnabled={false}
        logoEnabled={false}
        onCameraChanged={(state) => {
          const ne = state.properties.bounds?.ne;
          const sw = state.properties.bounds?.sw;
          const zoom = state.properties.zoom;
          const swLng = sw?.[0];
          const swLat = sw?.[1];
          const neLng = ne?.[0];
          const neLat = ne?.[1];
          if (
            typeof zoom !== 'number' ||
            swLng == null ||
            swLat == null ||
            neLng == null ||
            neLat == null
          ) {
            return;
          }
          zoomRef.current = zoom;
          // Must match clusterMaxZoom exactly — zoom in (12, 13) previously had
          // no clusters AND no MarkerViews → every point rendered as forest circle.
          const detail = zoom > CLUSTER_MAX_ZOOM;
          setShowDetailPins((prev) => (prev === detail ? prev : detail));
          scheduleBounds(
            {
              southWest: { longitude: swLng, latitude: swLat },
              northEast: { longitude: neLng, latitude: neLat },
            },
            zoom,
          );
        }}
        onPress={(feature) => {
          if (markerPressRef.current) {
            markerPressRef.current = false;
            return;
          }
          const geometry = feature?.geometry as { type?: string; coordinates?: number[] } | undefined;
          if (geometry?.type !== 'Point' || !geometry.coordinates) return;
          const [longitude, latitude] = geometry.coordinates;
          if (typeof longitude !== 'number' || typeof latitude !== 'number') return;

          const screenX =
            typeof feature?.properties?.screenPointX === 'number'
              ? feature.properties.screenPointX
              : null;
          const screenY =
            typeof feature?.properties?.screenPointY === 'number'
              ? feature.properties.screenPointY
              : null;

          void (async () => {
            let nextLng = longitude;
            let nextLat = latitude;
            let featureName: string | null = null;
            let properties: Record<string, unknown> | null = null;

            if (screenX != null && screenY != null) {
              const hit = await resolvePoiNearPress(screenX, screenY, {
                longitude,
                latitude,
              });
              if (hit) {
                featureName = hit.name;
                properties = hit.properties;
                if (hit.coordinates) {
                  nextLng = hit.coordinates.longitude;
                  nextLat = hit.coordinates.latitude;
                }
              }
            }

            onMapPress?.({
              longitude: nextLng,
              latitude: nextLat,
              featureName,
              properties,
            });
          })();
        }}
      >
        {/* Invisible POI + transit hit targets from streets-v8 (Standard isn't queryable). */}
        {VectorSource && CircleLayer ? (
          <VectorSource id={POI_HIT_SOURCE} url="mapbox://mapbox.mapbox-streets-v8">
            <CircleLayer
              id={POI_HIT_LAYER}
              sourceLayerID="poi_label"
              minZoomLevel={11}
              slot={styleId === 'standard' ? 'top' : undefined}
              style={{
                // Near-invisible hit target (0.02 looked like black dots on light basemap).
                circleRadius: [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  12,
                  10,
                  15,
                  14,
                  17,
                  16,
                  19,
                  18,
                  20,
                  20,
                ],
                circleColor: '#FFFFFF',
                circleOpacity: 0.001,
                circleStrokeWidth: 0,
              }}
            />
            <CircleLayer
              id={TRANSIT_HIT_LAYER}
              sourceLayerID="transit_stop_label"
              minZoomLevel={10}
              slot={styleId === 'standard' ? 'top' : undefined}
              style={{
                circleRadius: [
                  'interpolate',
                  ['linear'],
                  ['zoom'],
                  12,
                  10,
                  15,
                  14,
                  17,
                  16,
                  19,
                  18,
                  20,
                  20,
                ],
                circleColor: '#FFFFFF',
                circleOpacity: 0.001,
                circleStrokeWidth: 0,
              }}
            />
          </VectorSource>
        ) : null}
        <Camera
          ref={cameraRef as never}
          defaultSettings={{
            centerCoordinate: [WORLD_CAMERA.center.longitude, WORLD_CAMERA.center.latitude],
            zoomLevel: WORLD_CAMERA.zoom,
          }}
          followUserLocation={followUser}
          followZoomLevel={14}
          animationMode="flyTo"
          animationDuration={800}
        />
        <UserLocation visible={userLocationVisible || followUser} />

        {/* Cluster mode XOR detail pins — never mount both (avoids “2” + icons overlap). */}
        {!showDetailPins && ShapeSource && CircleLayer && SymbolLayer && places.length > 0 ? (
          <ShapeSource
            ref={shapeSourceRef as never}
            id="explore-places"
            shape={placesGeoJson}
            cluster
            clusterRadius={CLUSTER_RADIUS}
            clusterMaxZoomLevel={CLUSTER_MAX_ZOOM}
            onPress={(event) => {
              const feature = event.features?.[0] as GeoJSON.Feature | undefined;
              if (!feature) return;
              markerPressRef.current = true;
              const props = feature.properties ?? {};
              if (props.cluster) {
                const geometry = feature.geometry;
                if (geometry.type !== 'Point') return;
                const [longitude, latitude] = geometry.coordinates;
                if (typeof longitude !== 'number' || typeof latitude !== 'number') return;
                void (async () => {
                  try {
                    const expansion =
                      (await shapeSourceRef.current?.getClusterExpansionZoom(feature)) ??
                      zoomRef.current + 2;
                    onSelectCluster?.(longitude, latitude, expansion);
                  } catch {
                    onSelectCluster?.(longitude, latitude, zoomRef.current + 2);
                  }
                })();
                return;
              }
              const placeId = typeof props.id === 'string' ? props.id : null;
              if (placeId) onSelectPlace?.(placeId);
            }}
          >
            <CircleLayer
              id="explore-places-clusters"
              filter={['has', 'point_count']}
              style={{
                circleColor: CLUSTER_COLOR,
                circleRadius: [
                  'step',
                  ['get', 'point_count'],
                  18,
                  10,
                  22,
                  50,
                  28,
                ],
                circleStrokeWidth: 3,
                circleStrokeColor: '#FFFFFF',
              }}
            />
            <SymbolLayer
              id="explore-places-cluster-count"
              filter={['has', 'point_count']}
              style={{
                textField: ['get', 'point_count_abbreviated'],
                textSize: 12,
                textColor: '#FFFFFF',
                textAllowOverlap: true,
              }}
            />
            <CircleLayer
              id="explore-places-unclustered"
              filter={['!', ['has', 'point_count']]}
              style={{
                circleColor: CLUSTER_COLOR,
                circleRadius: 9,
                circleStrokeWidth: 2.5,
                circleStrokeColor: '#FFFFFF',
              }}
            />
          </ShapeSource>
        ) : null}

        {showDetailPins
          ? places.map((place) => {
              const selected = place.id === selectedPlaceId;
              return (
                <MarkerView
                  key={place.id}
                  id={`place-${place.id}`}
                  coordinate={[place.coordinates.longitude, place.coordinates.latitude]}
                  anchor={{ x: 0.5, y: 0.5 }}
                  allowOverlap
                  isSelected={selected}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={place.name}
                    hitSlop={6}
                    onPress={() => {
                      markerPressRef.current = true;
                      onSelectPlace?.(place.id);
                    }}
                    style={styles.pinHit}
                  >
                    <CategoryMapPin
                      slug={place.primaryCategorySlug}
                      selected={selected}
                      verified={place.verificationStatus === 'verified'}
                      size={32}
                    />
                  </Pressable>
                </MarkerView>
              );
            })
          : null}

        {tempPin ? (
          <MarkerView
            id="temp-pin"
            coordinate={[tempPin.longitude, tempPin.latitude]}
            anchor={{ x: 0.5, y: 1 }}
            allowOverlap
          >
            <TeardropTempPin color={colors.primary} />
          </MarkerView>
        ) : null}
      </MapView>

      <View style={[styles.controls, { top: controlsOffsetTop }]} pointerEvents="box-none">
        <FloatingControl
          accessibilityLabel={t('navigation:mapStyle')}
          haptic
          onPress={() => onRequestStylePicker?.()}
        >
          <Layers size={18} color={colors.text} />
        </FloatingControl>
        <FloatingControl
          accessibilityLabel={t('map:locateMe')}
          haptic
          onPress={() => {
            if (onLocatePress) {
              onLocatePress();
              return;
            }
            setFollowUser((prev) => !prev);
          }}
        >
          {locating ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <LocateFixed size={18} color={followUser ? colors.primary : colors.text} />
          )}
        </FloatingControl>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    flex: 1,
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xl,
    gap: theme.spacing.sm,
  },
  controls: {
    position: 'absolute',
    right: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  pinHit: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
