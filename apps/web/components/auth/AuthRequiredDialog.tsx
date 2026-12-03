'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type AuthRequiredDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  onSignIn: () => void;
  onCreateAccount?: () => void;
};

export function AuthRequiredDialog({
  open,
  onOpenChange,
  title,
  description,
  onSignIn,
  onCreateAccount,
}: AuthRequiredDialogProps) {
  const { t } = useTranslation(['auth', 'common']);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-[var(--color-overlay)]" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-[81] w-[min(100%-1.5rem,24rem)] max-h-[min(90dvh,40rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto',
            'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]',
            'p-5 shadow-[var(--shadow-medium)] focus:outline-none sm:p-6',
          )}
        >
          <div className="mb-1 flex items-start justify-between gap-3">
            <Dialog.Title className="text-base font-semibold text-[var(--color-ink)]">
              {title}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('common:close')} className="h-9 w-9 min-h-9 shrink-0">
                <X className="h-4 w-4" />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="mt-2 text-sm leading-relaxed text-[var(--color-body)]">
            {description}
          </Dialog.Description>

          <div className="mt-6 flex flex-col gap-2.5">
            <Button
              className="w-full"
              onClick={() => {
                onOpenChange(false);
                onSignIn();
              }}
            >
              {t('common:signIn')}
            </Button>
            {onCreateAccount ? (
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => {
                  onOpenChange(false);
                  onCreateAccount();
                }}
              >
                {t('auth:createAccount')}
              </Button>
            ) : null}
            <Button variant="ghost" className="w-full" onClick={() => onOpenChange(false)}>
              {t('auth:keepExploring')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
