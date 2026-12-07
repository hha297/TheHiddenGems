'use client';

import { useEffect } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Copy, Share2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

type ShareMenuProps = {
  title: string;
  /** Absolute share URL (include origin). */
  url: string;
  /** Optional extra context for message bodies. */
  message?: string;
  children?: React.ReactNode;
  align?: 'start' | 'center' | 'end';
  className?: string;
};

const itemClass = cn(
  'flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] px-3 py-2.5 text-sm text-[var(--color-body)] outline-none',
  'hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]',
  'focus:bg-[var(--color-surface-soft)] focus:text-[var(--color-ink)]',
  'data-[highlighted]:bg-[var(--color-surface-soft)] data-[highlighted]:text-[var(--color-ink)]',
);

function useShareActions(title: string, url: string, message?: string) {
  const { t } = useTranslation(['places']);
  const { pushToast } = useToast();
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      pushToast({ tone: 'success', title: t('places:linkCopied') });
    } catch {
      pushToast({ tone: 'error', title: t('places:actionFailed') });
    }
  }

  /** OS / browser share sheet (Facebook, WhatsApp, Messages, …). */
  async function systemShare() {
    if (!canNativeShare) {
      await copyLink();
      return;
    }
    try {
      await navigator.share({
        title,
        text: message?.trim() || title,
        url,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      await copyLink();
    }
  }

  return { copyLink, systemShare, canNativeShare };
}

/**
 * Share trigger → menu with Copy link + Share.
 * “Share” opens the device’s default share sheet (Facebook, WhatsApp, SMS, …).
 */
export function ShareMenu({
  title,
  url,
  message,
  children,
  align = 'end',
  className,
}: ShareMenuProps) {
  const { t } = useTranslation(['places']);
  const { copyLink, systemShare } = useShareActions(title, url, message);

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        {children ?? (
          <Button type="button" variant="outline" size="sm" className={className}>
            <Share2 className="h-4 w-4" aria-hidden />
            {t('places:share')}
          </Button>
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={8}
          collisionPadding={12}
          className="z-[70] min-w-[12.5rem] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-[var(--shadow-medium)]"
        >
          <DropdownMenu.Item
            className={itemClass}
            onSelect={() => {
              void copyLink();
            }}
          >
            <Copy className="h-4 w-4 text-[var(--color-muted)]" aria-hidden />
            {t('places:shareCopyLink')}
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className={itemClass}
            onSelect={() => {
              void systemShare();
            }}
          >
            <Share2 className="h-4 w-4 text-[var(--color-muted)]" aria-hidden />
            {t('places:share')}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

type ShareSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  url: string;
  message?: string;
};

export function ShareSheet({ open, onOpenChange, title, url, message }: ShareSheetProps) {
  const { t } = useTranslation(['places', 'common']);
  const { copyLink, systemShare, canNativeShare } = useShareActions(title, url, message);

  useEffect(() => {
    if (!open || !canNativeShare) return;
    let cancelled = false;
    void systemShare().finally(() => {
      if (!cancelled) onOpenChange(false);
    });
    return () => {
      cancelled = true;
    };
    // Only when the sheet is requested open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, canNativeShare]);

  if (canNativeShare) return null;

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-[var(--color-overlay)]" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-[81] w-[min(100%-1.5rem,22rem)] -translate-x-1/2 -translate-y-1/2',
            'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-[var(--shadow-medium)]',
          )}
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <Dialog.Title className="text-sm font-semibold text-[var(--color-ink)]">
              {t('places:share')}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button type="button" variant="ghost" size="icon" aria-label={t('common:close')} className="h-8 w-8">
                <X className="h-4 w-4" />
              </Button>
            </Dialog.Close>
          </div>
          <ul className="space-y-1">
            <li>
              <button
                type="button"
                className={cn(itemClass, 'w-full')}
                onClick={() => {
                  void copyLink();
                  onOpenChange(false);
                }}
              >
                <Copy className="h-4 w-4 text-[var(--color-muted)]" aria-hidden />
                {t('places:shareCopyLink')}
              </button>
            </li>
            <li>
              <button
                type="button"
                className={cn(itemClass, 'w-full')}
                onClick={() => {
                  void systemShare();
                  onOpenChange(false);
                }}
              >
                <Share2 className="h-4 w-4 text-[var(--color-muted)]" aria-hidden />
                {t('places:share')}
              </button>
            </li>
          </ul>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
