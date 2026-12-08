export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://thehiddengems.net';
export const SITE_NAME = 'The Hidden Gems';
export const DEFAULT_OG_IMAGE = '/logo.png';

export function absoluteUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL.replace(/\/$/, '')}${normalized}`;
}

export function truncateDescription(
  text: string | null | undefined,
  max = 160,
): string | undefined {
  const cleaned = text?.replace(/\s+/g, ' ').trim();
  if (!cleaned) return undefined;
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, max - 1).trimEnd()}…`;
}
