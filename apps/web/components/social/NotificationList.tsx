'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { UserAvatar } from '@/components/ui/user-avatar';
import { formatRelativeTime } from '@/lib/format-relative-time';
import type { NotificationItem } from '@/lib/social/types';
import { cn } from '@/lib/utils';

type NotificationListProps = {
  items: NotificationItem[];
  compact?: boolean;
  onSelect?: (item: NotificationItem) => void;
};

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
        const body =
          item.type === 'new_follower'
            ? t('notificationNewFollower', { name })
            : item.type === 'followed_place'
              ? t('notificationFollowedPlace', { name })
              : t('notificationFollowedContribution', { name });

        const href =
          item.type === 'new_follower' && item.actor
            ? `/users/${encodeURIComponent(item.actor.username)}`
            : item.type !== 'new_follower'
              ? '/feed'
              : null;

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
                {body}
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