'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { KeyboardEvent, MouseEvent, ReactNode } from 'react';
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
  /** Inline control beside the display name (e.g. text Follow) — not inside the profile link. */
  nameAction?: ReactNode;
};

export function UserIdentity({
  username,
  displayName,
  avatarUrl,
  subtitle,
  size = 'sm',
  className,
  asLink = true,
  nameAction,
}: UserIdentityProps) {
  const router = useRouter();
  const href = `/users/${encodeURIComponent(username)}`;

  const nameClass =
    'truncate text-sm font-semibold text-[var(--color-ink)] group-hover:text-[var(--color-primary)]';

  const nameRow = (
    <span className="flex min-w-0 items-center gap-2">
      {asLink ? (
        <Link
          href={href}
          className={cn(nameClass, 'leading-none hover:text-[var(--color-primary)]')}
        >
          {displayName}
        </Link>
      ) : (
        <span className={cn(nameClass, 'leading-none')}>{displayName}</span>
      )}
      {nameAction ? (
        <span className="inline-flex shrink-0 items-center leading-none">{nameAction}</span>
      ) : null}
    </span>
  );

  const meta = (
    <span className="min-w-0">
      {nameRow}
      <span className="mt-2 block truncate text-xs text-[var(--color-muted)]">
        {subtitle ?? `@${username}`}
      </span>
    </span>
  );

  const sharedClass = cn('inline-flex min-w-0 items-center gap-2.5', className);

  if (!asLink) {
    function go(event: MouseEvent | KeyboardEvent) {
      event.preventDefault();
      event.stopPropagation();
      router.push(href);
    }

    return (
      <span className={sharedClass}>
        <span
          role="link"
          tabIndex={0}
          className="group inline-flex shrink-0 cursor-pointer"
          onClick={go}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') go(event);
          }}
        >
          <UserAvatar name={displayName} imageUrl={avatarUrl} size={size === 'lg' ? 'lg' : size} />
        </span>
        {meta}
      </span>
    );
  }

  return (
    <div className={sharedClass}>
      <Link href={href} className="group shrink-0">
        <UserAvatar name={displayName} imageUrl={avatarUrl} size={size === 'lg' ? 'lg' : size} />
      </Link>
      {meta}
    </div>
  );
}
