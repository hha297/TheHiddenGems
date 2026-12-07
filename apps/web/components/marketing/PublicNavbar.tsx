'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandMark';
import { AppContentContainer } from '@/components/layout/AppContentContainer';
import { LocaleSwitcher } from '@/components/layout/LocaleSwitcher';
import { useAuth } from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/', key: 'navExplore' as const },
  { href: '/collections', key: 'navCollections' as const },
  { href: '/how-it-works', key: 'navHowItWorks' as const },
  { href: '/about', key: 'navAbout' as const },
];

/**
 * Public chrome for scrollable information pages (about, help, legal, …).
 * Guest-oriented — map account chrome lives in AppNavbar / SiteHeader.
 */
export function PublicNavbar() {
  const { t } = useTranslation(['marketing', 'common']);
  const pathname = usePathname();
  const { locale, setLocale, theme, toggleTheme } = useAppChrome();
  const { ready, isAuthenticated } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuId = useId();

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-[50] border-b border-[var(--color-border)]/70 bg-[var(--color-surface)]/90 backdrop-blur-md">
      <AppContentContainer className="flex h-14 items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center">
          <BrandMark priority wordmarkClassName="hidden sm:inline" />
        </div>

        <nav
          className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 md:flex"
          aria-label={t('marketing:primaryNav')}
        >
          {NAV_LINKS.map((link) => {
            const active =
              link.href === '/'
                ? pathname === '/'
                : pathname === link.href || pathname.startsWith(`${link.href}/`);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  'inline-flex h-9 items-center rounded-[var(--radius-sm)] px-3 text-sm font-medium transition',
                  'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
                  active
                    ? 'text-[var(--color-primary)]'
                    : 'text-[var(--color-body)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]',
                )}
              >
                {t(`marketing:${link.key}`)}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <LocaleSwitcher locale={locale} onChange={setLocale} label={t('common:language')} size="sm" />

          <Button
            variant="ghost"
            size="icon"
            aria-label={theme === 'light' ? t('common:themeDark') : t('common:themeLight')}
            onClick={toggleTheme}
            className="h-9 w-9 min-h-9"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </Button>

          <div className="hidden items-center gap-2 sm:flex">
            {!ready ? (
              <span
                className="inline-flex h-9 w-36 animate-pulse rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)]"
                aria-hidden
              />
            ) : isAuthenticated ? (
              <Button asChild size="sm" className="h-9 min-h-9">
                <Link href="/">{t('marketing:navExplore')}</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="h-9 min-h-9">
                  <Link href="/sign-in">{t('marketing:navLogIn')}</Link>
                </Button>
                <Button asChild size="sm" className="h-9 min-h-9">
                  <Link href="/sign-up">{t('marketing:navGetStarted')}</Link>
                </Button>
              </>
            )}
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 min-h-9 md:hidden"
            aria-label={mobileOpen ? t('marketing:closeMenu') : t('marketing:openMenu')}
            aria-expanded={mobileOpen}
            aria-controls={menuId}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </AppContentContainer>

      {mobileOpen ? (
        <div
          id={menuId}
          className="border-t border-[var(--color-border)] bg-[var(--color-surface)] md:hidden"
        >
          <nav
            className="mx-auto flex max-w-[var(--max-width-content,1600px)] flex-col gap-1 px-4 py-4 sm:px-6"
            aria-label={t('marketing:primaryNav')}
          >
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-[var(--radius-sm)] px-3 py-3 text-base font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)]"
              >
                {t(`marketing:${link.key}`)}
              </Link>
            ))}
            <div className="mt-3 flex flex-col gap-2 border-t border-[var(--color-border)] pt-4">
              {!ready ? (
                <span
                  className="h-11 animate-pulse rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)]"
                  aria-hidden
                />
              ) : isAuthenticated ? (
                <Button asChild className="w-full">
                  <Link href="/">{t('marketing:navExplore')}</Link>
                </Button>
              ) : (
                <>
                  <Button asChild className="w-full">
                    <Link href="/sign-up">{t('marketing:navGetStarted')}</Link>
                  </Button>
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/sign-in">{t('marketing:navLogIn')}</Link>
                  </Button>
                </>
              )}
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
