import { describe, expect, it } from 'vitest';
import {
  extractCloudinaryPublicId,
  isOwnedCloudinaryPublicId,
} from './cloudinary-public-id';

describe('extractCloudinaryPublicId', () => {
  it('parses a plain delivery URL', () => {
    expect(
      extractCloudinaryPublicId(
        'https://res.cloudinary.com/demo/image/upload/v1710000000/hiddengems/user-1/avatars/abc123.jpg',
      ),
    ).toBe('hiddengems/user-1/avatars/abc123');
  });

  it('strips transformations and focal hash', () => {
    expect(
      extractCloudinaryPublicId(
        'https://res.cloudinary.com/demo/image/upload/c_fill,w_800,h_600/v1/hiddengems/user-1/covers/cover9.webp#hgfp=40,60',
      ),
    ).toBe('hiddengems/user-1/covers/cover9');
  });

  it('returns null for non-cloudinary URLs', () => {
    expect(extractCloudinaryPublicId('https://example.com/photo.jpg')).toBeNull();
    expect(extractCloudinaryPublicId(null)).toBeNull();
  });
});

describe('isOwnedCloudinaryPublicId', () => {
  const uid = 'user-abc';

  it('accepts assets under the user namespace', () => {
    expect(isOwnedCloudinaryPublicId(uid, `hiddengems/${uid}/avatars/x`)).toBe(true);
  });

  it('rejects foreign namespaces', () => {
    expect(isOwnedCloudinaryPublicId(uid, 'hiddengems/other/avatars/x')).toBe(false);
    expect(isOwnedCloudinaryPublicId(uid, 'uploads/x')).toBe(false);
  });
});
