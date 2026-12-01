'use client';

import { useTranslation } from 'react-i18next';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, Moon, Sun } from 'lucide-react';
import { LOCALE_META, SUPPORTED_LOCALES, type AppLocale } from '@hiddengems/i18n';
import { BrandMark } from '@/components/brand/BrandMark';
import { AccountMenu } from '@/components/layout/AccountMenu';
import { NotificationBell } from '@/components/social/NotificationBell';
import { Button } from '@/components/ui/button';
import { LocaleFlag } from '@/components/ui/locale-flag';
import { useAppChrome } from '@/components/providers/AppProviders';
import { cn } from '@/lib/utils';

type SiteHeaderProps = {
  /** Optional crumb next to the brand (e.g. place name). */
  contextLabel?: string | null;
};

/**
 * Global chrome for content pages (place detail, etc.).
 * Logo returns to the map; no separate Back to Map control.
 */
export function SiteHeader({ contextLabel }: SiteHeaderProps) {
  const { t } = useTranslation(['common']);
  const { locale, setLocale, theme, toggleTheme } = useAppChrome();

  return (
    <header className="sticky top-0 z-[50] border-b border-[var(--color-border)]/70 bg-[var(--color-surface)]/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <BrandMark priority wordmarkClassName="hidden sm:inline" />
          {contextLabel ? (
            <>
              <span className="hidden text-[var(--color-border-strong)] sm:inline" aria-hidden>
                /
              </span>
              <p className="hidden min-w-0 truncate text-sm text-[var(--color-muted)] md:block">
                {contextLabel}
              </p>
            </>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <LocaleMenu locale={locale} onChange={setLocale} label={t('common:language')} />

          <Button
            variant="ghost"
            size="icon"
            aria-label={theme === 'light' ? t('common:themeDark') : t('common:themeLight')}
            onClick={toggleTheme}
            className="h-9 w-9 min-h-9"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </Button>

          <NotificationBell />
          <AccountMenu />
        </div>
      </div>
    </header>
  );
}

function LocaleMenu({
  locale,
  onChange,
  label,
}: {
  locale: AppLocale;
  onChange: (locale: AppLocale) => void;
  label: string;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            'inline-flex h-9 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] px-2',
            'text-[var(--color-body)] transition',
            'hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-primary)]',
            'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
          )}
        >
          <LocaleFlag locale={locale} className="h-3.5 w-[21px] rounded-[1px]" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-[60] w-52 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-[var(--shadow-medium)]"
        >
          {SUPPORTED_LOCALES.map((code) => {
            const selected = code === locale;
            return (
              <DropdownMenu.Item
                key={code}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] px-2.5 py-2.5 text-sm outline-none',
                  selected
                    ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)]',
                )}
                onSelect={() => onChange(code as AppLocale)}
              >
                <LocaleFlag locale={code as AppLocale} className="h-4 w-6 rounded-[2px]" />
                <span className="min-w-0 flex-1 font-medium">{LOCALE_META[code].nativeName}</span>
                {selected ? <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} aria-hidden /> : null}
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
