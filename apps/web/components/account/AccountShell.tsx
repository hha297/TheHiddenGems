'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/profile', labelKey: 'myProfile' as const },
  { href: '/settings', labelKey: 'settings' as const },
] as const;

export function AccountShell({
  title,
  children,
  wide = false,
}: {
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const { t } = useTranslation(['auth', 'common']);
  const pathname = usePathname();

  return (
    <>
      <SiteHeader contextLabel={title} />
      <main className={cn('mx-auto px-4 py-8 sm:px-6', wide ? 'max-w-5xl' : 'max-w-lg')}>
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-[var(--color-ink)]">{title}</h1>
          <Link
            href="/"
            className="text-sm font-semibold text-[var(--color-primary)] hover:underline"
          >
            {t('auth:backToMap')}
          </Link>
        </div>

        <nav
          aria-label={t('common:settings')}
          className="mb-8 flex gap-1 overflow-x-auto border-b border-[var(--color-border)] pb-px"
        >
          {LINKS.map((link) => {
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
            const label =
              link.labelKey === 'settings' ? t('common:settings') : t(`auth:${link.labelKey}`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'shrink-0 rounded-t-[var(--radius-sm)] px-3 py-2.5 text-sm font-medium transition-colors min-h-11 inline-flex items-center',
                  active
                    ? 'border-b-2 border-[var(--color-primary)] text-[var(--color-ink)]'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]',
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        {children}
      </main>
    </>
  );
}
