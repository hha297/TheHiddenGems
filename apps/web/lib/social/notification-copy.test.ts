import { describe, expect, it } from 'vitest';
import { notificationCopy } from './notification-copy';
import type { NotificationItem } from './types';

const t = (key: string) => key;

function base(partial: Partial<NotificationItem>): NotificationItem {
  return {
    id: '1',
    type: 'new_follower',
    actor: null,
    entityType: null,
    entityId: null,
    isRead: false,
    createdAt: new Date().toISOString(),
    ...partial,
  };
}

describe('notificationCopy', () => {
  it('shows the admin message to the reporter on resolve', () => {
    const copy = notificationCopy(
      base({
        type: 'report_resolved',
        payload: { message: 'We removed the spam listing.' },
      }),
      t,
      'Someone',
    );
    expect(copy.title).toBe('notificationReportReviewedTitle');
    expect(copy.body).toBe('We removed the spam listing.');
    expect(copy.body).not.toMatch(/reporter|internal/i);
  });

  it('shows the owner message on hide without reporter identity', () => {
    const copy = notificationCopy(
      base({
        type: 'content_hidden',
        payload: { message: 'This place violated community guidelines.' },
      }),
      t,
      'Admin Name',
    );
    expect(copy.title).toBe('notificationContentHiddenTitle');
    expect(copy.body).toBe('This place violated community guidelines.');
    expect(copy.body).not.toContain('Admin Name');
  });

  it('uses restore message for the owner', () => {
    const copy = notificationCopy(
      base({
        type: 'content_restored',
        payload: { message: 'Your place is visible again.' },
      }),
      t,
      'Owner',
    );
    expect(copy.body).toBe('Your place is visible again.');
  });

  it('notifies the place owner when a suggestion is received', () => {
    const copy = notificationCopy(
      base({ type: 'place_suggestion_received' }),
      t,
      'Alex',
    );
    expect(copy.title).toBe('notificationPlaceSuggestionReceivedTitle');
    expect(copy.body).toBe('notificationPlaceSuggestionReceived');
  });
});
