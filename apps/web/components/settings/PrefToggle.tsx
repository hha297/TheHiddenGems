'use client';

import { cn } from '@/lib/utils';

type Props = {
  id: string;
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
};

export function PrefToggle({
  id,
  label,
  description,
  checked,
  disabled,
  onCheckedChange,
}: Props) {
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-4 rounded-[var(--radius-sm)] px-1 py-2',
        disabled && 'opacity-60',
      )}
    >
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-medium text-[var(--color-ink)]">
          {label}
        </label>
        {description ? (
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--color-muted)]">
            {description}
          </p>
        ) : null}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onCheckedChange(!checked)}
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors',
          'focus-visible:outline-none focus-visible:shadow-[var(--focus-ring)]',
          checked ? 'bg-[var(--color-primary)]' : 'bg-[var(--color-surface-muted)]',
          disabled && 'cursor-not-allowed',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-[var(--color-surface)] shadow transition-transform',
            checked && 'translate-x-5',
          )}
        />
      </button>
    </div>
  );
}
