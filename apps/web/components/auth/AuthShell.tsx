'use client';

import Link from 'next/link';
import { Fragment, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '@/components/brand/BrandMark';
import { cn } from '@/lib/utils';

type AuthShellProps = {
  children: React.ReactNode;
  title: string;
  description?: string;
  className?: string;
};

const FOOTER_LINKS = [
  { href: '/contact', key: 'footerContact' as const },
  { href: '/help', key: 'footerHelp' as const },
  { href: '/about', key: 'navAbout' as const },
  { href: '/terms', key: 'footerTerms' as const },
  { href: '/privacy', key: 'footerPrivacy' as const },
  { href: '/cookies', key: 'footerCookies' as const },
] as const;

/**
 * Two-column editorial auth layout (desktop 50/50) / single column (mobile).
 * Fixed to the viewport so only the form column scrolls — never the document.
 */
export function AuthShell({ children, title, description, className }: AuthShellProps) {
  const { t } = useTranslation(['auth', 'common', 'marketing']);
  const year = new Date().getFullYear();

  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
    };
  }, []);

  return (
    <div className="fixed inset-0 z-0 flex overflow-hidden bg-[var(--color-canvas)]">
      <div className="grid min-h-0 w-full flex-1 lg:grid-cols-2">
        <aside className="relative hidden min-h-0 overflow-hidden lg:flex lg:flex-col lg:p-10 xl:p-12">
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 20% 15%, rgba(168,217,108,0.32), transparent 42%), radial-gradient(ellipse at 85% 75%, rgba(23,76,60,0.45), transparent 55%), linear-gradient(160deg, #174C3C 0%, #123D30 48%, #242820 100%)',
            }}
            aria-hidden
          />
          {/* Decorative earth — lightweight GIF, not Mapbox */}
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            aria-hidden
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/earth.gif"
              alt=""
              className="h-[min(68vh,520px)] w-[min(68vh,520px)] max-w-[88%] translate-y-6 object-contain opacity-[0.5] mix-blend-screen"
            />
          </div>
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#174C3C]/55 via-transparent to-[#123D30]/90"
            aria-hidden
          />

          <div className="relative z-10 shrink-0">
            <BrandMark
              size="md"
              priority
              wordmarkClassName="text-white"
              className="cursor-pointer gap-3"
            />
          </div>

          <div className="relative z-10 mx-auto flex min-h-0 flex-1 max-w-xl flex-col items-center justify-center px-4 text-center">
            <h1 className="text-3xl font-semibold tracking-tight text-balance text-white xl:text-4xl">
              {t('auth:brandHeadline')}
            </h1>
            <p className="mt-5 text-base leading-relaxed text-pretty text-white/85 xl:text-lg">
              {t('auth:brandBody')}
            </p>
          </div>

          <p className="relative z-10 shrink-0 text-center font-logo text-sm tracking-wide text-white/55 uppercase">
            {t('common:copyrightLine', { year, name: t('common:appName') })}
          </p>
        </aside>

        <main className="min-h-0 overflow-y-auto overscroll-contain bg-[var(--color-canvas)] px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-10 lg:px-10">
          <div className="flex min-h-full flex-col">
            <div className="mb-6 flex shrink-0 items-center lg:hidden">
              <BrandMark priority className="cursor-pointer" />
            </div>

            <div className={cn('mx-auto my-auto w-full max-w-md py-6', className)}>
              <h2 className="text-xl font-semibold break-words text-[var(--color-ink)] sm:text-2xl">
                {title}
              </h2>
              {description ? (
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-body)]">{description}</p>
              ) : null}
              <div className="mt-8">{children}</div>
            </div>

            <div className="relative z-10 mt-auto flex w-full shrink-0 flex-col items-center gap-2 bg-[var(--color-canvas)] pt-8 text-xs text-[var(--color-muted)]">
              <nav
                className="flex max-w-full flex-nowrap items-center justify-center gap-x-2 overflow-x-auto whitespace-nowrap [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                aria-label="Site"
              >
                {FOOTER_LINKS.map((link, index) => (
                  <Fragment key={link.href}>
                    {index > 0 ? (
                      <span aria-hidden className="shrink-0 text-[var(--color-border-strong)]">
                        ·
                      </span>
                    ) : null}
                    <Link
                      href={link.href}
                      className="shrink-0 transition hover:text-[var(--color-ink)] focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]"
                    >
                      {t(`marketing:${link.key}`)}
                    </Link>
                  </Fragment>
                ))}
              </nav>
              <p className="lg:hidden">
                {t('common:copyrightLine', { year, name: t('common:appName') })}
              </p>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
