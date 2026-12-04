'use client';

import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { CollectionsDiscoveryView } from '@/components/collections/CollectionsDiscoveryView';

function CollectionsDiscoveryFallback() {
  const { t } = useTranslation('common');
  return (
    <main className="mx-auto max-w-lg px-4 py-16 text-sm text-[var(--color-muted)]">
      {t('loading')}
    </main>
  );
}

export default function CollectionsDiscoveryPage() {
  return (
    <Suspense fallback={<CollectionsDiscoveryFallback />}>
      <CollectionsDiscoveryView />
    </Suspense>
  );
}
