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
        'scroll-mt-8 min-w-0 rounded-[var(--radius-md)] border bg-[var(--color-surface)] p-4 sm:p-5',
        danger
          ? 'border-[var(--color-danger)]/30'
          : 'border-[var(--color-border)]',
        className,
      )}
    >
      <header className="mb-4">
        <h2
          className={cn(
            'text-base font-semibold',
            danger ? 'text-[var(--color-danger)]' : 'text-[var(--color-ink)]',
          )}
        >
          {title}
        </h2>
        {description ? (
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-[var(--color-muted)]">
            {description}
          </p>
        ) : null}
      </header>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
