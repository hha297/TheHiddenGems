'use client';

import { useTranslation } from 'react-i18next';
import { ActivityFeed } from '@/components/social/ActivityFeed';
import { SoftAuthGate } from '@/components/social/SoftAuthGate';
import { SiteHeader } from '@/components/layout/SiteHeader';

export default function FeedPage() {
  const { t } = useTranslation('social');

  return (
    <>
      <SiteHeader contextLabel={t('feedTitle')} />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <h1 className="mb-6 text-2xl font-semibold text-[var(--color-ink)]">{t('feedTitle')}</h1>
        <SoftAuthGate title={t('feedTitle')} description={t('feedEmptyNoFollowsBody')}>
          <ActivityFeed />
        </SoftAuthGate>
      </main>
    </>
  );
}