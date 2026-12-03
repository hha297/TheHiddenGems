'use client';

import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '@/components/brand/BrandMark';
import { PublicFooter } from '@/components/marketing/PublicFooter';
import { cn } from '@/lib/utils';

type AuthShellProps = {
  children: React.ReactNode;
  title: string;
  description?: string;
  className?: string;
};

/**
 * Two-column editorial auth layout (desktop 50/50) / single column (mobile).
 * Fixed to the viewport so only the form column scrolls — never the document.
 */
export function AuthShell({ children, title, description, className }: AuthShellProps) {
  const { t } = useTranslation(['auth', 'common']);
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

        <main className="flex min-h-0 flex-col overflow-y-auto overscroll-contain">
          <div className="flex flex-1 flex-col px-4 py-6 sm:px-8 sm:py-10 lg:px-10">
            <div className="mb-8 flex shrink-0 items-center lg:mb-10 lg:hidden">
              <BrandMark priority className="cursor-pointer" />
            </div>

            <div className={cn('mx-auto w-full max-w-md pb-10', className)}>
              <h2 className="text-xl font-semibold break-words text-[var(--color-ink)] sm:text-2xl">
                {title}
              </h2>
              {description ? (
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-body)]">{description}</p>
              ) : null}
              <div className="mt-8">{children}</div>
            </div>
          </div>

          <div className="mt-auto shrink-0 border-t border-[var(--color-border)] bg-[var(--color-surface)]">
            <PublicFooter />
          </div>
        </main>
      </div>
    </div>
  );
}
