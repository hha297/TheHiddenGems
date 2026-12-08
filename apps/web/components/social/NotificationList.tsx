'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { UserAvatar } from '@/components/ui/user-avatar';
import { formatRelativeTime } from '@/lib/format-relative-time';
import { notificationCopy } from '@/lib/social/notification-copy';
import type { NotificationItem } from '@/lib/social/types';
import { cn } from '@/lib/utils';

type NotificationListProps = {
  items: NotificationItem[];
  compact?: boolean;
  onSelect?: (item: NotificationItem) => void;
};

function hrefFor(item: NotificationItem): string | null {
  if (item.type === 'new_follower' && item.actor) {
    return `/users/${encodeURIComponent(item.actor.username)}`;
  }
  if (item.type === 'followed_place' || item.type === 'followed_contribution') {
    return '/feed';
  }
  if (
    item.type === 'content_hidden' ||
    item.type === 'content_removed' ||
    item.type === 'content_restored'
  ) {
    return '/notifications';
  }
  if (
    item.type === 'report_reviewed_action' ||
    item.type === 'report_reviewed_no_action' ||
    item.type === 'report_closed' ||
    item.type === 'report_resolved' ||
    item.type === 'report_dismissed'
  ) {
    return '/notifications';
  }
  if (item.type === 'place_suggestion_admin_review') {
    const reviewPath =
      typeof item.payload?.reviewPath === 'string' ? item.payload.reviewPath.trim() : '';
    return reviewPath || '/admin/moderation?tab=suggestions';
  }
  if (
    item.type === 'place_suggestion_received' ||
    item.type === 'place_suggestion_approved' ||
    item.type === 'place_suggestion_rejected' ||
    item.type === 'place_suggestion_applied' ||
    item.type === 'place_suggestion_declined' ||
    item.type === 'place_suggestion_conflict' ||
    item.type === 'place_verified' ||
    item.type === 'place_verification_revoked' ||
    item.type === 'place_needs_review' ||
    item.type === 'content_report_reviewed'
  ) {
    const slug =
      typeof item.payload?.placeSlug === 'string' ? item.payload.placeSlug.trim() : '';
    if (slug) return `/places/${encodeURIComponent(slug)}`;
    return '/notifications';
  }
  return null;
}

export function NotificationList({ items, compact = false, onSelect }: NotificationListProps) {
  const { t, i18n } = useTranslation('social');

  if (items.length === 0) {
    return (
      <div className={cn('px-4 py-8 text-center', compact && 'py-6')}>
        <p className="text-sm font-semibold text-[var(--color-ink)]">{t('notificationsEmptyTitle')}</p>
        <p className="mt-2 text-xs text-[var(--color-muted)]">{t('notificationsEmptyBody')}</p>
      </div>
    );
  }

  return (
    <ul className={cn(compact ? 'max-h-[min(24rem,70vh)] overflow-y-auto' : undefined)}>
      {items.map((item) => {
        const name = item.actor?.displayName ?? t('notifications');
        const copy = notificationCopy(
          item,
          (key, options) => String(t(key, options)),
          name,
        );
        const href = hrefFor(item);

        const content = (
          <>
            {item.actor ? (
              <UserAvatar
                name={item.actor.displayName}
                imageUrl={item.actor.avatarUrl}
                size={compact ? 'sm' : 'md'}
              />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-soft)] text-xs text-[var(--color-muted)]">
                ·
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span
                className={cn(
                  'block text-sm leading-snug text-[var(--color-body)]',
                  !item.isRead && 'font-medium text-[var(--color-ink)]',
                )}
              >
                <span className="block font-semibold text-[var(--color-ink)]">{copy.title}</span>
                <span className="mt-0.5 block">{copy.body}</span>
              </span>
              {formatRelativeTime(item.createdAt, i18n.language) ? (
                <time
                  dateTime={item.createdAt}
                  className="mt-1 block text-xs text-[var(--color-muted)]"
                >
                  {formatRelativeTime(item.createdAt, i18n.language)}
                </time>
              ) : null}
            </span>
            {!item.isRead ? (
              <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-[var(--color-primary)]" aria-hidden />
            ) : null}
          </>
        );

        return (
          <li
            key={item.id}
            className={cn(
              'border-b border-[var(--color-border)]/60 last:border-0',
              !item.isRead && 'bg-[var(--color-primary-soft)]/40',
            )}
          >
            {href ? (
              <Link
                href={href}
                className="flex items-start gap-3 px-4 py-3 hover:bg-[var(--color-surface-soft)]"
                onClick={() => onSelect?.(item)}
              >
                {content}
              </Link>
            ) : (
              <button
                type="button"
                className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-[var(--color-surface-soft)]"
                onClick={() => onSelect?.(item)}
              >
                {content}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
