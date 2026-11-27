'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AuthDialog } from '@/components/auth/AuthDialog';
import { useAuth } from '@/components/providers/AuthProvider';

export default function AccountSectionLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation(['auth', 'common']);
  const { ready, isAuthenticated } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);

  useEffect(() => {
    if (ready && !isAuthenticated) setAuthOpen(true);
  }, [ready, isAuthenticated]);

  if (!ready) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-sm text-[var(--color-muted)]">
        {t('common:loading')}
      </main>
    );
  }

  if (!isAuthenticated) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16">
        <h1 className="text-2xl font-semibold text-[var(--color-ink)]">{t('auth:signInRequired')}</h1>
        <p className="mt-2 text-sm text-[var(--color-body)]">{t('auth:signInBody')}</p>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            className="inline-flex h-11 items-center rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-4 text-sm font-semibold text-[var(--color-on-primary)]"
            onClick={() => setAuthOpen(true)}
          >
            {t('common:signIn')}
          </button>
          <Link
            href="/"
            className="inline-flex h-11 items-center rounded-[var(--radius-sm)] border border-[var(--color-border)] px-4 text-sm font-semibold"
          >
            {t('common:map')}
          </Link>
        </div>
        <AuthDialog open={authOpen} onOpenChange={setAuthOpen} />
      </main>
    );
  }

  return <>{children}</>;
}
