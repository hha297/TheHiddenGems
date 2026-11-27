import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { createMapProviderConfig } from '@hiddengems/api/mapbox';
import type MapboxMaps from '@rnmapbox/maps';
import { getMapboxToken } from '@/lib/env';
import { theme } from '@/constants/theme';

type MapboxModule = typeof MapboxMaps;

/**
 * Mobile Mapbox foundation via @rnmapbox/maps.
 * Requires a development build — not supported in standard Expo Go.
 */
export function MapCanvas() {
  const token = getMapboxToken();
  const [Mapbox, setMapbox] = useState<MapboxModule | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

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

  if (!Mapbox) {
    return (
      <View style={styles.placeholder}>
        <ActivityIndicator color={theme.color.primary} />
      </View>
    );
  }

  const config = createMapProviderConfig(token);
  const { MapView, Camera } = Mapbox;

  return (
    <MapView
      style={styles.map}
      styleURL={config.styles.standard.styleUri}
      compassEnabled
      attributionEnabled
      logoEnabled
    >
      <Camera zoomLevel={11} centerCoordinate={[24.9384, 60.1699]} />
    </MapView>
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
});
