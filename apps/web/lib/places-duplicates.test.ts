import { describe, expect, it } from 'vitest';
import type { PlaceSummary } from '@hiddengems/types';
import { findNearbyDuplicates } from './places-duplicates';

function place(partial: Partial<PlaceSummary> & Pick<PlaceSummary, 'id' | 'name' | 'coordinates'>): PlaceSummary {
  return {
    slug: partial.slug ?? partial.id,
    locality: partial.locality ?? null,
    region: partial.region ?? null,
    countryCode: partial.countryCode ?? null,
    status: partial.status ?? 'published',
    primaryCategorySlug: partial.primaryCategorySlug ?? null,
    coverMediaUrl: partial.coverMediaUrl ?? null,
    ...partial,
  };
}

describe('findNearbyDuplicates', () => {
  const center = { latitude: 60.17, longitude: 24.94 };

  it('returns nearby places within radius', () => {
    const places = [
      place({
        id: '1',
        name: 'Hidden Cafe',
        coordinates: { latitude: 60.1701, longitude: 24.94 },
      }),
      place({
        id: '2',
        name: 'Far Away Spot',
        coordinates: { latitude: 61, longitude: 25 },
      }),
    ];

    const matches = findNearbyDuplicates(places, 'Hidden Cafe', center, 80);
    expect(matches.map((p) => p.id)).toEqual(['1']);
  });

  it('filters by loose name match when a name is provided', () => {
    const places = [
      place({
        id: '1',
        name: 'Hidden Cafe',
        coordinates: { latitude: 60.1701, longitude: 24.94 },
      }),
      place({
        id: '2',
        name: 'Other Spot',
        coordinates: { latitude: 60.1701, longitude: 24.9401 },
      }),
    ];

    const matches = findNearbyDuplicates(places, 'cafe', center, 80);
    expect(matches.map((p) => p.id)).toEqual(['1']);
  });
});
