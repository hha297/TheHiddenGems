'use client';

import { cn } from '@/lib/utils';

type UserAvatarProps = {
  name: string;
  imageUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
};

/** Shared initials for fallback avatars — two letters when possible. */
export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0] ?? '';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const second = parts[1] ?? '';
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase() || '?';
}

/** Box + initials size — keep trigger / menu / cards in sync via this map only. */
const SIZE_CLASS = {
  xs: 'h-6 w-6 text-[11px]',
  sm: 'h-7 w-7 text-[13px]',
  md: 'h-9 w-9 text-[15px]',
  lg: 'h-8 w-8 text-[14px]',
} as const;

export function UserAvatar({ name, imageUrl, size = 'sm', className }: UserAvatarProps) {
  const dim = SIZE_CLASS[size];
  const label = initialsFromName(name);

  if (imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={imageUrl}
        alt=""
        className={cn(
          'shrink-0 rounded-full object-cover ring-1 ring-[var(--color-border)]',
          dim,
          className,
        )}
      />
    );
  }

  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] font-semibold leading-none text-[var(--color-on-primary)]',
        dim,
        className,
      )}
    >
      {label}
    </span>
  );
}
