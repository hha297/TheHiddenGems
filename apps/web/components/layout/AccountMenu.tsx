'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { FolderHeart, LogOut, Settings, Shield, UserRound } from 'lucide-react';
import {
  persistAuthReturn,
  useAuth,
} from '@/components/providers/AuthProvider';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { UserAvatar } from '@/components/ui/user-avatar';
import { resolveOAuthAvatarUrl, resolveOAuthDisplayName } from '@/lib/auth/oauth-profile';
import { buildAuthHref } from '@/lib/auth/redirect';
import { cn } from '@/lib/utils';

export function AccountMenu() {
  const { t } = useTranslation(['auth', 'common', 'navigation', 'social']);
  const router = useRouter();
  const { ready, isAuthenticated, user, profile, signOut } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const [signOutOpen, setSignOutOpen] = useState(false);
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
    setSigningOut(true);
    try {
      await signOut();
      setSignOutOpen(false);
      router.replace('/');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button
            variant="outline"
            size="icon"
            aria-label={t('navigation:accountMenu')}
            className="relative h-8 w-8 min-h-8 overflow-hidden rounded-full border-[var(--color-border)] p-0 transition hover:border-[var(--color-border-strong)]"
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
              'data-[state=open]:animate-in data-[state=closed]:animate-out',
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
                        <p className="mt-0.5 truncate text-xs text-[var(--color-muted)]">
                          {username}
                        </p>
                      ) : user?.email ? (
                        <p className="mt-0.5 truncate text-xs text-[var(--color-muted)]">
                          {user.email}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="py-0.5">
                  <MenuLink href="/profile" icon={<UserRound className="h-4 w-4" />}>
                    {t('auth:myProfile')}
                  </MenuLink>
                  <MenuLink
                    href="/profile?tab=collections"
                    icon={<FolderHeart className="h-4 w-4" />}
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

                <DropdownMenu.Separator className="my-1.5 h-px bg-[var(--color-border)]" />

                <DropdownMenu.Item
                  className={cn(menuItemClass, 'text-[var(--color-body)]')}
                  onSelect={(event) => {
                    event.preventDefault();
                    setSignOutOpen(true);
                  }}
                >
                  <LogOut className="h-4 w-4" />
                  {t('common:signOut')}
                </DropdownMenu.Item>
              </>
            ) : (
              <>
                <div className="rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] px-3 py-3">
                  <p className="text-sm font-semibold text-[var(--color-ink)]">
                    {t('auth:guestWelcomeTitle')}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-muted)]">
                    {t('auth:guestWelcomeBody')}
                  </p>
                </div>
                <div className="mt-1.5 space-y-1 p-0.5">
                  <DropdownMenu.Item
                    className={cn(
                      menuItemClass,
                      'justify-center bg-[var(--color-primary)] font-semibold text-[var(--color-on-primary)] hover:bg-[var(--color-primary-hover)] hover:text-[var(--color-on-primary)]',
                    )}
                    onSelect={(event) => {
                      event.preventDefault();
                      goAuth('sign-in');
                    }}
                  >
                    {t('common:signIn')}
                  </DropdownMenu.Item>
                  <DropdownMenu.Item
                    className={cn(
                      menuItemClass,
                      'justify-center font-semibold text-[var(--color-primary)]',
                    )}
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

      <ConfirmDialog
        open={signOutOpen}
        onOpenChange={setSignOutOpen}
        title={t('auth:signOutConfirmTitle')}
        description={t('auth:signOutConfirmBody')}
        confirmLabel={t('common:signOut')}
        cancelLabel={t('common:cancel')}
        confirming={signingOut}
        onConfirm={() => void handleSignOut()}
      />
    </>
  );
}

const menuItemClass = cn(
  'flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2 text-sm text-[var(--color-body)]',
  'outline-none transition-colors',
  'hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]',
  'focus:bg-[var(--color-surface-soft)] focus:text-[var(--color-ink)]',
  'data-[highlighted]:bg-[var(--color-surface-soft)] data-[highlighted]:text-[var(--color-ink)]',
);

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
        <span className="text-[var(--color-muted)]">{icon}</span>
        {children}
      </Link>
    </DropdownMenu.Item>
  );
}
