import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Layers, LocateFixed } from 'lucide-react-native';
import { createMapProviderConfig, WORLD_CAMERA } from '@hiddengems/api/mapbox';
import type { MapStyleId } from '@hiddengems/types';
import type MapboxMaps from '@rnmapbox/maps';
import { getMapboxToken } from '@/lib/env';
import { theme } from '@/constants/theme';

type MapboxModule = typeof MapboxMaps;

const STYLE_ORDER: MapStyleId[] = ['standard', 'satellite', 'outdoors', 'light', 'dark'];

/**
 * Mobile Mapbox foundation via @rnmapbox/maps.
 * Requires a development build — not supported in standard Expo Go.
 */
export function MapCanvas() {
  const { t } = useTranslation('map');
  const token = getMapboxToken();
  const [Mapbox, setMapbox] = useState<MapboxModule | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [styleId, setStyleId] = useState<MapStyleId>('standard');
  const [followUser, setFollowUser] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const mod = await import('@rnmapbox/maps');
        if (cancelled) return;
        if (token) {
          mod.default.setAccessToken(token);
        }
        setMapbox(mod);
      } catch {
        if (!cancelled) {
          setLoadError(
            'Native Mapbox module unavailable. Use an Expo development build with @rnmapbox/maps configured.',
          );
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const config = useMemo(() => (token ? createMapProviderConfig(token) : null), [token]);

  if (!token) {
    return (
      <View style={styles.placeholder}>
        <Text style={styles.title}>Map ready for configuration</Text>
        <Text style={styles.body}>
          Add EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN to apps/mobile/.env to enable the map foundation.
        </Text>
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={styles.placeholder}>
        <Text style={styles.title}>Development build required</Text>
        <Text style={styles.body}>{loadError}</Text>
      </View>
    );
  }

  if (!Mapbox || !config) {
    return (
      <View style={styles.placeholder}>
        <ActivityIndicator color={theme.color.primary} />
        <Text style={styles.body}>{t('loading')}</Text>
      </View>
    );
  }

  const { MapView, Camera, UserLocation } = Mapbox;

  return (
    <View style={styles.map}>
      <MapView
        style={styles.map}
        styleURL={config.styles[styleId].styleUri}
        compassEnabled
        attributionEnabled
        logoEnabled
      >
        <Camera
          zoomLevel={followUser ? 13 : WORLD_CAMERA.zoom}
          centerCoordinate={[WORLD_CAMERA.center.longitude, WORLD_CAMERA.center.latitude]}
          followUserLocation={followUser}
          followZoomLevel={13}
          animationMode="flyTo"
          animationDuration={800}
        />
        <UserLocation visible={followUser} />
      </MapView>

      <View style={styles.controls} pointerEvents="box-none">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('layers')}
          style={styles.controlButton}
          onPress={() => {
            const index = STYLE_ORDER.indexOf(styleId);
            const next = STYLE_ORDER[(index + 1) % STYLE_ORDER.length] ?? 'standard';
            setStyleId(next);
          }}
        >
          <Layers size={18} color={theme.color.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('locateMe')}
          style={styles.controlButton}
          onPress={() => setFollowUser((prev) => !prev)}
        >
          <LocateFixed size={18} color={theme.color.text} />
        </Pressable>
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
    backgroundColor: theme.color.surfaceSoft,
    gap: theme.spacing.sm,
  },
  title: {
    fontFamily: 'Manrope-SemiBold',
    fontSize: 18,
    color: theme.color.text,
    textAlign: 'center',
  },
  body: {
    fontFamily: 'Manrope',
    fontSize: 14,
    lineHeight: 20,
    color: theme.color.textBody,
    textAlign: 'center',
  },
  controls: {
    position: 'absolute',
    right: theme.spacing.md,
    top: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  controlButton: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.color.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.color.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...theme.shadows.medium,
  },
});
