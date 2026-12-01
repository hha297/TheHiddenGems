'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { UserListItem } from '@/components/social/UserListItem';
import { Button } from '@/components/ui/button';
import { listSuggestedPeople } from '@/lib/social/follows';

type SuggestedPeopleProps = {
  limit?: number;
  className?: string;
};

export function SuggestedPeople({ limit = 6, className }: SuggestedPeopleProps) {
  const { t } = useTranslation(['social', 'common']);
  const [people, setPeople] = useState<Awaited<ReturnType<typeof listSuggestedPeople>>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void listSuggestedPeople(limit)
      .then((rows) => {
        if (!cancelled) setPeople(rows);
      })
      .catch(() => {
        if (!cancelled) setPeople([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [limit]);

  if (loading) {
    return <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>;
  }

  if (people.length === 0) return null;

  return (
    <section className={className}>
      <div>
        <h2 className="text-base font-semibold text-[var(--color-ink)]">{t('social:suggestedPeople')}</h2>
        <p className="mt-1 text-sm text-[var(--color-muted)]">{t('social:suggestedPopular')}</p>
      </div>
      <ul className="mt-4 divide-y divide-[var(--color-border)]/60 rounded-[var(--radius-md)] border border-[var(--color-border)] px-4">
        {people.map((person) => (
          <li key={person.id}>
            <UserListItem
              user={person}
              showFollow
            />
            <p className="pb-2 pl-[3.25rem] text-xs text-[var(--color-muted)]">
              {t('social:suggestedPlacesCount', { count: person.placesCount })}
            </p>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <Button type="button" variant="outline" size="sm" asChild>
          <Link href="/">{t('social:discoverPeople')}</Link>
        </Button>
      </div>
    </section>
  );
}