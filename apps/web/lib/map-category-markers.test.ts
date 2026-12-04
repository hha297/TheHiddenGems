import { describe, expect, it } from 'vitest';
import {
  buildMarkerSvg,
  categoryMarkerImageId,
  COMMUNITY_MARKER_HIT_RADIUS_PX,
  DEFAULT_MARKER_IMAGE_ID,
  isCommunityMarkerImageId,
  MARKER_IMAGE_VERSION,
  resolveCommunityMarkerArtwork,
} from './map-category-markers';

describe('community marker image ids', () => {
  it('versions default and category ids', () => {
    expect(DEFAULT_MARKER_IMAGE_ID).toContain(MARKER_IMAGE_VERSION);
    expect(categoryMarkerImageId('nature')).toBe(`hg-cat-${MARKER_IMAGE_VERSION}-nature`);
    expect(categoryMarkerImageId(null)).toBe(DEFAULT_MARKER_IMAGE_ID);
    expect(categoryMarkerImageId('not-a-real-slug')).toBe(DEFAULT_MARKER_IMAGE_ID);
  });

  it('detects community marker image ids', () => {
    expect(isCommunityMarkerImageId(DEFAULT_MARKER_IMAGE_ID)).toBe(true);
    expect(isCommunityMarkerImageId(`${categoryMarkerImageId('food-drink')}-selected`)).toBe(
      true,
    );
    expect(isCommunityMarkerImageId('mapbox-poi')).toBe(false);
  });

  it('resolves artwork for selected and default ids', () => {
    const nature = resolveCommunityMarkerArtwork(categoryMarkerImageId('nature'));
    expect(nature?.iconName).toBe('Trees');
    expect(nature?.selected).toBe(false);

    const selected = resolveCommunityMarkerArtwork(
      `${categoryMarkerImageId('nature')}-selected`,
    );
    expect(selected?.selected).toBe(true);
    expect(selected?.iconName).toBe('Trees');

    expect(resolveCommunityMarkerArtwork('other')).toBeNull();
  });
});

describe('buildMarkerSvg', () => {
  it('includes brand frame and category fill', () => {
    const svg = buildMarkerSvg('#2F7D4B', 'Trees', false);
    expect(svg).toContain('#174C3C');
    expect(svg).toContain('#FFFFFF');
    expect(svg).toContain('#2F7D4B');
    expect(svg).not.toContain('#A8D96C');
  });

  it('adds lime selection ring when selected', () => {
    const svg = buildMarkerSvg('#2F7D4B', 'Trees', true);
    expect(svg).toContain('#A8D96C');
  });
});

describe('community marker hit radius', () => {
  it('matches the enlarged ~1.2× community icon target', () => {
    expect(COMMUNITY_MARKER_HIT_RADIUS_PX).toBeGreaterThanOrEqual(28);
    expect(COMMUNITY_MARKER_HIT_RADIUS_PX).toBeLessThanOrEqual(36);
  });
});
