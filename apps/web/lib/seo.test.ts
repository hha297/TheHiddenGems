import { describe, expect, it } from 'vitest';
import { absoluteUrl, truncateDescription } from './seo-utils';
import {
  collectionSeoDescription,
  isCollectionIndexable,
  isPlaceIndexable,
  placeSeoDescription,
  profileSeoDescription,
  type CollectionSeoData,
  type PlaceSeoData,
  type ProfileSeoData,
} from './seo-content';

describe('truncateDescription', () => {
  it('returns undefined for empty', () => {
    expect(truncateDescription(null)).toBeUndefined();
    expect(truncateDescription('   ')).toBeUndefined();
  });

  it('truncates long text', () => {
    const long = 'a'.repeat(200);
    const result = truncateDescription(long, 50);
    expect(result?.endsWith('…')).toBe(true);
    expect(result!.length).toBeLessThanOrEqual(50);
  });
});

describe('absoluteUrl', () => {
  it('joins site and path', () => {
    expect(absoluteUrl('/places/foo')).toContain('/places/foo');
  });
});

describe('place SEO helpers', () => {
  const place: PlaceSeoData = {
    name: 'Hidden Falls',
    description: 'A quiet waterfall.',
    locality: 'Helsinki',
    region: null,
    country_code: 'FI',
    status: 'published',
    moderation_status: 'approved',
    updated_at: null,
    categorySlug: 'nature',
    imageUrl: null,
  };

  it('marks only published+approved as indexable', () => {
    expect(isPlaceIndexable(place)).toBe(true);
    expect(isPlaceIndexable({ ...place, status: 'draft' })).toBe(false);
    expect(isPlaceIndexable({ ...place, moderation_status: 'pending' })).toBe(false);
  });

  it('builds description from copy or location', () => {
    expect(placeSeoDescription(place)).toContain('waterfall');
    expect(placeSeoDescription({ ...place, description: null })).toContain('Helsinki');
  });
});

describe('collection SEO helpers', () => {
  const collection: CollectionSeoData = {
    id: 'c1',
    name: 'Forest Walks',
    description: null,
    visibility: 'public',
    cover_image_url: null,
    updated_at: null,
    ownerDisplayName: 'Ada',
    ownerUsername: 'ada',
  };

  it('indexes only public collections', () => {
    expect(isCollectionIndexable(collection)).toBe(true);
    expect(isCollectionIndexable({ ...collection, visibility: 'unlisted' })).toBe(false);
    expect(isCollectionIndexable({ ...collection, visibility: 'private' })).toBe(false);
  });

  it('includes creator when description missing', () => {
    expect(collectionSeoDescription(collection)).toBe('Forest Walks by Ada');
  });
});

describe('profile SEO helpers', () => {
  const profile: ProfileSeoData = {
    username: 'ada',
    display_name: 'Ada Lovelace',
    bio: null,
    avatar_url: null,
    updated_at: null,
  };

  it('falls back to brand line', () => {
    expect(profileSeoDescription(profile)).toContain('The Hidden Gems');
  });
});
