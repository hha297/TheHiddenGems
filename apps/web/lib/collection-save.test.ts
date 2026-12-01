import { describe, expect, it } from 'vitest';
import {
  applyCollectionToggle,
  countContainingCollections,
  isPlaceStillSaved,
} from './collection-save';

describe('collection-save helpers', () => {
  it('treats zero remaining links as unsaved', () => {
    expect(isPlaceStillSaved(0)).toBe(false);
    expect(isPlaceStillSaved(1)).toBe(true);
  });

  it('toggles membership without mutating siblings', () => {
    const start = [
      { collectionId: 'a', containsPlace: true },
      { collectionId: 'b', containsPlace: false },
    ];
    const next = applyCollectionToggle(start, 'b', true);
    expect(next).toEqual([
      { collectionId: 'a', containsPlace: true },
      { collectionId: 'b', containsPlace: true },
    ]);
    expect(countContainingCollections(next)).toBe(2);

    const cleared = applyCollectionToggle(next, 'a', false);
    expect(countContainingCollections(cleared)).toBe(1);
    expect(isPlaceStillSaved(countContainingCollections(cleared))).toBe(true);

    const empty = applyCollectionToggle(cleared, 'b', false);
    expect(countContainingCollections(empty)).toBe(0);
    expect(isPlaceStillSaved(countContainingCollections(empty))).toBe(false);
  });
});
