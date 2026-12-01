'use client';

import { useTranslation } from 'react-i18next';
import { useAuth } from '@/components/providers/AuthProvider';

export default function ProfilePage() {
  const { t } = useTranslation(['auth', 'common']);
  const { user, profile } = useAuth();
  const name = profile?.displayName || profile?.username || user?.email;

  return (
    <main className="mx-auto max-w-lg px-4 py-10">
      <h1 className="text-2xl font-semibold text-[var(--color-ink)]">{t('auth:myProfile')}</h1>
      <p className="mt-2 text-sm text-[var(--color-body)]">{name}</p>
      {user?.email ? <p className="mt-1 text-sm text-[var(--color-muted)]">{user.email}</p> : null}
    </main>
  );
}
