'use client';

import type { ReactNode } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useTranslation } from 'react-i18next';
import { MapPin, MessageCircleText, PenLine, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type ContributeAction = 'add-place' | 'share-experience' | 'suggest-edit';

type ContributeMenuProps = {
  onAction: (action: ContributeAction) => void;
  /** Compact icon-only trigger (mobile). */
  compact?: boolean;
  className?: string;
};

export function ContributeMenu({ onAction, compact = false, className }: ContributeMenuProps) {
  const { t } = useTranslation(['navigation', 'common']);

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button
          className={cn(
            compact
              ? 'h-11 w-11 min-h-11 shrink-0 cursor-pointer px-0'
              : 'h-10 min-h-10 shrink-0 cursor-pointer px-3.5 text-[12px]',
            className,
          )}
          aria-label={t('navigation:contribute')}
          aria-haspopup="menu"
        >
          <Plus aria-hidden strokeWidth={2.25} />
          {!compact ? (
            <span className="hidden lg:inline">{t('navigation:contribute')}</span>
          ) : null}
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={compact ? 'end' : 'start'}
          sideOffset={8}
          className="z-[70] w-[min(calc(100vw-1.5rem),20rem)] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-[var(--shadow-medium)]"
        >
          <DropdownMenu.Label className="px-2.5 pt-1.5 pb-2 text-xs font-semibold tracking-[0.08em] text-[var(--color-muted)] uppercase">
            {t('navigation:contribute')}
          </DropdownMenu.Label>

          <ContributeItem
            icon={<MapPin className="h-4 w-4" aria-hidden />}
            title={t('navigation:contributeAddPlace')}
            description={t('navigation:contributeAddPlaceHint')}
            onSelect={() => onAction('add-place')}
          />
          <ContributeItem
            icon={<MessageCircleText className="h-4 w-4" aria-hidden />}
            title={t('navigation:contributeShareExperience')}
            description={t('navigation:contributeShareExperienceHint')}
            onSelect={() => onAction('share-experience')}
          />
          <ContributeItem
            icon={<PenLine className="h-4 w-4" aria-hidden />}
            title={t('navigation:contributeSuggestEdit')}
            description={t('navigation:contributeSuggestEditHint')}
            onSelect={() => onAction('suggest-edit')}
          />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function ContributeItem({
  icon,
  title,
  description,
  onSelect,
  disabled,
  badge,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  onSelect?: () => void;
  disabled?: boolean;
  badge?: string;
}) {
  return (
    <DropdownMenu.Item
      disabled={disabled}
      onSelect={(event) => {
        if (disabled) {
          event.preventDefault();
          return;
        }
        onSelect?.();
      }}
      className={cn(
        'flex cursor-pointer items-start gap-2.5 rounded-[var(--radius-sm)] px-2.5 py-2.5 outline-none',
        disabled
          ? 'cursor-not-allowed opacity-55'
          : 'text-[var(--color-ink)] hover:bg-[var(--color-surface-soft)] data-[highlighted]:bg-[var(--color-surface-soft)]',
      )}
    >
      <span className="mt-0.5 text-[var(--color-primary)]">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[var(--color-ink)]">{title}</span>
          {badge ? (
            <span className="rounded-[var(--radius-xs)] bg-[var(--color-surface-muted)] px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[var(--color-muted)] uppercase">
              {badge}
            </span>
          ) : null}
        </span>
        <span className="mt-0.5 block text-xs leading-snug text-[var(--color-muted)]">
          {description}
        </span>
      </span>
    </DropdownMenu.Item>
  );
}
