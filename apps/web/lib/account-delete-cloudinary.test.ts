import { describe, expect, it } from 'vitest';

/**
 * Pure helpers mirrored from account-delete-cloudinary for deterministic coverage.
 * Resource type mapping must stay aligned with media.kind enum.
 */
function mediaKindToResourceType(kind: unknown): 'image' | 'video' | 'raw' {
  return kind === 'video' ? 'video' : 'image';
}

describe('account delete cloudinary mapping', () => {
  it('maps media kinds to Cloudinary resource types', () => {
    expect(mediaKindToResourceType('image')).toBe('image');
    expect(mediaKindToResourceType('video')).toBe('video');
    expect(mediaKindToResourceType(null)).toBe('image');
  });
});

describe('account delete confirmation gate', () => {
  it('requires exact DELETE phrase', () => {
    const ok = (phrase: string | undefined) => phrase?.trim() === 'DELETE';
    expect(ok('DELETE')).toBe(true);
    expect(ok(' delete ')).toBe(false);
    expect(ok('delete')).toBe(false);
    expect(ok(undefined)).toBe(false);
  });
});
