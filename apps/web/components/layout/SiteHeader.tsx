'use client';

import { useTranslation } from 'react-i18next';
import { Moon, Sun } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandMark';
import { AccountMenu } from '@/components/layout/AccountMenu';
import { AppContentContainer } from '@/components/layout/AppContentContainer';
import { LocaleSwitcher } from '@/components/layout/LocaleSwitcher';
import { NotificationBell } from '@/components/social/NotificationBell';
import { Button } from '@/components/ui/button';
import { useAppChrome } from '@/components/providers/AppProviders';

type SiteHeaderProps = {
  /** Optional crumb next to the brand (e.g. place name). */
  contextLabel?: string | null;
};

/**
 * Global chrome for content pages (place detail, etc.).
 * Logo returns to the public homepage.
 */
export function SiteHeader({ contextLabel }: SiteHeaderProps) {
  const { t } = useTranslation(['common']);
  const { locale, setLocale, theme, toggleTheme } = useAppChrome();

  return (
    <header className="sticky top-0 z-[50] border-b border-[var(--color-border)]/70 bg-[var(--color-surface)]/85 backdrop-blur-md">
      <AppContentContainer className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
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
          <LocaleSwitcher
            locale={locale}
            onChange={setLocale}
            label={t('common:language')}
            size="sm"
          />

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
      </AppContentContainer>
    </header>
  );
}
