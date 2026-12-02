'use client';

import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ContentAction, ReportAction } from '@/lib/admin/moderation-lifecycle';
import { cn } from '@/lib/utils';

export type ModerationDialogMode =
  | { kind: 'content'; action: ContentAction }
  | { kind: 'report'; action: ReportAction };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: ModerationDialogMode | null;
  contentTitle: string;
  contentTypeLabel: string;
  confirming?: boolean;
  onConfirm: (input: { message: string }) => void | Promise<void>;
};

export function ModerationActionDialog({
  open,
  onOpenChange,
  mode,
  contentTitle,
  contentTypeLabel,
  confirming = false,
  onConfirm,
}: Props) {
  const { t } = useTranslation(['social', 'common']);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setMessage('');
    setError(null);
  }, [open, mode]);

  if (!mode) return null;

  const needsMessage =
    mode.kind === 'content' ||
    (mode.kind === 'report' && (mode.action === 'resolved' || mode.action === 'dismissed'));

  const title =
    mode.kind === 'content'
      ? t(`social:moderationDialog_${mode.action}_title`)
      : t(`social:moderationDialog_report_${mode.action}_title`);

  const description =
    mode.kind === 'content'
      ? t(`social:moderationDialog_${mode.action}_body`, {
          title: contentTitle,
          type: contentTypeLabel,
        })
      : t(`social:moderationDialog_report_${mode.action}_body`, {
          title: contentTitle,
        });

  const messageLabel =
    mode.kind === 'content'
      ? t('social:moderationMessageToOwner')
      : t('social:moderationMessageToReporter');

  const messageHint =
    mode.kind === 'content'
      ? t('social:moderationMessageToOwnerHint')
      : t('social:moderationMessageToReporterHint');

  async function handleConfirm() {
    setError(null);
    const trimmed = message.trim();
    if (needsMessage && trimmed.length < 8) {
      setError(t('social:moderationMessageRequired'));
      return;
    }
    await onConfirm({ message: trimmed });
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-[var(--color-overlay)]" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-[91] w-[min(100%-1.5rem,28rem)] -translate-x-1/2 -translate-y-1/2',
            'max-h-[min(90vh,40rem)] overflow-y-auto rounded-[var(--radius-lg)] border border-[var(--color-border)]',
            'bg-[var(--color-surface)] p-5 shadow-[var(--shadow-medium)] focus:outline-none sm:p-6',
          )}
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

          <Dialog.Description className="mt-2 text-sm leading-relaxed text-[var(--color-body)]">
            {description}
          </Dialog.Description>

          {needsMessage ? (
            <label className="mt-4 block text-xs font-semibold text-[var(--color-muted)]">
              {messageLabel} *
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                placeholder={messageHint}
                className="mt-1 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 py-2 text-sm font-normal text-[var(--color-ink)]"
              />
            </label>
          ) : null}

          {error ? (
            <p className="mt-3 text-sm text-[var(--color-danger)]">{error}</p>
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
            <Button
              type="button"
              variant="primary"
              disabled={confirming}
              onClick={() => void handleConfirm()}
              className={
                mode.kind === 'content' && mode.action === 'hide'
                  ? 'bg-[var(--color-danger)] hover:bg-[var(--color-danger)]/90'
                  : undefined
              }
            >
              {confirming ? t('common:loading') : t('common:confirm')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
