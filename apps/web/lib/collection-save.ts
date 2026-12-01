/**
 * Pure helpers for keep `saved_places` aligned with collection membership.
 * A place is "saved" when it belongs to at least one of the user's collections
 * (or an explicit saved_places row when collections are empty — callers decide).
 */

export function isPlaceStillSaved(remainingOwnedCollectionLinks: number): boolean {
  return remainingOwnedCollectionLinks > 0;
}

export type CollectionToggleDraft = {
  collectionId: string;
  containsPlace: boolean;
};

/** Apply a single collection include/exclude toggle to a membership list. */
export function applyCollectionToggle(
  memberships: CollectionToggleDraft[],
  collectionId: string,
  include: boolean,
): CollectionToggleDraft[] {
  return memberships.map((row) =>
    row.collectionId === collectionId ? { ...row, containsPlace: include } : row,
  );
}

export function countContainingCollections(memberships: CollectionToggleDraft[]): number {
  return memberships.filter((row) => row.containsPlace).length;
}
