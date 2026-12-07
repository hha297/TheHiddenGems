'use client';

import * as React from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SelectOption = {
  value: string;
  label: string;
  icon?: LucideIcon;
};

type SelectProps = {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  id?: string;
  name?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
};

/**
 * Styled select — replaces native `<select>` so menus match the design system.
 */
export function Select({
  value,
  onValueChange,
  options,
  placeholder,
  disabled,
  className,
  triggerClassName,
  id,
  name,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
}: SelectProps) {
  const selected = options.find((option) => option.value === value);
  const SelectedIcon = selected?.icon;

  return (
    <SelectPrimitive.Root
      value={value || undefined}
      onValueChange={onValueChange}
      disabled={disabled}
      name={name}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        className={cn(
          'inline-flex h-11 w-full cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] py-2 pr-3.5 pl-3 text-left text-sm text-[var(--color-ink)] transition',
          'hover:border-[var(--color-border-strong)]',
          'focus:border-[var(--color-primary)] focus:shadow-[var(--focus-ring)] focus:outline-none',
          'data-[placeholder]:text-[var(--color-muted)]',
          'disabled:cursor-not-allowed disabled:opacity-50',
          'aria-[invalid=true]:border-[var(--color-danger)]',
          triggerClassName,
          className,
        )}
      >
        <span className="inline-flex min-w-0 flex-1 items-center gap-2">
          {SelectedIcon ? (
            <SelectedIcon className="h-4 w-4 shrink-0 text-[var(--color-primary)]" aria-hidden />
          ) : null}
          <SelectPrimitive.Value placeholder={placeholder} className="min-w-0 truncate" />
        </span>
        <SelectPrimitive.Icon asChild>
          <ChevronDown
            className="mr-0.5 h-4 w-4 shrink-0 text-[var(--color-muted)] opacity-80"
            aria-hidden
          />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          side="bottom"
          align="start"
          sideOffset={4}
          collisionPadding={8}
          className={cn(
            'z-[100] max-h-[min(18rem,var(--radix-select-content-available-height))] overflow-hidden',
            'w-[var(--radix-select-trigger-width)] min-w-[var(--radix-select-trigger-width)] max-w-[var(--radix-select-trigger-width)]',
            'rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-[var(--shadow-medium)]',
          )}
        >
          <SelectPrimitive.Viewport className="flex w-full flex-col gap-0.5">
            {options.map((option) => {
              const Icon = option.icon;
              return (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  className={cn(
                    'relative flex w-full cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] py-2 pr-3 pl-8 text-sm text-[var(--color-ink)] outline-none select-none',
                    'data-[highlighted]:bg-[var(--color-surface-soft)] data-[highlighted]:text-[var(--color-primary)]',
                    'data-[state=checked]:bg-[var(--color-primary-soft)] data-[state=checked]:font-medium data-[state=checked]:text-[var(--color-primary)]',
                  )}
                >
                  <span className="absolute top-1/2 left-2.5 flex h-4 w-4 -translate-y-1/2 items-center justify-center">
                    <SelectPrimitive.ItemIndicator>
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden />
                    </SelectPrimitive.ItemIndicator>
                  </span>
                  {Icon ? <Icon className="h-4 w-4 shrink-0 opacity-80" aria-hidden /> : null}
                  <SelectPrimitive.ItemText className="min-w-0 flex-1 truncate whitespace-nowrap">
                    {option.label}
                  </SelectPrimitive.ItemText>
                </SelectPrimitive.Item>
              );
            })}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
