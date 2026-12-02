'use client';

import { cn } from '@/lib/utils';

type Props = {
  id: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
  danger?: boolean;
};

export function SettingsSection({
  id,
  title,
  description,
  children,
  className,
  danger = false,
}: Props) {
  return (
    <section
      id={id}
      className={cn(
        'scroll-mt-8 rounded-[var(--radius-md)] border bg-[var(--color-surface)] p-5 sm:p-6',
        danger
          ? 'border-[var(--color-danger)]/30'
          : 'border-[var(--color-border)]',
        className,
      )}
    >
      <header className="mb-5">
        <h2
          className={cn(
            'text-base font-semibold',
            danger ? 'text-[var(--color-danger)]' : 'text-[var(--color-ink)]',
          )}
        >
          {title}
        </h2>
        {description ? (
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-muted)]">
            {description}
          </p>
        ) : null}
      </header>
      {children}
    </section>
  );
}
