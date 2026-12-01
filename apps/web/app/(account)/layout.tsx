'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { persistAuthReturn, useAuth } from '@/components/providers/AuthProvider';
import { buildAuthHref } from '@/lib/auth/redirect';

export default function AccountSectionLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation(['auth', 'common']);
  const { ready, isAuthenticated } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!ready || isAuthenticated) return;
    persistAuthReturn({ path: pathname });
    router.replace(buildAuthHref('/sign-in', { next: pathname }));
  }, [ready, isAuthenticated, pathname, router]);

  if (!ready || !isAuthenticated) {
    return (
      <main className="mx-auto max-w-lg px-4 py-16 text-sm text-[var(--color-muted)]">
        {t('common:loading')}
        <div className="mt-4">
          <Link href="/" className="font-semibold text-[var(--color-primary)] hover:underline">
            {t('auth:backToMap')}
          </Link>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
