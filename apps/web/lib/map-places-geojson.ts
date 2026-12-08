import type { MapMarker } from '@hiddengems/types';

/** Drop markers with non-finite coordinates before feeding Mapbox GeoJSON. */
export function isValidMarkerCoordinate(marker: MapMarker): boolean {
  const { latitude, longitude } = marker.coordinates;
  return Number.isFinite(latitude) && Number.isFinite(longitude);
}

/**
 * Community Places → Mapbox GeoJSON FeatureCollection.
 * Invalid coordinates are omitted so a bad row cannot poison the source.
 */
export function markersToGeoJSON(markers: MapMarker[]) {
  return {
    type: 'FeatureCollection' as const,
    features: markers.filter(isValidMarkerCoordinate).map((marker) => ({
      type: 'Feature' as const,
      id: marker.id,
      properties: {
        id: marker.id,
        selected: Boolean(marker.selected),
        label: marker.label ?? '',
        categorySlug: marker.categorySlug ?? '',
        draft: marker.status === 'draft' ? 1 : 0,
        verified: marker.verified ? 1 : 0,
      },
      geometry: {
        type: 'Point' as const,
        coordinates: [marker.coordinates.longitude, marker.coordinates.latitude],
      },
    })),
  };
}
