'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  Bell,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  Compass,
  FolderHeart,
  LogIn,
  LogOut,
  Mail,
  Moon,
  Settings,
  Shield,
  Sun,
  UserRound,
} from 'lucide-react';
import { LOCALE_META, SUPPORTED_LOCALES, type AppLocale } from '@hiddengems/i18n';
import {
  persistAuthReturn,
  useAuth,
} from '@/components/providers/AuthProvider';
import { useAppChrome } from '@/components/providers/AppProviders';
import { Button } from '@/components/ui/button';
import { LocaleFlag } from '@/components/ui/locale-flag';
import { UserAvatar } from '@/components/ui/user-avatar';
import { resolveOAuthAvatarUrl, resolveOAuthDisplayName } from '@/lib/auth/oauth-profile';
import { buildAuthHref } from '@/lib/auth/redirect';
import { cn } from '@/lib/utils';

const SUPPORT_LINKS = [
  { href: '/about', key: 'navAbout' as const, icon: BookOpen },
  { href: '/help', key: 'footerHelp' as const, icon: CircleHelp },
  { href: '/contact', key: 'footerContact' as const, icon: Mail },
] as const;

export function AccountMenu() {
  const { t } = useTranslation(['auth', 'common', 'navigation', 'social', 'marketing', 'places']);
  const router = useRouter();
  const { ready, isAuthenticated, user, profile, signOut } = useAuth();
  const { locale, setLocale, theme, setTheme } = useAppChrome();
  const isAdmin = profile?.role === 'admin';
  const [signingOut, setSigningOut] = useState(false);

  const oauthName = user ? resolveOAuthDisplayName(user) : null;
  const oauthAvatar = user ? resolveOAuthAvatarUrl(user) : null;
  const displayName =
    profile?.displayName ||
    oauthName ||
    profile?.username ||
    user?.email?.split('@')[0] ||
    t('common:profile');
  const avatarUrl = profile?.avatarUrl || oauthAvatar;
  const username = profile?.username ? `@${profile.username}` : null;

  function goAuth(mode: 'sign-in' | 'sign-up') {
    const path = window.location.pathname + window.location.search;
    persistAuthReturn({ path });
    router.push(buildAuthHref(mode === 'sign-in' ? '/sign-in' : '/sign-up', { next: path }));
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      router.replace('/');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <DropdownMenu.Root
      onOpenChange={(open) => {
        if (open && isAuthenticated) {
          router.prefetch('/profile?tab=collections');
        }
      }}
    >
      <DropdownMenu.Trigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={t('navigation:accountMenu')}
          className="relative h-9 w-9 min-h-9 overflow-hidden rounded-full border-[var(--color-border)] p-0 transition hover:border-[var(--color-border-strong)] md:h-10 md:w-10 md:min-h-10"
        >
          {isAuthenticated ? (
            <UserAvatar
              name={displayName}
              imageUrl={avatarUrl}
              size="lg"
              className="h-full w-full rounded-full ring-0"
            />
          ) : (
            <UserRound className="h-3.5 w-3.5" />
          )}
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          className={cn(
            'z-[60] w-[min(calc(100vw-1.5rem),17.5rem)] overflow-hidden rounded-[var(--radius-md)]',
            'border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-[var(--shadow-medium)]',
          )}
        >
          {!ready ? (
            <div className="px-3 py-4 text-sm text-[var(--color-muted)]">{t('common:loading')}</div>
          ) : isAuthenticated ? (
            <>
              <div className="mb-1 rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] px-3 py-3">
                <div className="flex items-center gap-3">
                  <UserAvatar name={displayName} imageUrl={avatarUrl} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[var(--color-ink)]">
                      {displayName}
                    </p>
                    {username ? (
                      <p className="mt-0.5 truncate text-xs text-[var(--color-muted)]">{username}</p>
                    ) : user?.email ? (
                      <p className="mt-0.5 truncate text-xs text-[var(--color-muted)]">{user.email}</p>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="py-0.5">
                <MenuLink href="/profile" icon={<UserRound className="h-4 w-4" />}>
                  {t('auth:myProfile')}
                </MenuLink>
                <MenuLink
                  href="/collections"
                  icon={<Compass className="h-4 w-4" />}
                  onIntent={() => router.prefetch('/collections')}
                >
                  {t('places:collectionsDiscoverTitle')}
                </MenuLink>
                <MenuLink
                  href="/profile?tab=collections"
                  icon={<FolderHeart className="h-4 w-4" />}
                  onIntent={() => router.prefetch('/profile?tab=collections')}
                >
                  {t('auth:myCollections')}
                </MenuLink>
                <MenuLink href="/settings" icon={<Settings className="h-4 w-4" />}>
                  {t('common:settings')}
                </MenuLink>
                {isAdmin ? (
                  <MenuLink href="/admin/moderation" icon={<Shield className="h-4 w-4" />}>
                    {t('social:moderationTitle')}
                  </MenuLink>
                ) : null}
              </div>

              <div className="hidden md:block">
                <DropdownMenu.Separator className="my-1.5 h-px bg-[var(--color-border)]" />
                <div className="py-0.5">
                  {SUPPORT_LINKS.map((link) => {
                    const Icon = link.icon;
                    return (
                      <MenuLink key={link.href} href={link.href} icon={<Icon className="h-4 w-4" />}>
                        {t(`marketing:${link.key}`)}
                      </MenuLink>
                    );
                  })}
                </div>
              </div>

              <MobileChromeSection locale={locale} setLocale={setLocale} theme={theme} setTheme={setTheme} showNotifications />

              <DropdownMenu.Separator className="my-1.5 h-px bg-[var(--color-border)]" />

              <DropdownMenu.Item
                disabled={signingOut}
                className={cn(menuItemClass, 'text-[var(--color-body)]')}
                onSelect={() => {
                  void handleSignOut();
                }}
              >
                <LogOut className="h-4 w-4" />
                {t('common:signOut')}
              </DropdownMenu.Item>
            </>
          ) : (
            <>
              {/* Matches mobile wireframe: Your Account header */}
              <div className="mb-1 rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] px-3 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-muted)]">
                    <UserRound className="h-4 w-4" aria-hidden />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[var(--color-ink)]">
                      {t('auth:yourAccount')}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                      {t('auth:manageProfile')}
                    </p>
                  </div>
                </div>
              </div>

              <div className="py-0.5">
                <MenuLink
                  href="/collections"
                  icon={<Compass className="h-4 w-4" />}
                  onIntent={() => router.prefetch('/collections')}
                >
                  {t('places:collectionsDiscoverTitle')}
                </MenuLink>
              </div>

              <MobileChromeSection locale={locale} setLocale={setLocale} theme={theme} setTheme={setTheme} />

              <div className="hidden md:block">
                <DropdownMenu.Separator className="my-1.5 h-px bg-[var(--color-border)]" />
                <div className="py-0.5">
                  {SUPPORT_LINKS.map((link) => {
                    const Icon = link.icon;
                    return (
                      <MenuLink key={link.href} href={link.href} icon={<Icon className="h-4 w-4" />}>
                        {t(`marketing:${link.key}`)}
                      </MenuLink>
                    );
                  })}
                </div>
              </div>

              <DropdownMenu.Separator className="my-1.5 h-px bg-[var(--color-border)]" />

              <DropdownMenu.Item
                className={cn(menuItemClass, 'font-semibold text-[var(--color-ink)]')}
                onSelect={(event) => {
                  event.preventDefault();
                  goAuth('sign-in');
                }}
              >
                <LogIn className="h-4 w-4" />
                {t('common:signIn')}
              </DropdownMenu.Item>
              <DropdownMenu.Item
                className={cn(menuItemClass, 'text-[var(--color-primary)]')}
                onSelect={(event) => {
                  event.preventDefault();
                  goAuth('sign-up');
                }}
              >
                <UserRound className="h-4 w-4" />
                {t('auth:createAccount')}
              </DropdownMenu.Item>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

const menuItemClass = cn(
  'flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2.5 text-sm leading-snug text-[var(--color-body)]',
  'outline-none transition-colors',
  'hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]',
  'focus:bg-[var(--color-surface-soft)] focus:text-[var(--color-ink)]',
  'data-[highlighted]:bg-[var(--color-surface-soft)] data-[highlighted]:text-[var(--color-ink)]',
);

function MenuLink({
  href,
  icon,
  children,
  onIntent,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  onIntent?: () => void;
}) {
  return (
    <DropdownMenu.Item asChild className={menuItemClass}>
      <Link
        href={href}
        onPointerEnter={onIntent}
        onFocus={onIntent}
      >
        <span className="text-[var(--color-muted)]">{icon}</span>
        {children}
      </Link>
    </DropdownMenu.Item>
  );
}

/** Theme segmented control + language submenu — mobile only (`md:hidden`). */
function MobileChromeSection({
  locale,
  setLocale,
  theme,
  setTheme,
  showNotifications = false,
}: {
  locale: AppLocale;
  setLocale: (locale: AppLocale) => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  showNotifications?: boolean;
}) {
  const { t } = useTranslation(['common', 'social']);

  return (
    <div className="md:hidden">
      <DropdownMenu.Separator className="my-1.5 h-px bg-[var(--color-border)]" />
      {showNotifications ? (
        <div className="py-0.5">
          <MenuLink href="/notifications" icon={<Bell className="h-4 w-4" />}>
            {t('social:notifications')}
          </MenuLink>
        </div>
      ) : null}

      <div
        className="flex items-center justify-between gap-3 px-3 py-2.5"
        onPointerDown={(event) => event.preventDefault()}
      >
        <span className="text-sm text-[var(--color-body)]">{t('common:appearance')}</span>
        <div
          className="inline-flex items-center rounded-full border border-[var(--color-border)] bg-[var(--color-surface-soft)] p-0.5"
          role="group"
          aria-label={t('common:appearance')}
        >
          <button
            type="button"
            aria-label={t('common:themeLight')}
            aria-pressed={theme === 'light'}
            className={cn(
              'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition',
              theme === 'light'
                ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-[var(--shadow-low)]'
                : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]',
            )}
            onClick={() => setTheme('light')}
          >
            <Sun className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            aria-label={t('common:themeDark')}
            aria-pressed={theme === 'dark'}
            className={cn(
              'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition',
              theme === 'dark'
                ? 'bg-[var(--color-surface)] text-[var(--color-primary)] shadow-[var(--shadow-low)]'
                : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]',
            )}
            onClick={() => setTheme('dark')}
          >
            <Moon className="h-3.5 w-3.5" aria-hidden />
          </button>
        </div>
      </div>

      <DropdownMenu.Sub>
        <DropdownMenu.SubTrigger
          className={cn(menuItemClass, 'data-[state=open]:bg-[var(--color-surface-soft)]')}
        >
          <span className="min-w-0 flex-1">{t('common:language')}</span>
          <span className="flex items-center gap-1.5 text-[var(--color-muted)]">
            <LocaleFlag locale={locale} className="h-3 w-[18px] rounded-[1px]" />
            <span className="max-w-[5.5rem] truncate text-xs leading-snug">
              {LOCALE_META[locale].nativeName}
            </span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        </DropdownMenu.SubTrigger>
        <DropdownMenu.Portal>
          <DropdownMenu.SubContent
            sideOffset={6}
            collisionPadding={12}
            className="z-[70] w-[min(calc(100vw-2rem),14rem)] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-[var(--shadow-medium)]"
          >
            {SUPPORTED_LOCALES.map((code) => {
              const selected = code === locale;
              return (
                <DropdownMenu.Item
                  key={code}
                  className={cn(
                    menuItemClass,
                    selected && 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]',
                  )}
                  onSelect={() => setLocale(code as AppLocale)}
                >
                  <LocaleFlag locale={code as AppLocale} className="h-3.5 w-[21px] rounded-[1px]" />
                  <span className="min-w-0 flex-1 truncate">{LOCALE_META[code].nativeName}</span>
                  {selected ? (
                    <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} aria-hidden />
                  ) : null}
                </DropdownMenu.Item>
              );
            })}
          </DropdownMenu.SubContent>
        </DropdownMenu.Portal>
      </DropdownMenu.Sub>
    </div>
  );
}
