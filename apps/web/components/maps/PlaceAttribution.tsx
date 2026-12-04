'use client';

import { useTranslation } from 'react-i18next';
import { UserAvatar } from '@/components/ui/user-avatar';
import { formatRelativeTime } from '@/lib/format-relative-time';
import type { PlacePerson } from '@/lib/places';
import { cn } from '@/lib/utils';

type AttributionLineProps = {
  person: PlacePerson;
  labelKey: 'createdBy' | 'lastUpdatedBy' | 'lastContributedBy';
  at: string | null;
};

function AttributionLine({ person, labelKey, at }: AttributionLineProps) {
  const { t, i18n } = useTranslation('places');
  const relative = formatRelativeTime(at, i18n.language);

  return (
    <div className="flex min-w-0 items-center gap-2">
      <UserAvatar name={person.displayName} imageUrl={person.avatarUrl} size="xs" />
      <p className="min-w-0 truncate text-sm leading-snug text-[var(--color-muted)]">
        <span>{t(labelKey, { name: person.displayName })}</span>
        {relative ? (
          <>
            <span aria-hidden className="text-[var(--color-subtle)]">
              {' '}
              ·{' '}
            </span>
            <time dateTime={at ?? undefined}>{relative}</time>
          </>
        ) : null}
      </p>
    </div>
  );
}

export type PlaceAttributionProps = {
  createdBy: PlacePerson | null;
  createdAt: string | null;
  updatedBy: PlacePerson | null;
  updatedAt: string | null;
  /** Latest community note/photo contributor (posts), not passive interactions. */
  lastContributedBy: PlacePerson | null;
  lastContributedAt: string | null;
  /**
   * When true, skip the "Created by" row (already shown on the card header)
   * but still use creator id to dedupe updater/contributor lines.
   */
  hideCreatedBy?: boolean;
  className?: string;
};

/**
 * Place history attribution — creator, core-field updater, and community contributor.
 * Skips lines when data is missing; never fabricates people or times.
 */
export function PlaceAttribution({
  createdBy,
  createdAt,
  updatedBy,
  updatedAt,
  lastContributedBy,
  lastContributedAt,
  hideCreatedBy = false,
  className,
}: PlaceAttributionProps) {
  const showUpdater =
    Boolean(updatedBy) && (!createdBy || updatedBy!.id !== createdBy.id);

  const showContributor =
    Boolean(lastContributedBy) &&
    (!createdBy || lastContributedBy!.id !== createdBy.id) &&
    (!showUpdater || lastContributedBy!.id !== updatedBy!.id);

  const showCreated = Boolean(createdBy) && !hideCreatedBy;

  if (!showCreated && !showUpdater && !showContributor) return null;

  return (
    <div className={cn('space-y-1.5', className)}>
      {showCreated && createdBy ? (
        <AttributionLine person={createdBy} labelKey="createdBy" at={createdAt} />
      ) : null}
      {showUpdater && updatedBy ? (
        <AttributionLine person={updatedBy} labelKey="lastUpdatedBy" at={updatedAt} />
      ) : null}
      {showContributor && lastContributedBy ? (
        <AttributionLine
          person={lastContributedBy}
          labelKey="lastContributedBy"
          at={lastContributedAt}
        />
      ) : null}
    </div>
  );
}
