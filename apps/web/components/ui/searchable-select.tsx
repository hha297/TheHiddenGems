'use client';

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import * as Popover from '@radix-ui/react-popover';
import { Check, ChevronDown, Loader2, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SearchableSelectOption = {
  value: string;
  label: string;
  /** Optional secondary text (kept for search; not shown in the default row). */
  description?: string;
  /** Leading media (flag, icon). */
  leading?: ReactNode;
  /** Extra searchable text (aliases, codes). */
  keywords?: string;
  disabled?: boolean;
};

type SearchableSelectProps = {
  value: string;
  onValueChange: (value: string) => void;
  options: SearchableSelectOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  loading?: boolean;
  /** Show secondary description under option labels. Default false. */
  showDescriptions?: boolean;
  className?: string;
  triggerClassName?: string;
  id?: string;
  'aria-label'?: string;
  disabledHint?: string;
  /** Fired when an option is highlighted/hovered — useful for prefetch. */
  onOptionIntent?: (value: string) => void;
};

function matchesQuery(option: SearchableSelectOption, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = `${option.label} ${option.description ?? ''} ${option.keywords ?? ''}`.toLowerCase();
  return hay.includes(q);
}

/**
 * Searchable dropdown matching the design-system Select language.
 * Value + leading media sit on the left; chevron is pinned to the right edge.
 */
export function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder = 'Select…',
  searchPlaceholder = 'Search…',
  emptyText = 'No matches',
  disabled,
  loading,
  showDescriptions = false,
  className,
  triggerClassName,
  id,
  'aria-label': ariaLabel,
  disabledHint,
  onOptionIntent,
}: SearchableSelectProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const intentRef = useRef(onOptionIntent);
  intentRef.current = onOptionIntent;

  const selected = options.find((option) => option.value === value);

  const filtered = useMemo(
    () => options.filter((option) => matchesQuery(option, query)),
    [options, query],
  );

  useEffect(() => {
    if (!open) {
      setQuery('');
      setHighlight(0);
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setHighlight(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const option = filtered[highlight];
    if (option) intentRef.current?.(option.value);
  }, [open, highlight, filtered]);

  function choose(next: string) {
    onValueChange(next);
    setOpen(false);
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlight((prev) => Math.min(prev + 1, Math.max(filtered.length - 1, 0)));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlight((prev) => Math.max(prev - 1, 0));
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const option = filtered[highlight];
      if (option && !option.disabled) choose(option.value);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (disabled || loading) return;
        setOpen(next);
      }}
    >
      <Popover.Trigger asChild>
        <button
          type="button"
          id={id}
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-controls={listId}
          disabled={disabled || loading}
          title={disabled ? disabledHint : undefined}
          className={cn(
            'inline-flex h-11 w-full cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface)] py-2 pr-3.5 pl-3 text-left text-sm transition',
            'hover:border-[var(--color-border-strong)]',
            'focus-visible:border-[var(--color-primary)] focus-visible:shadow-[var(--focus-ring)] focus-visible:outline-none',
            'disabled:cursor-not-allowed disabled:opacity-50',
            'data-[state=open]:border-[var(--color-primary)] data-[state=open]:shadow-[var(--focus-ring)]',
            triggerClassName,
            className,
          )}
        >
          <span className="inline-flex min-w-0 flex-1 items-center gap-2">
            {loading ? (
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[var(--color-muted)]" aria-hidden />
            ) : selected?.leading ? (
              <span className="inline-flex shrink-0 items-center">{selected.leading}</span>
            ) : null}
            <span
              className={cn(
                'min-w-0 truncate font-medium leading-none',
                selected ? 'text-[var(--color-ink)]' : 'text-[var(--color-muted)]',
              )}
            >
              {selected?.label ?? placeholder}
            </span>
          </span>
          <ChevronDown
            className="mr-0.5 h-4 w-4 shrink-0 text-[var(--color-muted)] opacity-80"
            aria-hidden
          />
        </button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          className={cn(
            'z-[90] overflow-hidden',
            'w-[var(--radix-popover-trigger-width)] min-w-[var(--radix-popover-trigger-width)] max-w-[min(var(--radix-popover-trigger-width),calc(100vw-2rem))]',
            'rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-medium)]',
          )}
          onKeyDown={onKeyDown}
        >
          <div className="border-b border-[var(--color-border)] p-2">
            <label className="relative block">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--color-muted)]"
                aria-hidden
              />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-9 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-canvas)] pr-3 pl-8 text-sm text-[var(--color-ink)] outline-none placeholder:text-[var(--color-muted)] focus-visible:border-[var(--color-primary)]"
              />
            </label>
          </div>

          <ul
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            className="max-h-60 overflow-y-auto p-1.5"
          >
            {filtered.length === 0 ? (
              <li className="px-3 py-4 text-center text-sm text-[var(--color-muted)]">{emptyText}</li>
            ) : (
              filtered.map((option, index) => {
                const active = option.value === value;
                const highlighted = index === highlight;
                return (
                  <li key={option.value} role="presentation">
                    <button
                      type="button"
                      role="option"
                      aria-selected={active}
                      disabled={option.disabled}
                      className={cn(
                        'flex w-full cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] px-2.5 py-2 text-left text-sm outline-none',
                        highlighted && 'bg-[var(--color-surface-soft)]',
                        active && 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]',
                        !active && 'text-[var(--color-ink)]',
                        option.disabled && 'cursor-not-allowed opacity-50',
                      )}
                      onMouseEnter={() => {
                        setHighlight(index);
                        intentRef.current?.(option.value);
                      }}
                      onClick={() => {
                        if (!option.disabled) choose(option.value);
                      }}
                    >
                      {option.leading ? (
                        <span className="inline-flex shrink-0 items-center">{option.leading}</span>
                      ) : null}
                      <span className="min-w-0 flex-1 truncate font-medium leading-none">
                        {option.label}
                        {showDescriptions && option.description ? (
                          <span className="mt-0.5 block truncate text-xs font-normal text-[var(--color-muted)]">
                            {option.description}
                          </span>
                        ) : null}
                      </span>
                      {active ? (
                        <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.5} aria-hidden />
                      ) : null}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
