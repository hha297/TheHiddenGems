'use client';

import { useTranslation } from 'react-i18next';
import { LayoutGrid, Map as MapIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

type ViewModeToggleProps = {
  viewMode: 'map' | 'list';
  onViewModeChange: (mode: 'map' | 'list') => void;
  className?: string;
};

export function ViewModeToggle({ viewMode, onViewModeChange, className }: ViewModeToggleProps) {
  const { t } = useTranslation('common');

  return (
    <div
      className={cn(
        'pointer-events-auto inline-flex items-center gap-0.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-[var(--shadow-medium)]',
        className,
      )}
      role="group"
      aria-label={t('map')}
    >
      <button
        type="button"
        aria-label={t('map')}
        aria-pressed={viewMode === 'map'}
        onClick={() => onViewModeChange('map')}
        className={cn(
          'inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] transition',
          viewMode === 'map'
            ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
            : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]',
        )}
      >
        <MapIcon className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label={t('list')}
        aria-pressed={viewMode === 'list'}
        onClick={() => onViewModeChange('list')}
        className={cn(
          'inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] transition',
          viewMode === 'list'
            ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
            : 'text-[var(--color-muted)] hover:text-[var(--color-ink)]',
        )}
      >
        <LayoutGrid className="h-4 w-4" />
      </button>
    </div>
  );
}
