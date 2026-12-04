import { describe, expect, it } from 'vitest';
import {
  buildStraightCollectionRouteSegments,
  sanitizeCollectionRoutePoints,
} from './directions.js';

describe('sanitizeCollectionRoutePoints', () => {
  it('drops invalid coordinates', () => {
    expect(
      sanitizeCollectionRoutePoints([
        { longitude: 24.9, latitude: 60.1 },
        { longitude: Number.NaN, latitude: 60.2 },
        { longitude: 25.0, latitude: 60.3 },
      ]),
    ).toEqual([
      { longitude: 24.9, latitude: 60.1 },
      { longitude: 25.0, latitude: 60.3 },
    ]);
  });

  it('collapses near-duplicate consecutive points', () => {
    const cleaned = sanitizeCollectionRoutePoints([
      { longitude: 24.9, latitude: 60.1 },
      { longitude: 24.900001, latitude: 60.100001 },
      { longitude: 25.1, latitude: 60.2 },
    ]);
    expect(cleaned).toHaveLength(2);
    expect(cleaned[0]).toEqual({ longitude: 24.9, latitude: 60.1 });
    expect(cleaned[1]).toEqual({ longitude: 25.1, latitude: 60.2 });
  });
});

describe('buildStraightCollectionRouteSegments', () => {
  it('skips bad hops and still connects valid places', () => {
    const segments = buildStraightCollectionRouteSegments([
      { longitude: 24.9, latitude: 60.1 },
      { longitude: Number.NaN, latitude: 1 },
      { longitude: 24.9, latitude: 60.1 },
      { longitude: 25.2, latitude: 60.3 },
    ]);
    expect(segments.length).toBe(1);
    expect(segments[0]?.coordinates).toEqual([
      [24.9, 60.1],
      [25.2, 60.3],
    ]);
  });

  it('returns empty when fewer than two usable points', () => {
    expect(
      buildStraightCollectionRouteSegments([{ longitude: 24.9, latitude: 60.1 }]),
    ).toEqual([]);
  });

  it('preserves collection order and does not close last→first', () => {
    const a = { longitude: 24.9, latitude: 60.1 };
    const b = { longitude: 25.0, latitude: 60.2 };
    const c = { longitude: 25.1, latitude: 60.3 };
    const segments = buildStraightCollectionRouteSegments([a, b, c]);
    expect(segments).toHaveLength(2);
    expect(segments[0]?.coordinates).toEqual([
      [a.longitude, a.latitude],
      [b.longitude, b.latitude],
    ]);
    expect(segments[1]?.coordinates).toEqual([
      [b.longitude, b.latitude],
      [c.longitude, c.latitude],
    ]);
  });

  it('emits GeoJSON positions as [longitude, latitude]', () => {
    const segments = buildStraightCollectionRouteSegments([
      { longitude: 24.85, latitude: 60.27 },
      { longitude: 24.86, latitude: 60.28 },
    ]);
    expect(segments).toHaveLength(1);
    const [a, b] = segments[0]!.coordinates;
    expect(a![0]).toBeCloseTo(24.85);
    expect(a![1]).toBeCloseTo(60.27);
    expect(b![0]).toBeCloseTo(24.86);
    expect(b![1]).toBeCloseTo(60.28);
  });

  it('returns empty for an empty collection', () => {
    expect(buildStraightCollectionRouteSegments([])).toEqual([]);
  });
});
