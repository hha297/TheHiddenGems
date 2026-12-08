'use client';

import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { submitReport } from '@/lib/place-detail';
import { cn } from '@/lib/utils';

const REASONS = [
  'spam',
  'inappropriate',
  'misleading',
  'privacy',
  'outdated_closed',
  'outdated_address',
  'outdated_location',
  'outdated_description',
  'outdated_category',
  'outdated_other',
  'other',
] as const;

type ReportDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetType: 'place' | 'post' | 'comment' | 'user';
  targetId: string;
  onSubmitted?: () => void;
};

export function ReportDialog({
  open,
  onOpenChange,
  targetType,
  targetId,
  onSubmitted,
}: ReportDialogProps) {
  const { t } = useTranslation(['places', 'common']);
  const [reason, setReason] = useState<(typeof REASONS)[number]>('spam');
  const [details, setDetails] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    setPending(true);
    setError(null);
    try {
      await submitReport({
        targetType,
        targetId,
        reason,
        details,
      });
      onOpenChange(false);
      setDetails('');
      onSubmitted?.();
    } catch (err) {
      setError(
        err instanceof Error && err.message === 'report_target_not_reportable'
          ? t('places:reportNotAllowed')
          : err instanceof Error && err.message === 'report_duplicate'
            ? t('places:reportDuplicate', {
                defaultValue: 'You already reported this issue. We updated your report.',
              })
            : t('places:reportFailed'),
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-[var(--color-overlay)]" />
        <Dialog.Content
          className={cn(
            'fixed top-1/2 left-1/2 z-[81] w-[min(100%-1.5rem,26rem)] max-h-[min(90dvh,40rem)] -translate-x-1/2 -translate-y-1/2 overflow-y-auto',
            'rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]',
            'p-4 shadow-[var(--shadow-medium)] focus:outline-none sm:p-6',
          )}
        >
          <div className="mb-1 flex items-start justify-between gap-3">
            <Dialog.Title className="text-base font-semibold text-[var(--color-ink)]">
              {t('places:reportTitle')}
            </Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={t('common:close')} className="h-9 w-9">
                <X className="h-4 w-4" />
              </Button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="mt-2 text-sm text-[var(--color-body)]">
            {t('places:reportDescription')}
          </Dialog.Description>

          <fieldset className="mt-4 space-y-2">
            <legend className="sr-only">{t('places:reportReason')}</legend>
            {REASONS.map((value) => (
              <label
                key={value}
                className="flex cursor-pointer items-center gap-2 text-sm text-[var(--color-ink)]"
              >
                <input
                  type="radio"
                  name="report-reason"
                  value={value}
                  checked={reason === value}
                  onChange={() => setReason(value)}
                  className="accent-[var(--color-primary)]"
                />
                {t(`places:reportReason_${value}`)}
              </label>
            ))}
          </fieldset>

          <label className="mt-4 block text-sm font-medium text-[var(--color-ink)]">
            {t('places:reportDetails')}
            <textarea
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              rows={3}
              className="mt-1.5 w-full resize-y rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-border-strong)]"
              placeholder={t('places:reportDetailsPlaceholder')}
            />
          </label>

          {error ? <p className="mt-2 text-sm text-[var(--color-danger)]">{error}</p> : null}

          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
              {t('common:cancel')}
            </Button>
            <Button onClick={() => void handleSubmit()} disabled={pending}>
              {pending ? t('common:loading') : t('places:submitReport')}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
