'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '@/components/brand/BrandMark';
import { cn } from '@/lib/utils';

type AuthShellProps = {
  children: React.ReactNode;
  title: string;
  description?: string;
  className?: string;
};

/**
 * Two-column editorial auth layout (desktop 50/50) / single column (mobile).
 * No Mapbox — static brand panel + earth.gif only.
 */
export function AuthShell({ children, title, description, className }: AuthShellProps) {
  const { t } = useTranslation(['auth', 'common']);

  return (
    <div className="min-h-[100dvh] bg-[var(--color-canvas)]">
      <div className="grid min-h-[100dvh] lg:grid-cols-2">
        <aside className="relative hidden min-h-[100dvh] overflow-hidden lg:flex lg:flex-col lg:p-10 xl:p-12">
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

          <div className="relative z-10">
            <BrandMark
              size="md"
              priority
              wordmarkClassName="text-white"
              className="cursor-pointer gap-3"
            />
          </div>

          <div className="relative z-10 mx-auto flex flex-1 max-w-xl flex-col items-center justify-center px-4 text-center">
            <h1 className="text-3xl font-semibold tracking-tight text-balance text-white xl:text-4xl">
              {t('auth:brandHeadline')}
            </h1>
            <p className="mt-5 text-base leading-relaxed text-pretty text-white/85 xl:text-lg">
              {t('auth:brandBody')}
            </p>
          </div>

          <p className="relative z-10 text-center text-xs text-white/45">{t('common:appName')}</p>
        </aside>

        <main className="flex max-h-[100dvh] flex-col overflow-y-auto px-4 py-6 sm:px-8 sm:py-10 lg:px-10">
          <div className="mb-8 flex items-center justify-between gap-3 lg:mb-10">
            <BrandMark priority className="cursor-pointer lg:hidden" />
            <Link
              href="/"
              className="ml-auto cursor-pointer text-sm font-semibold text-[var(--color-primary)] hover:underline"
            >
              {t('auth:backToMap')}
            </Link>
          </div>

          <div className={cn('mx-auto w-full max-w-md flex-1 pb-8', className)}>
            <h2 className="text-2xl font-semibold text-[var(--color-ink)]">{title}</h2>
            {description ? (
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-body)]">{description}</p>
            ) : null}
            <div className="mt-8">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
