'use client';

import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  confirming?: boolean;
  onConfirm: () => void | Promise<void>;
};

export function DeleteAccountDialog({
  open,
  onOpenChange,
  confirming = false,
  onConfirm,
}: Props) {
  const { t } = useTranslation(['auth', 'common']);
  const [step, setStep] = useState<1 | 2>(1);
  const [phrase, setPhrase] = useState('');

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setPhrase('');
  }, [open]);

  const canDelete = phrase.trim() === 'DELETE';

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (confirming) return;
        onOpenChange(next);
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-[var(--color-overlay)]" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-[91] w-[min(100%-1.5rem,26rem)] max-h-[min(90dvh,40rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto',
            'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]',
            'p-5 shadow-[var(--shadow-medium)] focus:outline-none sm:p-6',
          )}
        >
          <div className="mb-1 flex items-start justify-between gap-3">
            <Dialog.Title className="text-base font-semibold text-[var(--color-danger)]">
              {step === 1
                ? t('auth:deleteAccountStep1Title')
                : t('auth:deleteAccountStep2Title')}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t('common:close')}
                className="h-9 w-9 min-h-9 shrink-0"
                disabled={confirming}
              >
                <X className="h-4 w-4" />
              </Button>
            </Dialog.Close>
          </div>

          <Dialog.Description className="mt-2 text-sm leading-relaxed text-[var(--color-body)]">
            {step === 1
              ? t('auth:deleteAccountStep1Body')
              : t('auth:deleteAccountStep2Body')}
          </Dialog.Description>

          {step === 2 ? (
            <label className="mt-4 block text-xs font-semibold text-[var(--color-muted)]">
              {t('auth:deleteAccountTypeDelete')}
              <input
                value={phrase}
                onChange={(e) => setPhrase(e.target.value)}
                disabled={confirming}
                className="mt-1 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-sm font-normal text-[var(--color-ink)]"
                autoComplete="off"
                spellCheck={false}
              />
            </label>
          ) : null}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              disabled={confirming}
              onClick={() => onOpenChange(false)}
            >
              {t('common:cancel')}
            </Button>
            {step === 1 ? (
              <Button
                type="button"
                className="bg-[var(--color-danger)] hover:bg-[var(--color-danger)]/90"
                onClick={() => setStep(2)}
              >
                {t('common:continue')}
              </Button>
            ) : (
              <Button
                type="button"
                disabled={!canDelete || confirming}
                className="bg-[var(--color-danger)] hover:bg-[var(--color-danger)]/90"
                onClick={() => void onConfirm()}
              >
                {confirming ? t('common:loading') : t('auth:deleteAccount')}
              </Button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
