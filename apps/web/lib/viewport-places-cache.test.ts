import { describe, expect, it, beforeEach } from 'vitest';
import type { GeoBounds, PlaceSummary } from '@hiddengems/types';
import {
  __resetViewportPlacesCacheForTests,
  getExactViewportPlaces,
  isViewportCacheFresh,
  lookupViewportPlaces,
  placeInBounds,
  quantizeBounds,
  quantizePrecision,
  rememberViewportPlaces,
  removePlaceFromViewportCache,
  viewportPlacesCacheKey,
} from './viewport-places-cache';

function place(id: string, lat: number, lng: number): PlaceSummary {
  return {
    id,
    slug: id,
    name: id,
    coordinates: { latitude: lat, longitude: lng },
    locality: null,
    region: null,
    countryCode: 'FI',
    status: 'published',
    primaryCategorySlug: 'nature',
    coverMediaUrl: null,
  };
}

const helsinki: GeoBounds = {
  southWest: { latitude: 60.1, longitude: 24.8 },
  northEast: { latitude: 60.3, longitude: 25.1 },
};

describe('viewport-places-cache', () => {
  beforeEach(() => {
    __resetViewportPlacesCacheForTests();
  });

  it('quantizes more coarsely at low zoom', () => {
    expect(quantizePrecision(3)).toBe(1);
    expect(quantizePrecision(12)).toBe(3);
    const a = quantizeBounds(helsinki, 3);
    const b = quantizeBounds(
      {
        southWest: { latitude: 60.11, longitude: 24.81 },
        northEast: { latitude: 60.31, longitude: 25.11 },
      },
      3,
    );
    expect(viewportPlacesCacheKey(a, { zoom: 3 })).toBe(viewportPlacesCacheKey(b, { zoom: 3 }));
  });

  it('returns exact fresh cells without network shape', () => {
    const places = [place('a', 60.2, 24.9)];
    const entry = rememberViewportPlaces(helsinki, places, { zoom: 11, scope: 'anon' });
    expect(isViewportCacheFresh(entry)).toBe(true);
    const exact = getExactViewportPlaces(helsinki, { zoom: 11, scope: 'anon' });
    expect(exact?.places).toHaveLength(1);
    expect(exact?.places[0]?.id).toBe('a');
  });

  it('reuses overlapping cells for nearby pans', () => {
    rememberViewportPlaces(helsinki, [place('a', 60.2, 24.9), place('b', 60.25, 25.0)], {
      zoom: 11,
      scope: 'anon',
    });
    const narrower: GeoBounds = {
      southWest: { latitude: 60.15, longitude: 24.85 },
      northEast: { latitude: 60.22, longitude: 24.95 },
    };
    const hit = lookupViewportPlaces(narrower, { zoom: 12, scope: 'anon' });
    expect(hit.exact).toBe(false);
    expect(hit.places.map((p) => p.id)).toEqual(['a']);
    expect(placeInBounds(place('b', 60.25, 25.0), narrower)).toBe(false);
  });

  it('scopes cache by auth so anon cannot read user cells', () => {
    rememberViewportPlaces(helsinki, [place('private', 60.2, 24.9)], {
      zoom: 10,
      scope: 'u:user-1',
    });
    expect(lookupViewportPlaces(helsinki, { zoom: 10, scope: 'anon' }).places).toHaveLength(0);
    expect(lookupViewportPlaces(helsinki, { zoom: 10, scope: 'u:user-1' }).places).toHaveLength(1);
  });

  it('removes deleted places from all cells', () => {
    rememberViewportPlaces(helsinki, [place('a', 60.2, 24.9), place('b', 60.21, 24.91)], {
      zoom: 10,
      scope: 'anon',
    });
    removePlaceFromViewportCache('a');
    expect(
      getExactViewportPlaces(helsinki, { zoom: 10, scope: 'anon' })?.places.map((p) => p.id),
    ).toEqual(['b']);
  });
});
