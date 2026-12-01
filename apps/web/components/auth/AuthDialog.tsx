'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { persistAuthReturn } from '@/components/providers/AuthProvider';
import { buildAuthHref } from '@/lib/auth/redirect';

type AuthDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMode?: 'sign-in' | 'sign-up';
  onSuccess?: () => void;
};

/**
 * Compatibility shim — redirects to dedicated auth pages.
 * Prefer linking to `/sign-in` / `/sign-up` directly.
 */
export function AuthDialog({
  open,
  onOpenChange,
  initialMode = 'sign-in',
}: AuthDialogProps) {
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const path =
      typeof window !== 'undefined'
        ? window.location.pathname + window.location.search
        : '/';
    persistAuthReturn({ path });
    onOpenChange(false);
    router.push(
      buildAuthHref(initialMode === 'sign-up' ? '/sign-up' : '/sign-in', { next: path }),
    );
  }, [open, initialMode, onOpenChange, router]);

  return null;
}
