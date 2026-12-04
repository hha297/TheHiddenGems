import { describe, expect, it } from 'vitest';
import {
  COLLECTION_DISCOVERY_THEMES,
  formatCollectionGeoLine,
  getThemeById,
} from './collection-discovery-themes';

describe('formatCollectionGeoLine', () => {
  it('prefers locality + country', () => {
    expect(
      formatCollectionGeoLine({
        geoLocality: 'Helsinki',
        geoRegion: 'Uusimaa',
        geoCountryCode: 'FI',
      }),
    ).toBe('Helsinki · FI');
  });

  it('returns null when empty', () => {
    expect(
      formatCollectionGeoLine({
        geoLocality: null,
        geoRegion: null,
        geoCountryCode: null,
      }),
    ).toBeNull();
  });
});

describe('collection discovery themes', () => {
  it('maps onto existing place category slugs', () => {
    expect(COLLECTION_DISCOVERY_THEMES.length).toBeGreaterThan(0);
    for (const theme of COLLECTION_DISCOVERY_THEMES) {
      expect(theme.categorySlugs.length).toBeGreaterThan(0);
    }
  });

  it('resolves theme ids', () => {
    expect(getThemeById('nature')?.categorySlugs).toEqual(['nature']);
    expect(getThemeById('missing')).toBeUndefined();
  });
});
