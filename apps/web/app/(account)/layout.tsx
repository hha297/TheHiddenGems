'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { persistAuthReturn, useAuth } from '@/components/providers/AuthProvider';
import { buildAuthHref } from '@/lib/auth/redirect';

/** Public/unlisted collection detail is readable without auth (RLS still applies). */
const PUBLIC_COLLECTION_DETAIL = /^\/collections\/[^/]+$/;

export default function AccountSectionLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation(['common']);
  const { ready, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const publicCollectionDetail = PUBLIC_COLLECTION_DETAIL.test(pathname);

  useEffect(() => {
    if (!ready || isAuthenticated || publicCollectionDetail) return;
    persistAuthReturn({ path: pathname });
    router.replace(buildAuthHref('/sign-in', { next: pathname }));
  }, [ready, isAuthenticated, pathname, router, publicCollectionDetail]);

  if (!ready) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-sm text-[var(--color-muted)]">
        {t('common:loading')}
      </main>
    );
  }

  if (!isAuthenticated && !publicCollectionDetail) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-sm text-[var(--color-muted)]">
        {t('common:loading')}
      </main>
    );
  }

  return <>{children}</>;
}
