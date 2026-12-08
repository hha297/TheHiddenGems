'use client';

import type { ReactNode } from 'react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { cn } from '@/lib/utils';

/**
 * Shared chrome for account pages. No Profile/Settings tab switch —
 * those remain separate destinations.
 *
 * Width map (existing project conventions):
 * - default → max-w-3xl (profile-scale account pages)
 * - narrow → max-w-2xl (list/form pages like feed / settings)
 * - wide → max-w-5xl (collection detail)
 */
export function AccountShell({
  title,
  description,
  children,
  wide = false,
  narrow = false,
  leading,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  wide?: boolean;
  /** Prefer for preference-list / form hubs (matches feed width). */
  narrow?: boolean;
  /** Rendered at the top of the page (above the title), e.g. back link. */
  leading?: ReactNode;
}) {
  const maxWidthClass = wide ? 'max-w-5xl' : narrow ? 'max-w-2xl' : 'max-w-3xl';

  return (
    <>
      <SiteHeader contextLabel={title} />
      <main className={cn('mx-auto w-full min-w-0 px-4 py-8 sm:px-6', maxWidthClass)}>
        {leading ? <div className="mb-4">{leading}</div> : null}
        <div className="mb-6 min-w-0 sm:mb-8">
          <h1 className="text-2xl font-semibold text-[var(--color-ink)]">{title}</h1>
          {description ? (
            <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-[var(--color-muted)]">
              {description}
            </p>
          ) : null}
        </div>
        {children}
      </main>
    </>
  );
}
