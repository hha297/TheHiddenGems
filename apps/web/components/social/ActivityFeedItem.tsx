'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { UserIdentity } from '@/components/social/UserIdentity';
import { formatRelativeTime } from '@/lib/format-relative-time';
import type { ActivityFeedItem as ActivityFeedItemType } from '@/lib/social/types';
import { cn } from '@/lib/utils';

type ActivityFeedItemProps = {
  item: ActivityFeedItemType;
  className?: string;
};

export function ActivityFeedItem({ item, className }: ActivityFeedItemProps) {
  const { t, i18n } = useTranslation(['social', 'places']);

  const activityText =
    item.eventType === 'place_created'
      ? t('social:activityAddedPlace')
      : item.place
        ? t('social:activitySharedContribution', { place: item.place.name })
        : t('social:activitySharedContribution', { place: t('places:place', { defaultValue: 'a place' }) });

  const placeHref = item.place ? `/places/${encodeURIComponent(item.place.slug)}` : null;
  const location = item.place
    ? [item.place.locality, item.place.region, item.place.countryCode].filter(Boolean).join(', ')
    : null;

  return (
    <article
      className={cn(
        'overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <UserIdentity
          username={item.actor.username}
          displayName={item.actor.displayName}
          avatarUrl={item.actor.avatarUrl}
          size="md"
        />
        {formatRelativeTime(item.createdAt, i18n.language) ? (
          <time
            dateTime={item.createdAt}
            className="text-xs text-[var(--color-muted)]"
          >
            {formatRelativeTime(item.createdAt, i18n.language)}
          </time>
        ) : null}
      </div>

      {placeHref && item.place ? (
        <Link href={placeHref} className="group block">
          {item.place.coverUrl ? (
            <div
              className="aspect-[16/9] w-full bg-[var(--color-surface-soft)]"
              style={{
                backgroundImage: `url(${item.place.coverUrl})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            />
          ) : (
            <div className="aspect-[16/9] w-full bg-[var(--color-surface-soft)]" />
          )}
          <div className="space-y-1 px-4 py-3">
            <p className="text-sm text-[var(--color-body)]">
              <span className="font-semibold text-[var(--color-ink)]">{item.actor.displayName}</span>{' '}
              {activityText}
            </p>
            <p className="text-base font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-primary)]">
              {item.place.name}
            </p>
            {location ? <p className="text-xs text-[var(--color-muted)]">{location}</p> : null}
            <p className="text-xs font-semibold text-[var(--color-primary)]">{t('social:viewPlace')}</p>
          </div>
        </Link>
      ) : (
        <div className="px-4 pb-4">
          <p className="text-sm text-[var(--color-body)]">{activityText}</p>
        </div>
      )}
    </article>
  );
}