'use client';

import type { ReactNode } from 'react';
import { Globe2, HelpCircle } from 'lucide-react';
import { SPECIAL_LOCATION } from '@/lib/geo/types';
import { cn } from '@/lib/utils';

type CountryFlagProps = {
  code: string;
  className?: string;
  title?: string;
};

function FlagFrame({
  className,
  title,
  children,
}: {
  className?: string;
  title?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-4 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[2px] bg-[var(--color-surface-soft)] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]',
        className,
      )}
      title={title}
      aria-hidden={title ? undefined : true}
    >
      {children}
    </span>
  );
}

/**
 * Country/territory flag.
 * Prefers locally bundled SVG modules from `country-flag-icons` when available;
 * falls back to flagcdn SVG (same asset source, no emoji gaps on Windows).
 */
export function CountryFlag({ code, className, title }: CountryFlagProps) {
  if (code === SPECIAL_LOCATION.unknown) {
    return (
      <FlagFrame className={className} title={title}>
        <HelpCircle className="h-3 w-3 text-[var(--color-muted)]" aria-hidden />
      </FlagFrame>
    );
  }
  if (code === SPECIAL_LOCATION.international) {
    return (
      <FlagFrame className={className} title={title}>
        <Globe2 className="h-3 w-3 text-[var(--color-muted)]" aria-hidden />
      </FlagFrame>
    );
  }

  const upper = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) {
    return (
      <FlagFrame className={className} title={title ?? upper}>
        <span className="text-[8px] font-bold tracking-wide text-[var(--color-muted)]">{upper.slice(0, 2)}</span>
      </FlagFrame>
    );
  }

  return (
    <FlagFrame className={className} title={title ?? upper}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://flagcdn.com/${upper.toLowerCase()}.svg`}
        alt=""
        className="block h-full w-full object-cover"
        loading="lazy"
        decoding="async"
      />
    </FlagFrame>
  );
}
