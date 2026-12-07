/** Persist cover framing in the URL hash without a DB migration. */

export type CoverFocal = { x: number; y: number };

const FOCAL_RE = /(?:^|[&#])hgfp=(\d{1,3}),(\d{1,3})(?:&|$)/i;

export function clampFocal(value: number): number {
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function defaultCoverFocal(): CoverFocal {
  return { x: 50, y: 50 };
}

export function stripCoverFocal(url: string): string {
  const hashIndex = url.indexOf('#');
  if (hashIndex < 0) return url;
  const base = url.slice(0, hashIndex);
  const hash = url.slice(hashIndex + 1);
  const cleaned = hash
    .split('&')
    .filter((part) => !/^hgfp=/i.test(part))
    .join('&');
  return cleaned ? `${base}#${cleaned}` : base;
}

export function parseCoverFocal(url: string | null | undefined): {
  src: string;
  focal: CoverFocal;
} {
  if (!url?.trim()) return { src: '', focal: defaultCoverFocal() };
  const raw = url.trim();
  const match = raw.match(FOCAL_RE);
  const focal = match
    ? { x: clampFocal(Number(match[1])), y: clampFocal(Number(match[2])) }
    : defaultCoverFocal();
  return { src: stripCoverFocal(raw), focal };
}

export function withCoverFocal(url: string, focal: CoverFocal): string {
  const src = stripCoverFocal(url.trim());
  if (!src) return src;
  return `${src}#hgfp=${clampFocal(focal.x)},${clampFocal(focal.y)}`;
}

export function coverObjectPosition(focal: CoverFocal): string {
  return `${clampFocal(focal.x)}% ${clampFocal(focal.y)}%`;
}
