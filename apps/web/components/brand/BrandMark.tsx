'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useAppChrome } from '@/components/providers/AppProviders';
import { cn } from '@/lib/utils';

type BrandMarkProps = {
  href?: string;
  showWordmark?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  wordmarkClassName?: string;
  priority?: boolean;
};

/**
 * Logo image + brand wordmark (logo font).
 * Light → `/logo.png` + primary; dark → `/logo-accent.jpeg` + accent.
 */
export function BrandMark({
  href = '/',
  showWordmark = true,
  size = 'sm',
  className,
  wordmarkClassName,
  priority = false,
}: BrandMarkProps) {
  const { theme } = useAppChrome();
  const dim = size === 'md' ? 50 : 36;
  const logoSrc = theme === 'dark' ? '/logo-accent.jpeg' : '/logo.png';

  return (
    <Link href={href} className={cn('inline-flex shrink-0 items-center gap-2', className)}>
      <Image
        src={logoSrc}
        alt=""
        width={dim}
        height={dim}
        className="rounded-[var(--radius-sm)]"
        priority={priority}
      />
      {showWordmark ? (
        <span
          className={cn(
            'font-logo text-base tracking-wide',
            theme === 'dark' ? 'text-[var(--color-accent)]' : 'text-[var(--color-primary)]',
            wordmarkClassName,
          )}
        >
          THE HIDDEN GEMS
        </span>
      ) : null}
    </Link>
  );
}
