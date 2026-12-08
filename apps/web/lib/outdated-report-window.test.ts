import { describe, expect, it } from 'vitest';
import {
  OUTDATED_REPORT_THRESHOLD,
  OUTDATED_REPORT_WINDOW_DAYS,
} from './place-verification-policy';

function countDistinctReportersInWindow(
  reports: Array<{ reporterId: string; createdAt: Date; status: string }>,
  now: Date,
  windowDays = OUTDATED_REPORT_WINDOW_DAYS,
) {
  const cutoff = now.getTime() - windowDays * 24 * 60 * 60 * 1000;
  const ids = new Set<string>();
  for (const report of reports) {
    if (report.status !== 'open' && report.status !== 'reviewing') continue;
    if (report.createdAt.getTime() < cutoff) continue;
    ids.add(report.reporterId);
  }
  return ids.size;
}

describe('outdated report time window (C3)', () => {
  it('documents 90-day rolling window and threshold 3', () => {
    expect(OUTDATED_REPORT_WINDOW_DAYS).toBe(90);
    expect(OUTDATED_REPORT_THRESHOLD).toBe(3);
  });

  it('counts distinct reporters only inside the window', () => {
    const now = new Date('2026-05-08T12:00:00Z');
    const reports = [
      { reporterId: 'a', createdAt: new Date('2026-04-01T00:00:00Z'), status: 'open' },
      { reporterId: 'b', createdAt: new Date('2026-03-01T00:00:00Z'), status: 'open' },
      { reporterId: 'c', createdAt: new Date('2025-01-01T00:00:00Z'), status: 'open' },
      { reporterId: 'a', createdAt: new Date('2026-04-15T00:00:00Z'), status: 'open' },
      { reporterId: 'd', createdAt: new Date('2026-04-20T00:00:00Z'), status: 'dismissed' },
    ];
    expect(countDistinctReportersInWindow(reports, now)).toBe(2);
  });

  it('reaches threshold with 3 distinct reporters in window', () => {
    const now = new Date('2026-05-08T12:00:00Z');
    const reports = ['a', 'b', 'c'].map((id) => ({
      reporterId: id,
      createdAt: new Date('2026-04-01T00:00:00Z'),
      status: 'open',
    }));
    expect(countDistinctReportersInWindow(reports, now)).toBe(OUTDATED_REPORT_THRESHOLD);
  });
});
