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

  it('resolves artwork for selected and verified ids', () => {
    const nature = resolveCommunityMarkerArtwork(categoryMarkerImageId('nature'));
    expect(nature?.iconName).toBe('Trees');
    expect(nature?.selected).toBe(false);
    expect(nature?.verified).toBe(false);

    const selected = resolveCommunityMarkerArtwork(
      `${categoryMarkerImageId('nature')}-selected`,
    );
    expect(selected?.selected).toBe(true);
    expect(selected?.verified).toBe(false);
    expect(selected?.iconName).toBe('Trees');

    const verified = resolveCommunityMarkerArtwork(
      `${categoryMarkerImageId('nature')}-verified`,
    );
    expect(verified?.selected).toBe(false);
    expect(verified?.verified).toBe(true);

    const both = resolveCommunityMarkerArtwork(
      `${categoryMarkerImageId('nature')}-selected-verified`,
    );
    expect(both?.selected).toBe(true);
    expect(both?.verified).toBe(true);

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

  it('stamps a Messenger-style verified badge on the pin', () => {
    const svg = buildMarkerSvg('#C45C8A', 'Palette', false, true);
    expect(svg).toContain('cx="48"');
    expect(svg).toContain('cy="48"');
    expect(svg).toContain('#A8D96C');
  });
});

describe('community marker hit radius', () => {
  it('matches the enlarged ~1.2× community icon target', () => {
    expect(COMMUNITY_MARKER_HIT_RADIUS_PX).toBeGreaterThanOrEqual(28);
    expect(COMMUNITY_MARKER_HIT_RADIUS_PX).toBeLessThanOrEqual(36);
  });
});
