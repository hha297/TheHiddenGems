'use client';

import type { ReactNode } from 'react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { cn } from '@/lib/utils';

/**
 * Shared chrome for account pages. No Profile/Settings tab switch —
 * those remain separate destinations.
 */
export function AccountShell({
  title,
  description,
  children,
  wide = false,
  leading,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  wide?: boolean;
  /** Rendered at the top of the page (above the title), e.g. back link. */
  leading?: ReactNode;
}) {
  return (
    <>
      <SiteHeader contextLabel={title} />
      <main className={cn('mx-auto px-4 py-8 sm:px-6', wide ? 'max-w-5xl' : 'max-w-3xl')}>
        {leading ? <div className="mb-4">{leading}</div> : null}
        <div className="mb-8 min-w-0">
          <h1 className="text-2xl font-semibold text-[var(--color-ink)]">{title}</h1>
          {description ? (
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[var(--color-muted)]">
              {description}
            </p>
          ) : null}
        </div>
        {children}
      </main>
    </>
  );
}
