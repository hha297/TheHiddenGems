'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { getMutualFollowersSummary } from '@/lib/social/mutual';

type MutualFollowersProps = {
  profileUserId: string;
};

export function MutualFollowers({ profileUserId }: MutualFollowersProps) {
  const { t } = useTranslation('social');
  const [summary, setSummary] = useState<Awaited<ReturnType<typeof getMutualFollowersSummary>> | null>(
    null,
  );

  useEffect(() => {
    let cancelled = false;
    void getMutualFollowersSummary(profileUserId)
      .then((data) => {
        if (!cancelled) setSummary(data);
      })
      .catch(() => {
        if (!cancelled) setSummary({ count: 0, users: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [profileUserId]);

  if (!summary || summary.count === 0) return null;

  const names = summary.users.map((u) => u.displayName);
  const remaining = summary.count - names.length;

  let line: string;
  if (names.length === 0) {
    line = t('mutualFollowers', { count: summary.count });
  } else if (remaining > 0) {
    line = t('mutualFollowersNamedMore', {
      names: names.join(', '),
      count: remaining,
    });
  } else {
    line = t('mutualFollowersNamed', { names: names.join(', ') });
  }

  return (
    <p className="text-sm text-[var(--color-muted)]">
      {names.length > 0 ? (
        <>
          {summary.users.map((user, index) => (
            <span key={user.id}>
              {index > 0 ? (index === names.length - 1 ? ' and ' : ', ') : null}
              <Link
                href={`/users/${encodeURIComponent(user.username)}`}
                className="font-medium text-[var(--color-ink)] hover:text-[var(--color-primary)]"
              >
                {user.displayName}
              </Link>
            </span>
          ))}
          {remaining > 0 ? ` ${t('mutualFollowers', { count: remaining }).toLowerCase()}` : null}
        </>
      ) : (
        line
      )}
    </p>
  );
}