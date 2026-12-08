import { describe, expect, it } from 'vitest';
import type { MapMarker } from '@hiddengems/types';
import { isValidMarkerCoordinate, markersToGeoJSON } from './map-places-geojson';

function marker(
  partial: Partial<MapMarker> & Pick<MapMarker, 'id' | 'coordinates'>,
): MapMarker {
  return {
    label: partial.label ?? 'Place',
    categorySlug: partial.categorySlug ?? 'nature',
    status: partial.status ?? 'published',
    selected: partial.selected,
    ...partial,
  };
}

describe('markersToGeoJSON', () => {
  it('maps valid markers to point features', () => {
    const geo = markersToGeoJSON([
      marker({
        id: 'a',
        coordinates: { latitude: 60.17, longitude: 24.94 },
        categorySlug: 'nature',
        selected: true,
      }),
    ]);
    expect(geo.features).toHaveLength(1);
    expect(geo.features[0]).toMatchObject({
      id: 'a',
      properties: {
        id: 'a',
        selected: true,
        categorySlug: 'nature',
        draft: 0,
        verified: 0,
      },
      geometry: { type: 'Point', coordinates: [24.94, 60.17] },
    });
  });

  it('omits invalid coordinates', () => {
    const geo = markersToGeoJSON([
      marker({ id: 'ok', coordinates: { latitude: 1, longitude: 2 } }),
      marker({ id: 'nan', coordinates: { latitude: Number.NaN, longitude: 2 } }),
      marker({ id: 'inf', coordinates: { latitude: 1, longitude: Number.POSITIVE_INFINITY } }),
    ]);
    expect(geo.features.map((f) => f.id)).toEqual(['ok']);
  });

  it('marks draft status in properties', () => {
    const geo = markersToGeoJSON([
      marker({
        id: 'd',
        coordinates: { latitude: 1, longitude: 2 },
        status: 'draft',
      }),
    ]);
    expect(geo.features[0]?.properties.draft).toBe(1);
  });
});

describe('isValidMarkerCoordinate', () => {
  it('rejects non-finite pairs', () => {
    expect(
      isValidMarkerCoordinate(
        marker({ id: 'x', coordinates: { latitude: 0, longitude: 0 } }),
      ),
    ).toBe(true);
    expect(
      isValidMarkerCoordinate(
        marker({ id: 'x', coordinates: { latitude: Number.NaN, longitude: 0 } }),
      ),
    ).toBe(false);
  });
});
