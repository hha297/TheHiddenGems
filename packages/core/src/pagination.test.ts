import { describe, expect, it } from 'vitest';
import { buildPaginationItems } from './pagination.js';

describe('buildPaginationItems', () => {
  it('returns all pages when short', () => {
    expect(buildPaginationItems(1, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it('shows leading window then ellipsis and last', () => {
    expect(buildPaginationItems(1, 20)).toEqual([1, 2, 3, 4, 5, 'ellipsis', 20]);
  });

  it('shows both ellipses in the middle', () => {
    expect(buildPaginationItems(10, 20)).toEqual([
      1,
      'ellipsis',
      9,
      10,
      11,
      'ellipsis',
      20,
    ]);
  });

  it('shows trailing window near the end', () => {
    expect(buildPaginationItems(20, 20)).toEqual([
      1,
      'ellipsis',
      16,
      17,
      18,
      19,
      20,
    ]);
  });
});
