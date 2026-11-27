'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown, Moon, Plus, Sun } from 'lucide-react';
import { LOCALE_META, SUPPORTED_LOCALES, type AppLocale } from '@hiddengems/i18n';
import { AccountMenu } from '@/components/layout/AccountMenu';
import { SearchField, type SearchHit } from '@/components/layout/SearchField';
import { Button } from '@/components/ui/button';
import { LocaleFlag } from '@/components/ui/locale-flag';
import { useAppChrome } from '@/components/providers/AppProviders';
import { cn } from '@/lib/utils';

type AppNavbarProps = {
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  onSearchSubmit: () => void;
  searchHits: SearchHit[];
  onSelectSearchHit: (hit: SearchHit) => void;
  onAddPlace: () => void;
};

export function AppNavbar({
  searchQuery,
  onSearchQueryChange,
  onSearchSubmit,
  searchHits,
  onSelectSearchHit,
  onAddPlace,
}: AppNavbarProps) {
  const { t } = useTranslation(['navigation', 'common']);
  const { locale, setLocale, theme, toggleTheme } = useAppChrome();

  return (
    <header className="z-[40] border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="relative mx-auto flex max-w-[1600px] items-center justify-between px-3 py-2 md:px-5">
        {/* Left — brand */}
        <Link
          href="/"
          className="relative z-10 flex min-h-10 shrink-0 cursor-pointer items-center gap-2"
        >
          <Image
            src="/logo.jpg"
            alt=""
            width={32}
            height={32}
            className="rounded-[var(--radius-sm)]"
            priority
          />
          <span className="hidden text-sm font-semibold tracking-wide text-[var(--color-primary)] sm:inline">
            {t('common:appName')}
          </span>
        </Link>

        {/* Center — search + add place (true screen center) */}
        <div className="absolute top-1/2 left-1/2 hidden w-[min(42rem,calc(100%-18rem))] -translate-x-1/2 -translate-y-1/2 items-center gap-2 md:flex">
          <SearchField
            value={searchQuery}
            onChange={onSearchQueryChange}
            onSubmit={onSearchSubmit}
            hits={searchHits}
            onSelectHit={onSelectSearchHit}
          />
          <Button
            onClick={onAddPlace}
            className="h-10 shrink-0 cursor-pointer px-3"
            aria-label={t('navigation:addPlace')}
          >
            <Plus className="h-4 w-4" />
            <span className="hidden lg:inline">{t('navigation:addPlace')}</span>
          </Button>
        </div>

        {/* Right — chrome actions */}
        <div className="relative z-10 flex shrink-0 items-center gap-0.5 md:gap-1">
          <LocaleMenu locale={locale} onChange={setLocale} label={t('common:language')} />

          <Button
            variant="ghost"
            size="icon"
            aria-label={theme === 'light' ? t('common:themeDark') : t('common:themeLight')}
            onClick={toggleTheme}
            className="h-10 w-10 min-h-10 cursor-pointer"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </Button>

          <AccountMenu />
        </div>
      </div>

      {/* Mobile — search + add */}
      <div className="flex items-center gap-2 px-3 pb-3 md:hidden">
        <SearchField
          value={searchQuery}
          onChange={onSearchQueryChange}
          onSubmit={onSearchSubmit}
          hits={searchHits}
          onSelectHit={onSelectSearchHit}
          className="min-w-0 flex-1"
          inputClassName="h-11"
        />
        <Button
          onClick={onAddPlace}
          size="icon"
          className="h-11 w-11 shrink-0 cursor-pointer"
          aria-label={t('navigation:addPlace')}
        >
          <Plus className="h-4 w-4" />
        </Button>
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
            'inline-flex h-10 cursor-pointer items-center gap-1 rounded-[var(--radius-sm)] px-2',
            'text-[var(--color-body)] transition',
            'hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-primary)]',
            'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
            'data-[state=open]:bg-[var(--color-surface-soft)] data-[state=open]:text-[var(--color-primary)]',
          )}
        >
          <LocaleFlag locale={locale} className="h-3.5 w-[21px] rounded-[1px]" />
          <ChevronDown className="h-3.5 w-3.5 opacity-50" aria-hidden />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-[60] w-52 overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-[var(--shadow-medium)]"
        >
          <DropdownMenu.Label className="px-2.5 pt-1.5 pb-2 text-[11px] font-semibold tracking-[0.08em] text-[var(--color-muted)] uppercase">
            {label}
          </DropdownMenu.Label>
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
                <LocaleFlag
                  locale={code as AppLocale}
                  className="h-4 w-6 rounded-[2px]"
                />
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
