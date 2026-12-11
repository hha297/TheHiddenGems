/**
 * Build page items for `< 1 2 3 … N >` style pagination.
 * Returns page numbers and `'ellipsis'` markers.
 */
export type PaginationItem = number | 'ellipsis';

export function buildPaginationItems(
  page: number,
  pageCount: number,
  siblingCount = 1,
): PaginationItem[] {
  if (pageCount <= 0) return [];
  if (pageCount === 1) return [1];

  const current = Math.min(Math.max(1, page), pageCount);
  // Always show first + last; keep a window around current.
  // Total budget roughly: 1 + siblings*2 + current + 2 ellipsis + last ≈ 7–9.
  const totalNumbers = siblingCount * 2 + 5;

  if (pageCount <= totalNumbers) {
    return Array.from({ length: pageCount }, (_, i) => i + 1);
  }

  const leftSibling = Math.max(current - siblingCount, 1);
  const rightSibling = Math.min(current + siblingCount, pageCount);

  const showLeftEllipsis = leftSibling > 2;
  const showRightEllipsis = rightSibling < pageCount - 1;

  if (!showLeftEllipsis && showRightEllipsis) {
    const leftCount = 3 + 2 * siblingCount;
    const leftRange = Array.from({ length: leftCount }, (_, i) => i + 1);
    return [...leftRange, 'ellipsis', pageCount];
  }

  if (showLeftEllipsis && !showRightEllipsis) {
    const rightCount = 3 + 2 * siblingCount;
    const rightRange = Array.from(
      { length: rightCount },
      (_, i) => pageCount - rightCount + 1 + i,
    );
    return [1, 'ellipsis', ...rightRange];
  }

  const middleRange = Array.from(
    { length: rightSibling - leftSibling + 1 },
    (_, i) => leftSibling + i,
  );
  return [1, 'ellipsis', ...middleRange, 'ellipsis', pageCount];
}
