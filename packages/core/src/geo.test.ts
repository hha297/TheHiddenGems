import { describe, expect, it } from 'vitest';
import { distanceMeters, isValidCoordinates, isWithinBounds, slugify } from './geo.js';

describe('geo utilities', () => {
  it('computes haversine distance between nearby points', () => {
    const a = { latitude: 60.1699, longitude: 24.9384 };
    const b = { latitude: 60.1709, longitude: 24.9384 };
    const meters = distanceMeters(a, b);
    expect(meters).toBeGreaterThan(100);
    expect(meters).toBeLessThan(130);
  });

  it('validates coordinates', () => {
    expect(isValidCoordinates({ latitude: 0, longitude: 0 })).toBe(true);
    expect(isValidCoordinates({ latitude: 91, longitude: 0 })).toBe(false);
  });

  it('checks viewport membership', () => {
    const bounds = {
      southWest: { latitude: 60, longitude: 24 },
      northEast: { latitude: 61, longitude: 25 },
    };
    expect(isWithinBounds({ latitude: 60.5, longitude: 24.5 }, bounds)).toBe(true);
    expect(isWithinBounds({ latitude: 59, longitude: 24.5 }, bounds)).toBe(false);
  });

  it('slugifies place names', () => {
    expect(slugify('Hidden Waterfall!')).toBe('hidden-waterfall');
  });
});
