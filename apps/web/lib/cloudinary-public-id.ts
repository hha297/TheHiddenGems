/**
 * Parse a Cloudinary delivery URL into its public_id (folder path, no extension).
 * Returns null for non-Cloudinary URLs or unparseable paths.
 */
export function extractCloudinaryPublicId(url: string | null | undefined): string | null {
  if (!url?.trim()) return null;
  try {
    const bare = url.trim().split('#')[0]?.split('?')[0] ?? '';
    const parsed = new URL(bare);
    if (!parsed.hostname.includes('res.cloudinary.com')) return null;

    const marker = '/upload/';
    const idx = parsed.pathname.indexOf(marker);
    if (idx < 0) return null;

    const parts = parsed.pathname
      .slice(idx + marker.length)
      .split('/')
      .filter(Boolean);

    let i = 0;
    while (i < parts.length) {
      const part = parts[i]!;
      if (/^v\d+$/i.test(part)) {
        i += 1;
        break;
      }
      // Transformation segment (e.g. c_fill,w_400 or f_auto)
      if (part.includes(',') || /^(c_|w_|h_|q_|f_|fl_|e_|g_|ar_|dpr_|x_|y_|r_|b_|t_)/i.test(part)) {
        i += 1;
        continue;
      }
      break;
    }

    const idWithExt = parts.slice(i).join('/');
    if (!idWithExt) return null;
    return decodeURIComponent(idWithExt.replace(/\.[a-z0-9]+$/i, ''));
  } catch {
    return null;
  }
}

/** True when public_id is under the authenticated user's Cloudinary namespace. */
export function isOwnedCloudinaryPublicId(userId: string, publicId: string): boolean {
  const root = `hiddengems/${userId}`;
  const normalized = publicId
    .trim()
    .replace(/\\/g, '/')
    .replace(/\/+/g, '/')
    .replace(/^\/+|\/+$/g, '');
  return normalized === root || normalized.startsWith(`${root}/`);
}
