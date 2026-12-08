'use client';

import { useTranslation } from 'react-i18next';
import { BadgeCheck } from 'lucide-react';
import { formatVerifiedAt } from '@/lib/place-verification';
import { cn } from '@/lib/utils';

type Props = {
  status: 'unverified' | 'verified' | 'needs_review';
  lastVerifiedAt?: string | null;
  className?: string;
};

export function PlaceVerificationBadge({ status, lastVerifiedAt, className }: Props) {
  const { t, i18n } = useTranslation(['places']);

  if (status === 'unverified') return null;

  const dateLabel = formatVerifiedAt(lastVerifiedAt, i18n.language);
  const label =
    status === 'verified'
      ? t('places:verificationVerified')
      : t('places:verificationNeedsReview');

  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-[var(--radius-sm)] px-2 py-0.5 text-xs font-medium',
        status === 'verified'
          ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
          : 'bg-[var(--color-warning-soft,rgba(180,120,20,0.12))] text-[var(--color-warning,#8a5a00)]',
        className,
      )}
      title={t('places:verificationHint')}
    >
      <BadgeCheck className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span className="truncate">
        {label}
        {status === 'verified' && dateLabel
          ? ` · ${t('places:verificationLastChecked', { date: dateLabel })}`
          : null}
      </span>
    </span>
  );
}
