import { describe, expect, it } from 'vitest';

/**
 * Documents the C4 dedupe identity. DB enforces unique
 * (reporter_id, target_type, target_id, reason) WHERE status IN (open, reviewing).
 */
function reportDedupeKey(input: {
  reporterId: string;
  targetType: string;
  targetId: string;
  reason: string;
}) {
  return `${input.reporterId}|${input.targetType}|${input.targetId}|${input.reason}`;
}

describe('report dedupe identity (C4)', () => {
  it('treats same issue as one active report key', () => {
    const a = reportDedupeKey({
      reporterId: 'u1',
      targetType: 'place',
      targetId: 'p1',
      reason: 'outdated_location',
    });
    const b = reportDedupeKey({
      reporterId: 'u1',
      targetType: 'place',
      targetId: 'p1',
      reason: 'outdated_location',
    });
    expect(a).toBe(b);
  });

  it('allows different reasons on the same place', () => {
    const loc = reportDedupeKey({
      reporterId: 'u1',
      targetType: 'place',
      targetId: 'p1',
      reason: 'outdated_location',
    });
    const spam = reportDedupeKey({
      reporterId: 'u1',
      targetType: 'place',
      targetId: 'p1',
      reason: 'spam',
    });
    expect(loc).not.toBe(spam);
  });

  it('allows different reporters on the same issue', () => {
    const a = reportDedupeKey({
      reporterId: 'u1',
      targetType: 'place',
      targetId: 'p1',
      reason: 'outdated_address',
    });
    const b = reportDedupeKey({
      reporterId: 'u2',
      targetType: 'place',
      targetId: 'p1',
      reason: 'outdated_address',
    });
    expect(a).not.toBe(b);
  });
});
