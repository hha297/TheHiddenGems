import { describe, expect, it } from 'vitest';
import {
  boundsForCoordinates,
  canCameraOwnerTakeOver,
  collectionCameraPadding,
  shouldAllowAutomaticGpsCamera,
  validCollectionCoordinates,
} from './map-camera';

describe('camera ownership', () => {
  it('lets app override free/gps but not user', () => {
    expect(canCameraOwnerTakeOver('free', 'app')).toBe(true);
    expect(canCameraOwnerTakeOver('gps', 'app')).toBe(true);
    expect(canCameraOwnerTakeOver('user', 'app')).toBe(false);
  });

  it('lets user always take over', () => {
    expect(canCameraOwnerTakeOver('app', 'user')).toBe(true);
    expect(canCameraOwnerTakeOver('gps', 'user')).toBe(true);
  });

  it('blocks automatic GPS after app/user ownership', () => {
    expect(shouldAllowAutomaticGpsCamera('free')).toBe(true);
    expect(shouldAllowAutomaticGpsCamera('gps')).toBe(true);
    expect(shouldAllowAutomaticGpsCamera('app')).toBe(false);
    expect(shouldAllowAutomaticGpsCamera('user')).toBe(false);
  });
});

describe('collectionCameraPadding', () => {
  it('uses tighter side padding on narrow viewports', () => {
    const mobile = collectionCameraPadding(390);
    const desktop = collectionCameraPadding(1280);
    expect(mobile.left).toBeLessThan(desktop.left);
    expect(mobile.bottom).toBeGreaterThanOrEqual(desktop.bottom);
  });
});

describe('boundsForCoordinates', () => {
  it('returns null for empty input', () => {
    expect(boundsForCoordinates([])).toBeNull();
  });

  it('returns a point bounds for one coordinate', () => {
    expect(
      boundsForCoordinates([{ longitude: 24.9, latitude: 60.1 }]),
    ).toEqual([
      [24.9, 60.1],
      [24.9, 60.1],
    ]);
  });

  it('fits multiple nearby coordinates', () => {
    const bounds = boundsForCoordinates([
      { longitude: 24.9, latitude: 60.1 },
      { longitude: 25.0, latitude: 60.2 },
      { longitude: 24.95, latitude: 60.15 },
    ]);
    expect(bounds).toEqual([
      [24.9, 60.1],
      [25.0, 60.2],
    ]);
  });

  it('chooses the smaller longitude arc across the antimeridian', () => {
    const bounds = boundsForCoordinates([
      { longitude: 179.5, latitude: 10 },
      { longitude: -179.5, latitude: 11 },
    ]);
    expect(bounds).not.toBeNull();
    const [[west], [east]] = bounds!;
    // Must not span nearly the whole world (~359°).
    const span = east - west;
    expect(span).toBeLessThan(10);
    expect(span).toBeGreaterThan(0);
  });
});

describe('validCollectionCoordinates', () => {
  it('keeps order and drops invalid coordinates', () => {
    const coords = validCollectionCoordinates([
      { coordinates: { longitude: 24.9, latitude: 60.1 } },
      { coordinates: { longitude: Number.NaN, latitude: 60.2 } },
      { coordinates: { longitude: 25.0, latitude: 60.3 } },
      { coordinates: { longitude: 200, latitude: 0 } },
    ]);
    expect(coords).toEqual([
      { longitude: 24.9, latitude: 60.1 },
      { longitude: 25.0, latitude: 60.3 },
    ]);
  });
});
