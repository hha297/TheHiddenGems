import { describe, expect, it } from 'vitest';
import {
  buildCollectionMapHref,
  isCollectionVisibility,
  readMapCollectionId,
  stripMapCollectionParam,
} from './collection-links';

describe('collection links', () => {
  it('validates visibility values', () => {
    expect(isCollectionVisibility('public')).toBe(true);
    expect(isCollectionVisibility('unlisted')).toBe(true);
    expect(isCollectionVisibility('private')).toBe(true);
    expect(isCollectionVisibility('secret')).toBe(false);
  });

  it('builds and parses collection map deep links', () => {
    expect(buildCollectionMapHref('abc-123')).toBe('/?collection=abc-123');
    const params = new URLSearchParams('collection=abc-123&view=list');
    expect(readMapCollectionId(params)).toBe('abc-123');
    expect(stripMapCollectionParam(params).get('collection')).toBeNull();
    expect(stripMapCollectionParam(params).get('view')).toBe('list');
  });
});
