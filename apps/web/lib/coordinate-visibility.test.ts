import { describe, expect, it } from 'vitest';
import {
  APPROXIMATE_COORD_DECIMALS,
  coordinatesAreApproximateOnly,
  roundCoordinate,
  toPublicCoordinates,
} from './coordinate-visibility';

describe('coordinate visibility (P5)', () => {
  const exact = { latitude: 60.1699123, longitude: 24.9384123 };

  it('returns exact coords for privileged viewers', () => {
    expect(
      toPublicCoordinates(exact, 'hidden', { canSeeExact: true }),
    ).toEqual(exact);
    expect(
      toPublicCoordinates(exact, 'approximate', { canSeeExact: true }),
    ).toEqual(exact);
  });

  it('hides coords for public viewers when policy is hidden', () => {
    expect(toPublicCoordinates(exact, 'hidden', { canSeeExact: false })).toBeNull();
  });

  it('rounds to ~100m for approximate public viewers', () => {
    const pub = toPublicCoordinates(exact, 'approximate', { canSeeExact: false });
    expect(pub).toEqual({
      latitude: roundCoordinate(exact.latitude, APPROXIMATE_COORD_DECIMALS),
      longitude: roundCoordinate(exact.longitude, APPROXIMATE_COORD_DECIMALS),
    });
    expect(coordinatesAreApproximateOnly('approximate', { canSeeExact: false })).toBe(
      true,
    );
  });

  it('keeps exact for exact policy', () => {
    expect(toPublicCoordinates(exact, 'exact', { canSeeExact: false })).toEqual(exact);
  });
});
