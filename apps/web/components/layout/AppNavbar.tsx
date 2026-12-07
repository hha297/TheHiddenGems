'use client';

import { useTranslation } from 'react-i18next';
import { Moon, Sun } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandMark';
import { AccountMenu } from '@/components/layout/AccountMenu';
import { LocaleSwitcher } from '@/components/layout/LocaleSwitcher';
import { NotificationBell } from '@/components/social/NotificationBell';
import {
  ContributeMenu,
  type ContributeAction,
} from '@/components/layout/ContributeMenu';
import { SearchField, type SearchHit } from '@/components/layout/SearchField';
import { AppContentContainer } from '@/components/layout/AppContentContainer';
import { Button } from '@/components/ui/button';
import { useAppChrome } from '@/components/providers/AppProviders';

type AppNavbarProps = {
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  onSearchSubmit: () => void;
  searchHits: SearchHit[];
  onSelectSearchHit: (hit: SearchHit) => void;
  onContributeAction: (action: ContributeAction) => void;
};

export function AppNavbar({
  searchQuery,
  onSearchQueryChange,
  onSearchSubmit,
  searchHits,
  onSelectSearchHit,
  onContributeAction,
}: AppNavbarProps) {
  const { t } = useTranslation(['navigation', 'common']);
  const { locale, setLocale, theme, toggleTheme } = useAppChrome();

  return (
    <header className="z-[40] border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      <AppContentContainer className="relative flex flex-nowrap items-center gap-2 px-3 py-2 md:gap-3 md:px-5">
        {/* Left — brand (icon-only on mobile) */}
        <BrandMark
          priority
          className="relative z-10 shrink-0 cursor-pointer"
          wordmarkClassName="hidden md:inline"
        />

        {/* Mobile — search fills the row */}
        <div className="min-w-0 flex-1 md:hidden">
          <SearchField
            value={searchQuery}
            onChange={onSearchQueryChange}
            onSubmit={onSearchSubmit}
            hits={searchHits}
            onSelectHit={onSelectSearchHit}
            placeholder={t('navigation:searchPlaceholderShort')}
            className="min-w-0"
            inputClassName="h-9 pl-9 text-[13px]"
          />
        </div>

        {/* Desktop — centered search + contribute */}
        <div className="absolute top-1/2 left-1/2 hidden w-[min(42rem,calc(100%-20rem))] -translate-x-1/2 -translate-y-1/2 items-center gap-3 md:flex">
          <SearchField
            value={searchQuery}
            onChange={onSearchQueryChange}
            onSubmit={onSearchSubmit}
            hits={searchHits}
            onSelectHit={onSelectSearchHit}
          />
          <ContributeMenu onAction={onContributeAction} />
        </div>

        {/* Right — mobile: + & account | desktop: locale, theme, bell, account */}
        <div className="relative z-10 ml-auto flex shrink-0 items-center gap-1.5">
          <div className="md:hidden">
            <ContributeMenu
              onAction={onContributeAction}
              compact
              className="h-9 w-9 min-h-9 rounded-[var(--radius-sm)]"
            />
          </div>

          <div className="hidden items-center gap-0.5 md:flex">
            <LocaleSwitcher locale={locale} onChange={setLocale} label={t('common:language')} />
            <Button
              variant="ghost"
              size="icon"
              aria-label={theme === 'light' ? t('common:themeDark') : t('common:themeLight')}
              onClick={toggleTheme}
              className="h-10 w-10 min-h-10 cursor-pointer"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </Button>
            <NotificationBell />
          </div>

          <AccountMenu />
        </div>
      </AppContentContainer>
    </header>
  );
}
