'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Bookmark, FolderKanban, LogOut, MapPinned, Settings, UserRound } from 'lucide-react';
import {
  persistAuthReturn,
  useAuth,
} from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { resolveOAuthAvatarUrl, resolveOAuthDisplayName } from '@/lib/auth/oauth-profile';
import { buildAuthHref } from '@/lib/auth/redirect';
import { cn } from '@/lib/utils';

export function AccountMenu() {
  const { t } = useTranslation(['auth', 'common', 'navigation']);
  const router = useRouter();
  const { ready, isAuthenticated, user, profile, signOut } = useAuth();

  const oauthName = user ? resolveOAuthDisplayName(user) : null;
  const oauthAvatar = user ? resolveOAuthAvatarUrl(user) : null;
  const displayName =
    profile?.displayName ||
    oauthName ||
    profile?.username ||
    user?.email?.split('@')[0] ||
    t('common:profile');
  const avatarUrl = profile?.avatarUrl || oauthAvatar;
  const initials = displayName.slice(0, 1).toUpperCase();

  function goAuth(mode: 'sign-in' | 'sign-up') {
    const path = window.location.pathname + window.location.search;
    persistAuthReturn({ path });
    router.push(buildAuthHref(mode === 'sign-in' ? '/sign-in' : '/sign-up', { next: path }));
  }

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={t('navigation:accountMenu')}
          className="relative h-8 w-8 min-h-8 overflow-hidden rounded-full p-0"
        >
          {isAuthenticated && avatarUrl ? (
            <Image
              src={avatarUrl}
              alt=""
              width={32}
              height={32}
              className="h-full w-full rounded-full object-cover"
              unoptimized
            />
          ) : isAuthenticated ? (
            <span className="text-xs font-semibold text-[var(--color-primary)]">{initials}</span>
          ) : (
            <UserRound className="h-3.5 w-3.5" />
          )}
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={8}
          className="z-[60] w-72 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-[var(--shadow-medium)]"
        >
          {!ready ? (
            <div className="px-4 py-4 text-sm text-[var(--color-muted)]">{t('common:loading')}</div>
          ) : isAuthenticated ? (
            <>
              <div className="border-b border-[var(--color-border)] px-4 py-4">
                <p className="truncate text-sm font-semibold text-[var(--color-ink)]">{displayName}</p>
                {user?.email ? (
                  <p className="mt-1 truncate text-xs text-[var(--color-muted)]">{user.email}</p>
                ) : null}
              </div>
              <MenuLink href="/profile" icon={<UserRound className="h-4 w-4" />}>
                {t('auth:myProfile')}
              </MenuLink>
              <MenuLink href="/saved" icon={<Bookmark className="h-4 w-4" />}>
                {t('auth:savedPlaces')}
              </MenuLink>
              <MenuLink href="/contributions" icon={<MapPinned className="h-4 w-4" />}>
                {t('auth:myContributions')}
              </MenuLink>
              <MenuLink href="/collections" icon={<FolderKanban className="h-4 w-4" />}>
                {t('auth:myCollections')}
              </MenuLink>
              <MenuLink href="/settings" icon={<Settings className="h-4 w-4" />}>
                {t('common:settings')}
              </MenuLink>
              <DropdownMenu.Separator className="my-1 h-px bg-[var(--color-border)]" />
              <DropdownMenu.Item
                className={menuItemClass}
                onSelect={() => {
                  void signOut();
                }}
              >
                <LogOut className="h-4 w-4" />
                {t('common:signOut')}
              </DropdownMenu.Item>
            </>
          ) : (
            <>
              <div className="border-b border-[var(--color-border)] px-4 py-4">
                <p className="text-sm font-semibold text-[var(--color-ink)]">{t('auth:guestWelcomeTitle')}</p>
                <p className="mt-2 text-xs leading-relaxed text-[var(--color-muted)]">
                  {t('auth:guestWelcomeBody')}
                </p>
              </div>
              <div className="space-y-1 p-1.5 pt-2">
                <DropdownMenu.Item
                  className={cn(
                    menuItemClass,
                    'justify-center bg-[var(--color-primary)] font-semibold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)]',
                  )}
                  onSelect={(event) => {
                    event.preventDefault();
                    goAuth('sign-in');
                  }}
                >
                  {t('common:signIn')}
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  className={cn(menuItemClass, 'justify-center font-semibold text-[var(--color-primary)]')}
                  onSelect={(event) => {
                    event.preventDefault();
                    goAuth('sign-up');
                  }}
                >
                  {t('auth:createAccount')}
                </DropdownMenu.Item>
              </div>
            </>
          )}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

const menuItemClass =
  'flex cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] px-3 py-2.5 text-sm text-[var(--color-body)] outline-none hover:bg-[var(--color-surface-soft)]';

function MenuLink({
  href,
  icon,
  children,
}: {
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <DropdownMenu.Item asChild className={menuItemClass}>
      <Link href={href}>
        {icon}
        {children}
      </Link>
    </DropdownMenu.Item>
  );
}
