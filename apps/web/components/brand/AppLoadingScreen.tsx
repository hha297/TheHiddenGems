'use client';

import Image from 'next/image';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAppChrome } from '@/components/providers/AppProviders';
import { cn } from '@/lib/utils';

type Props = {
  className?: string;
  /** Compact inline variant for nested panels; default is full-page centered. */
  compact?: boolean;
  label?: string;
};

/**
 * Branded loading state: logo + wave-letter “Loading” + spinner.
 */
export function AppLoadingScreen({ className, compact = false, label }: Props) {
  const { t } = useTranslation(['common']);
  const { theme } = useAppChrome();
  const text = label ?? t('common:loading').replace(/[.…]+$/u, '');
  const letters = Array.from(text);
  const logoSrc = theme === 'dark' ? '/logo-accent.jpeg' : '/logo.png';
  const dim = compact ? 40 : 56;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn(
        'flex flex-col items-center justify-center text-center',
        compact ? 'gap-3 py-10' : 'min-h-[50vh] gap-5 px-4 py-16',
        className,
      )}
    >
      <div className="relative">
        <Image
          src={logoSrc}
          alt=""
          width={dim}
          height={dim}
          className="rounded-[var(--radius-sm)]"
          priority
        />
        <span
          className="pointer-events-none absolute inset-0 rounded-[var(--radius-sm)] bg-[var(--color-primary)]/15 animate-pulse"
          aria-hidden
        />
      </div>

      <p className="font-logo text-lg tracking-[0.18em] text-[var(--color-primary)] sm:text-xl">
        {letters.map((letter, index) => (
          <span
            key={`${letter}-${index}`}
            className="inline-block animate-[loading-letter-wave_1.2s_ease-in-out_infinite]"
            style={{ animationDelay: `${index * 0.07}s` }}
          >
            {letter === ' ' ? '\u00A0' : letter}
          </span>
        ))}
      </p>

      <Loader2
        className={cn(
          'animate-spin text-[var(--color-primary)]',
          compact ? 'h-5 w-5' : 'h-6 w-6',
        )}
        aria-hidden
      />
      <span className="sr-only">{t('common:loading')}</span>
    </div>
  );
}
