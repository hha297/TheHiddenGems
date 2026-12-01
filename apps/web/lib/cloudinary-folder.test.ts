import { describe, expect, it } from 'vitest';
import { constrainCloudinaryFolder } from './cloudinary-folder';

describe('constrainCloudinaryFolder', () => {
  const uid = 'user-abc-123';

  it('defaults to the user root folder', () => {
    expect(constrainCloudinaryFolder(uid)).toBe(`hiddengems/${uid}`);
    expect(constrainCloudinaryFolder(uid, null)).toBe(`hiddengems/${uid}`);
    expect(constrainCloudinaryFolder(uid, '  ')).toBe(`hiddengems/${uid}`);
  });

  it('allows subfolders under the user root', () => {
    expect(constrainCloudinaryFolder(uid, `hiddengems/${uid}/places`)).toBe(
      `hiddengems/${uid}/places`,
    );
  });

  it('rejects foreign or absolute folders', () => {
    expect(constrainCloudinaryFolder(uid, 'hiddengems/other-user/places')).toBe(
      `hiddengems/${uid}`,
    );
    expect(constrainCloudinaryFolder(uid, '/etc/passwd')).toBe(`hiddengems/${uid}`);
    expect(constrainCloudinaryFolder(uid, 'uploads')).toBe(`hiddengems/${uid}`);
  });

  it('normalizes slashes', () => {
    expect(constrainCloudinaryFolder(uid, `hiddengems\\${uid}\\places`)).toBe(
      `hiddengems/${uid}/places`,
    );
  });
});
