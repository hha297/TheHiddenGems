'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Bookmark, FolderKanban, LogOut, MapPinned, Settings, UserRound } from 'lucide-react';
import { AuthDialog } from '@/components/auth/AuthDialog';
import {
  persistAuthReturn,
  useAuth,
} from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function AccountMenu() {
  const { t } = useTranslation(['auth', 'common', 'navigation']);
  const { ready, isAuthenticated, user, profile, signOut } = useAuth();
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'sign-in' | 'sign-up'>('sign-in');

  const displayName =
    profile?.displayName || profile?.username || user?.email?.split('@')[0] || t('common:profile');
  const initials = displayName.slice(0, 1).toUpperCase();

  function openAuth(mode: 'sign-in' | 'sign-up') {
    persistAuthReturn({ path: window.location.pathname + window.location.search });
    setAuthMode(mode);
    setAuthOpen(true);
  }

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button
            variant="outline"
            size="icon"
            aria-label={t('navigation:accountMenu')}
            className="relative h-10 w-10 min-h-10 overflow-hidden"
          >
            {isAuthenticated && profile?.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : isAuthenticated ? (
              <span className="text-sm font-semibold text-[var(--color-primary)]">{initials}</span>
            ) : (
              <UserRound className="h-4 w-4" />
            )}
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={8}
            className="z-[60] w-64 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-[var(--shadow-medium)]"
          >
            {!ready ? (
              <div className="px-3 py-3 text-sm text-[var(--color-muted)]">{t('common:loading')}</div>
            ) : isAuthenticated ? (
              <>
                <div className="border-b border-[var(--color-border)] px-3 py-3">
                  <p className="truncate text-sm font-semibold text-[var(--color-ink)]">{displayName}</p>
                  {user?.email ? (
                    <p className="mt-0.5 truncate text-xs text-[var(--color-muted)]">{user.email}</p>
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
                <div className="border-b border-[var(--color-border)] px-3 py-3">
                  <p className="text-sm font-semibold text-[var(--color-ink)]">{t('auth:guestWelcomeTitle')}</p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--color-muted)]">
                    {t('auth:guestWelcomeBody')}
                  </p>
                </div>
                <DropdownMenu.Item
                  className={menuItemClass}
                  onSelect={(event) => {
                    event.preventDefault();
                    openAuth('sign-in');
                  }}
                >
                  {t('common:signIn')}
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  className={cn(menuItemClass, 'font-semibold text-[var(--color-primary)]')}
                  onSelect={(event) => {
                    event.preventDefault();
                    openAuth('sign-up');
                  }}
                >
                  {t('auth:createAccount')}
                </DropdownMenu.Item>
              </>
            )}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <AuthDialog open={authOpen} onOpenChange={setAuthOpen} initialMode={authMode} />
    </>
  );
}

const menuItemClass =
  'flex cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] px-3 py-2 text-sm text-[var(--color-body)] outline-none hover:bg-[var(--color-surface-soft)]';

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
