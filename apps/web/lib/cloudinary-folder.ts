/**
 * Constrain a requested Cloudinary folder to the authenticated user's namespace.
 * Rejects path traversal / foreign-user folders by falling back to the root.
 */
export function constrainCloudinaryFolder(userId: string, requested?: string | null): string {
  const root = `hiddengems/${userId}`;
  if (!requested || !requested.trim()) return root;

  const normalized = requested
    .trim()
    .slice(0, 120)
    .replace(/\\/g, '/')
    .replace(/\/+/g, '/')
    .replace(/^\/+|\/+$/g, '');

  if (normalized === root || normalized.startsWith(`${root}/`)) {
    return normalized;
  }
  return root;
}
