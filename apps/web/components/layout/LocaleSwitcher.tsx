'use client';

import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check } from 'lucide-react';
import { LOCALE_META, SUPPORTED_LOCALES, type AppLocale } from '@hiddengems/i18n';
import { LocaleFlag } from '@/components/ui/locale-flag';
import { cn } from '@/lib/utils';

type LocaleSwitcherProps = {
  locale: AppLocale;
  onChange: (locale: AppLocale) => void;
  label: string;
  /** Slightly taller hit target for marketing chrome. */
  size?: 'sm' | 'md';
  className?: string;
};

export function LocaleSwitcher({
  locale,
  onChange,
  label,
  size = 'md',
  className,
}: LocaleSwitcherProps) {
  const hit = size === 'sm' ? 'h-9 px-2' : 'h-10 px-2';

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            'inline-flex cursor-pointer items-center justify-center rounded-[var(--radius-sm)]',
            'text-[var(--color-body)] transition',
            'hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-primary)]',
            'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
            'data-[state=open]:bg-[var(--color-surface-soft)] data-[state=open]:text-[var(--color-primary)]',
            hit,
            className,
          )}
        >
          <LocaleFlag locale={locale} className="h-3.5 w-[21px] rounded-[1px]" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-[60] flex w-56 flex-col gap-1 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-[var(--shadow-medium)]"
        >
          {SUPPORTED_LOCALES.map((code) => {
            const selected = code === locale;
            return (
              <DropdownMenu.Item
                key={code}
                className={cn(
                  'flex min-h-11 shrink-0 cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] px-3 py-2.5 text-sm leading-none outline-none',
                  'text-[var(--color-ink)]',
                  'data-[highlighted]:bg-[var(--color-surface-soft)] data-[highlighted]:text-[var(--color-ink)]',
                  selected &&
                    'bg-[var(--color-primary-soft)] text-[var(--color-primary)] data-[highlighted]:bg-[var(--color-primary-soft)] data-[highlighted]:text-[var(--color-primary)]',
                )}
                onSelect={() => onChange(code as AppLocale)}
              >
                <LocaleFlag locale={code as AppLocale} className="h-4 w-6 rounded-[2px]" />
                <span className="min-w-0 flex-1 truncate font-medium leading-none">
                  {LOCALE_META[code].nativeName}
                </span>
                {selected ? (
                  <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} aria-hidden />
                ) : (
                  <span className="h-3.5 w-3.5 shrink-0" aria-hidden />
                )}
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
