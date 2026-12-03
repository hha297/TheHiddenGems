import { describe, expect, it, beforeEach } from 'vitest';
import {
  checkRateLimit,
  resetRateLimitStoreForTests,
} from './rate-limit';

describe('checkRateLimit', () => {
  beforeEach(() => {
    resetRateLimitStoreForTests();
  });

  it('allows requests under the limit', () => {
    const a = checkRateLimit({ key: 't1', limit: 3, windowMs: 60_000, now: 1000 });
    const b = checkRateLimit({ key: 't1', limit: 3, windowMs: 60_000, now: 1001 });
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(true);
    expect(b.remaining).toBe(1);
  });

  it('blocks when the limit is exceeded', () => {
    checkRateLimit({ key: 't2', limit: 2, windowMs: 60_000, now: 1000 });
    checkRateLimit({ key: 't2', limit: 2, windowMs: 60_000, now: 1001 });
    const blocked = checkRateLimit({ key: 't2', limit: 2, windowMs: 60_000, now: 1002 });
    expect(blocked.ok).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it('resets after the window elapses', () => {
    checkRateLimit({ key: 't3', limit: 1, windowMs: 1000, now: 1000 });
    const blocked = checkRateLimit({ key: 't3', limit: 1, windowMs: 1000, now: 1500 });
    expect(blocked.ok).toBe(false);
    const after = checkRateLimit({ key: 't3', limit: 1, windowMs: 1000, now: 2001 });
    expect(after.ok).toBe(true);
  });

  it('isolates keys', () => {
    checkRateLimit({ key: 'a', limit: 1, windowMs: 60_000, now: 1 });
    const other = checkRateLimit({ key: 'b', limit: 1, windowMs: 60_000, now: 1 });
    expect(other.ok).toBe(true);
  });
});
