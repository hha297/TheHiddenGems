export type CollectionVisibility = 'private' | 'unlisted' | 'public';

const VISIBILITIES: CollectionVisibility[] = ['private', 'unlisted', 'public'];

export function isCollectionVisibility(value: unknown): value is CollectionVisibility {
  return typeof value === 'string' && VISIBILITIES.includes(value as CollectionVisibility);
}

export const MAP_COLLECTION_PARAM = 'collection';

export function buildCollectionMapHref(collectionId: string): string {
  const id = collectionId.trim();
  if (!id) return '/';
  return `/?${MAP_COLLECTION_PARAM}=${encodeURIComponent(id)}`;
}

export function readMapCollectionId(searchParams: URLSearchParams): string | null {
  const value = searchParams.get(MAP_COLLECTION_PARAM)?.trim();
  return value || null;
}

export function stripMapCollectionParam(searchParams: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(searchParams.toString());
  next.delete(MAP_COLLECTION_PARAM);
  return next;
}
