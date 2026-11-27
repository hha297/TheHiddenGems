'use client';

import { useTranslation } from 'react-i18next';

export default function ContributionsPage() {
  const { t } = useTranslation('auth');
  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-2xl font-semibold text-[var(--color-ink)]">{t('myContributions')}</h1>
    </main>
  );
}
