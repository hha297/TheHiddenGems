'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type ConfirmDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Destructive actions (delete) use danger styling on the confirm button. */
  tone?: 'default' | 'danger';
  confirming?: boolean;
  onConfirm: () => void | Promise<void>;
};

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = 'default',
  confirming = false,
  onConfirm,
}: ConfirmDialogProps) {
  const { t } = useTranslation(['common']);

  async function handleConfirm() {
    await onConfirm();
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-[var(--color-overlay)]" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-[91] w-[min(100%-1.5rem,24rem)] max-h-[min(90dvh,40rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto',
            'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]',
            'p-4 shadow-[var(--shadow-medium)] focus:outline-none sm:p-6',
          )}
          onClick={(e) => e.stopPropagation()}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <div className="mb-1 flex items-start justify-between gap-3">
            <Dialog.Title className="text-base font-semibold text-[var(--color-ink)]">
              {title}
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

          {description ? (
            <Dialog.Description className="mt-2 text-sm leading-relaxed text-[var(--color-body)]">
              {description}
            </Dialog.Description>
          ) : (
            <Dialog.Description className="sr-only">{title}</Dialog.Description>
          )}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={confirming}
              onClick={() => onOpenChange(false)}
            >
              {cancelLabel ?? t('common:cancel')}
            </Button>
            <Button
              type="button"
              variant={tone === 'danger' ? 'secondary' : 'primary'}
              className={cn(
                'w-full sm:w-auto',
                tone === 'danger' &&
                  'bg-[var(--color-danger)] text-white hover:bg-[var(--color-danger)]/90 hover:text-white',
              )}
              disabled={confirming}
              onClick={() => void handleConfirm()}
            >
              {confirming ? t('common:loading') : (confirmLabel ?? t('common:confirm'))}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
