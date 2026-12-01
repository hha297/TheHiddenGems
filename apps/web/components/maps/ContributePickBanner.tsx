'use client';

import { useTranslation } from 'react-i18next';
import { MapPinned, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

type ContributePickBannerProps = {
  onCancel: () => void;
};

export function ContributePickBanner({ onCancel }: ContributePickBannerProps) {
  const { t } = useTranslation(['navigation', 'common']);

  return (
    <div className="pointer-events-none absolute top-3 right-3 left-3 z-[35] md:top-4 md:right-20 md:left-4">
      <div className="pointer-events-auto mx-auto flex w-fit max-w-full items-start gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]/95 px-3.5 py-3 shadow-[var(--shadow-medium)] backdrop-blur-sm">
        <MapPinned className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[var(--color-ink)]">
            {t('navigation:contributePickLocationTitle')}
          </p>
          <p className="mt-0.5 text-xs leading-snug text-[var(--color-muted)]">
            {t('navigation:contributePickLocationBody')}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t('common:cancel')}
          onClick={onCancel}
          className="h-8 w-8 min-h-8 shrink-0"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
