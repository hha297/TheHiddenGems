'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { KeyboardEvent, MouseEvent } from 'react';
import { UserAvatar } from '@/components/ui/user-avatar';
import { cn } from '@/lib/utils';

type UserIdentityProps = {
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  subtitle?: string | null;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /**
   * When false, render a non-anchor control (for nesting inside another link).
   * Click/keyboard still navigates to the profile.
   */
  asLink?: boolean;
};

export function UserIdentity({
  username,
  displayName,
  avatarUrl,
  subtitle,
  size = 'sm',
  className,
  asLink = true,
}: UserIdentityProps) {
  const router = useRouter();
  const href = `/users/${encodeURIComponent(username)}`;
  const body = (
    <>
      <UserAvatar name={displayName} imageUrl={avatarUrl} size={size === 'lg' ? 'lg' : size} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-primary)]">
          {displayName}
        </span>
        <span className="block truncate text-xs text-[var(--color-muted)]">
          {subtitle ?? `@${username}`}
        </span>
      </span>
    </>
  );

  const sharedClass = cn('group inline-flex min-w-0 items-center gap-2.5', className);

  if (!asLink) {
    function go(event: MouseEvent | KeyboardEvent) {
      event.preventDefault();
      event.stopPropagation();
      router.push(href);
    }

    return (
      <span
        role="link"
        tabIndex={0}
        className={cn(sharedClass, 'cursor-pointer')}
        onClick={go}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') go(event);
        }}
      >
        {body}
      </span>
    );
  }

  return (
    <Link href={href} className={sharedClass}>
      {body}
    </Link>
  );
}
