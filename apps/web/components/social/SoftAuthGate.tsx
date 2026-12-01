'use client';

import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { persistAuthReturn, useAuth } from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { buildAuthHref } from '@/lib/auth/redirect';

type SoftAuthGateProps = {
  children: ReactNode;
  title?: string;
  description?: string;
};

/**
 * Shows a sign-in prompt for guests but keeps the page shell visible.
 */
export function SoftAuthGate({ children, title, description }: SoftAuthGateProps) {
  const { t } = useTranslation(['auth', 'common']);
  const router = useRouter();
  const { ready, isAuthenticated } = useAuth();

  if (!ready) {
    return <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>;
  }

  if (isAuthenticated) {
    return <>{children}</>;
  }

  function goAuth(mode: 'sign-in' | 'sign-up') {
    const path = typeof window !== 'undefined' ? window.location.pathname : '/';
    persistAuthReturn({ path });
    router.push(buildAuthHref(mode === 'sign-in' ? '/sign-in' : '/sign-up', { next: path }));
  }

  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-soft)] px-6 py-8 text-center">
      <h2 className="text-lg font-semibold text-[var(--color-ink)]">
        {title ?? t('auth:signInToContinueTitle')}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-[var(--color-muted)]">
        {description ?? t('auth:signInToContinueBody')}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button type="button" onClick={() => goAuth('sign-in')}>
          {t('common:signIn')}
        </Button>
        <Button type="button" variant="outline" onClick={() => goAuth('sign-up')}>
          {t('auth:createAccount')}
        </Button>
      </div>
    </div>
  );
}