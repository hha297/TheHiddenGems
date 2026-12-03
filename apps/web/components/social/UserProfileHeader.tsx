'use client';

import { useTranslation } from 'react-i18next';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Flag, MoreHorizontal, ShieldBan, ShieldOff } from 'lucide-react';
import { FollowButton } from '@/components/social/FollowButton';
import { Button } from '@/components/ui/button';
import { iconLabelClass } from '@/components/ui/icon-label';
import { UserAvatar } from '@/components/ui/user-avatar';
import type { PublicProfile } from '@/lib/social/types';
import { cn } from '@/lib/utils';

const profileActionBtnClass = cn(
  iconLabelClass,
  'h-10 min-h-10 min-w-0 w-full px-3 sm:w-auto sm:min-w-[7.5rem]',
);

const menuItemClass =
  'flex cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] px-3 py-2.5 text-sm outline-none data-[highlighted]:bg-[var(--color-surface-soft)]';

type UserProfileHeaderProps = {
  profile: PublicProfile;
  onEditClick?: () => void;
  onFollowersClick?: () => void;
  onFollowingClick?: () => void;
  onBlockClick?: () => void;
  onReportClick?: () => void;
  onFollowChange?: (following: boolean) => void;
  className?: string;
};

export function UserProfileHeader({
  profile,
  onEditClick,
  onFollowersClick,
  onFollowingClick,
  onBlockClick,
  onReportClick,
  onFollowChange,
  className,
}: UserProfileHeaderProps) {
  const { t, i18n } = useTranslation(['social', 'common']);

  const joinedLabel = profile.createdAt
    ? t('social:joined', {
        date: new Intl.DateTimeFormat(i18n.language, {
          month: 'long',
          year: 'numeric',
        }).format(new Date(profile.createdAt)),
      })
    : null;

  const showOverflow = Boolean(onBlockClick || onReportClick);

  return (
    <header className={cn('flex flex-col gap-5 sm:flex-row sm:items-start', className)}>
      <UserAvatar
        name={profile.displayName}
        imageUrl={profile.avatarUrl}
        size="lg"
        className="h-20 w-20 shrink-0 text-xl sm:h-24 sm:w-24"
      />

      <div className="min-w-0 flex-1 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-xl font-semibold text-[var(--color-ink)] sm:text-2xl">
              {profile.displayName}
            </h1>
            <p className="mt-0.5 text-sm text-[var(--color-muted)]">@{profile.username}</p>
            {joinedLabel ? (
              <p className="mt-1 text-xs text-[var(--color-subtle)]">{joinedLabel}</p>
            ) : null}
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
            {profile.isOwnProfile ? (
              <Button type="button" variant="outline" size="sm" onClick={onEditClick}>
                {t('social:editProfile')}
              </Button>
            ) : (
              <>
                {!profile.isBlockedByMe ? (
                  <FollowButton
                    userId={profile.id}
                    initialFollowing={profile.isFollowing}
                    onChange={onFollowChange}
                    className={profileActionBtnClass}
                  />
                ) : null}

                {showOverflow ? (
                  <DropdownMenu.Root>
                    <DropdownMenu.Trigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        aria-label={t('common:more', { defaultValue: 'More options' })}
                        className="h-10 w-10 min-h-10 shrink-0"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenu.Trigger>
                    <DropdownMenu.Portal>
                      <DropdownMenu.Content
                        align="end"
                        sideOffset={8}
                        className="z-[70] min-w-[12rem] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-[var(--shadow-medium)]"
                      >
                        {onBlockClick ? (
                          <DropdownMenu.Item
                            className={cn(menuItemClass, 'text-[var(--color-body)]')}
                            onSelect={() => onBlockClick()}
                          >
                            {profile.isBlockedByMe ? (
                              <ShieldOff className="h-4 w-4" aria-hidden />
                            ) : (
                              <ShieldBan className="h-4 w-4" aria-hidden />
                            )}
                            <span>
                              {profile.isBlockedByMe ? t('social:unblock') : t('social:block')}
                            </span>
                          </DropdownMenu.Item>
                        ) : null}
                        {onReportClick ? (
                          <DropdownMenu.Item
                            className={cn(menuItemClass, 'text-[var(--color-danger)]')}
                            onSelect={() => onReportClick()}
                          >
                            <Flag className="h-4 w-4" aria-hidden />
                            <span>{t('social:reportUser')}</span>
                          </DropdownMenu.Item>
                        ) : null}
                      </DropdownMenu.Content>
                    </DropdownMenu.Portal>
                  </DropdownMenu.Root>
                ) : null}
              </>
            )}
          </div>
        </div>

        {profile.bio ? (
          <p className="max-w-prose text-sm leading-relaxed text-[var(--color-body)]">{profile.bio}</p>
        ) : null}

        <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <div>
            <dt className="sr-only">{t('social:places')}</dt>
            <dd className="font-semibold text-[var(--color-ink)]">
              {t('social:placesCount', { count: profile.placesCount })}
            </dd>
          </div>
          <button
            type="button"
            className="text-left font-semibold text-[var(--color-ink)] hover:text-[var(--color-primary)]"
            onClick={onFollowersClick}
          >
            {t('social:followerCount', { count: profile.followersCount })}
          </button>
          <button
            type="button"
            className="text-left font-semibold text-[var(--color-ink)] hover:text-[var(--color-primary)]"
            onClick={onFollowingClick}
          >
            {t('social:followingCountLabel', { count: profile.followingCount })}
          </button>
        </dl>
      </div>
    </header>
  );
}
