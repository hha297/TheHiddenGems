import { describe, expect, it } from 'vitest';
import {
  assertNoPrivateLeak,
  canHideContent,
  canRestoreContent,
  isContentReportable,
  nextContentStatus,
  normalizeRequiredMessage,
  ownerNotificationType,
  reporterNotificationType,
  requiresOwnerMessage,
  requiresReporterMessage,
  toContentVisibilityLabel,
  userFacingMessagePayload,
} from './moderation-lifecycle';

describe('content visibility mapping', () => {
  it('maps DB statuses to product labels', () => {
    expect(toContentVisibilityLabel('approved')).toBe('published');
    expect(toContentVisibilityLabel('flagged')).toBe('hidden');
    expect(toContentVisibilityLabel('rejected')).toBe('deleted');
  });
});

describe('conditional hide/restore', () => {
  it('hides only published/pending and restores only hidden', () => {
    expect(canHideContent('approved')).toBe(true);
    expect(canHideContent('flagged')).toBe(false);
    expect(canRestoreContent('flagged')).toBe(true);
    expect(canRestoreContent('approved')).toBe(false);
  });

  it('rejects invalid transitions', () => {
    expect(nextContentStatus({ action: 'hide', currentStatus: 'flagged' })).toEqual({
      ok: false,
      error: 'content_not_hideable',
    });
    expect(nextContentStatus({ action: 'restore', currentStatus: 'approved' })).toEqual({
      ok: false,
      error: 'content_not_restorable',
    });
  });

  it('restores previous publishable state', () => {
    expect(
      nextContentStatus({
        action: 'restore',
        currentStatus: 'flagged',
        previousPublishedStatus: 'pending',
      }),
    ).toEqual({ ok: true, nextStatus: 'pending' });
  });
});

describe('mandatory messages', () => {
  it('requires reporter message for resolve and dismiss', () => {
    expect(requiresReporterMessage('resolved')).toBe(true);
    expect(requiresReporterMessage('dismissed')).toBe(true);
    expect(requiresReporterMessage('reviewing')).toBe(false);
  });

  it('requires owner message for hide and restore', () => {
    expect(requiresOwnerMessage('hide')).toBe(true);
    expect(requiresOwnerMessage('restore')).toBe(true);
  });

  it('rejects short messages', () => {
    expect(normalizeRequiredMessage('hi')).toEqual({
      ok: false,
      error: 'message_required',
    });
    expect(normalizeRequiredMessage('  Enough detail here  ').ok).toBe(true);
  });
});

describe('notifications and privacy', () => {
  it('maps notification types without exposing reporter identity', () => {
    expect(reporterNotificationType('resolved')).toBe('report_resolved');
    expect(reporterNotificationType('dismissed')).toBe('report_dismissed');
    expect(ownerNotificationType('hide')).toBe('content_hidden');
    expect(ownerNotificationType('restore')).toBe('content_restored');
  });

  it('builds user-facing payloads without private fields', () => {
    const payload = userFacingMessagePayload('Thanks for the report.');
    expect(payload).toEqual({ message: 'Thanks for the report.' });
    expect(() => assertNoPrivateLeak(payload)).not.toThrow();
    expect(() =>
      assertNoPrivateLeak({ message: 'ok', reporterId: 'x' }),
    ).toThrow(/private_field_leak/);
  });
});

describe('reportability after hide/delete', () => {
  it('blocks new reports on hidden or deleted content', () => {
    expect(isContentReportable('approved')).toBe(true);
    expect(isContentReportable('flagged')).toBe(false);
    expect(isContentReportable('rejected')).toBe(false);
  });
});

describe('no internal notes / history surface', () => {
  it('does not export internal-note or history helpers', async () => {
    const mod = await import('./moderation-lifecycle');
    expect('PUBLIC_MODERATION_REASONS' in mod).toBe(false);
    expect('listTargetAuditHistory' in mod).toBe(false);
    expect('requiresPublicReason' in mod).toBe(false);
  });
});
