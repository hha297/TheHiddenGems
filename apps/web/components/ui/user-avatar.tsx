'use client';

import { cn } from '@/lib/utils';

type UserAvatarProps = {
  name: string;
  imageUrl?: string | null;
  size?: 'sm' | 'md';
  className?: string;
};

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0] ?? '';
  if (parts.length === 1) return first.slice(0, 2).toUpperCase();
  const second = parts[1] ?? '';
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase() || '?';
}

export function UserAvatar({ name, imageUrl, size = 'sm', className }: UserAvatarProps) {
  const dim = size === 'md' ? 'h-9 w-9 text-sm' : 'h-7 w-7 text-xs';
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
        'inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--color-primary)] font-semibold text-[var(--color-on-primary)]',
        dim,
        className,
      )}
    >
      {label}
    </span>
  );
}
