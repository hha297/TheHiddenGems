import { describe, expect, it } from 'vitest';
import {
  estimateLegMetrics,
  proposeOptimizedPlaceOrder,
} from './route-optimize';

const helsinki = { latitude: 60.1699, longitude: 24.9384 };
const espoo = { latitude: 60.2055, longitude: 24.6559 };
const vantaa = { latitude: 60.2934, longitude: 25.0378 };
const porvoo = { latitude: 60.3925, longitude: 25.6651 };

describe('proposeOptimizedPlaceOrder', () => {
  it('preserves all stops including those without coordinates', () => {
    const result = proposeOptimizedPlaceOrder([
      { placeId: 'a', coordinates: helsinki },
      { placeId: 'missing', coordinates: null },
      { placeId: 'b', coordinates: espoo },
    ]);
    expect(result.placeIds).toHaveLength(3);
    expect(result.placeIds).toContain('missing');
    expect(result.skippedPlaceIds).toEqual(['missing']);
    expect(result.approximate).toBe(true);
  });

  it('keeps a selected start place first among valid stops', () => {
    const result = proposeOptimizedPlaceOrder(
      [
        { placeId: 'hel', coordinates: helsinki },
        { placeId: 'esp', coordinates: espoo },
        { placeId: 'van', coordinates: vantaa },
        { placeId: 'por', coordinates: porvoo },
      ],
      { startPlaceId: 'por' },
    );
    expect(result.placeIds[0]).toBe('por');
    expect(new Set(result.placeIds)).toEqual(
      new Set(['hel', 'esp', 'van', 'por']),
    );
  });

  it('returns identity order for two valid stops', () => {
    const result = proposeOptimizedPlaceOrder([
      { placeId: 'a', coordinates: helsinki },
      { placeId: 'b', coordinates: espoo },
    ]);
    expect(result.placeIds).toEqual(['a', 'b']);
  });
});

describe('estimateLegMetrics', () => {
  it('returns positive distance and duration', () => {
    const walk = estimateLegMetrics(helsinki, espoo, 'walking');
    expect(walk.distanceMeters).toBeGreaterThan(1000);
    expect(walk.durationSeconds).toBeGreaterThan(60);
    const drive = estimateLegMetrics(helsinki, espoo, 'driving');
    expect(drive.durationSeconds).toBeLessThan(walk.durationSeconds);
  });
});
