import { describe, expect, it } from 'vitest';

/**
 * B1 concurrency model (DB-enforced):
 * - places.content_version bumps on meaningful place column edits
 * - place_categories mutations bump places.content_version + updated_at
 * - suggestions store base_content_version; approve rejects version/timestamp drift
 */
function suggestionConflicts(input: {
  baseUpdatedAt: string;
  liveUpdatedAt: string;
  baseContentVersion: number | null;
  liveContentVersion: number | null;
}) {
  const versionConflict =
    input.baseContentVersion != null &&
    input.liveContentVersion != null &&
    input.baseContentVersion !== input.liveContentVersion;
  const timestampConflict = input.baseUpdatedAt !== input.liveUpdatedAt;
  return versionConflict || timestampConflict;
}

describe('suggestion concurrency (B1)', () => {
  it('rejects when content_version drifts after category/name edit', () => {
    expect(
      suggestionConflicts({
        baseUpdatedAt: '2026-05-01T00:00:00Z',
        liveUpdatedAt: '2026-05-01T00:00:00Z',
        baseContentVersion: 3,
        liveContentVersion: 4,
      }),
    ).toBe(true);
  });

  it('rejects when updated_at drifts', () => {
    expect(
      suggestionConflicts({
        baseUpdatedAt: '2026-05-01T00:00:00Z',
        liveUpdatedAt: '2026-05-02T00:00:00Z',
        baseContentVersion: 3,
        liveContentVersion: 3,
      }),
    ).toBe(true);
  });

  it('allows approve when version and timestamp match', () => {
    expect(
      suggestionConflicts({
        baseUpdatedAt: '2026-05-01T00:00:00Z',
        liveUpdatedAt: '2026-05-01T00:00:00Z',
        baseContentVersion: 3,
        liveContentVersion: 3,
      }),
    ).toBe(false);
  });
});
