'use client';

import type { LucideIcon } from 'lucide-react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SettingsSectionId } from '@/components/settings/SettingsNav';

export type SettingsHubItem = {
  id: SettingsSectionId;
  label: string;
  description: string;
  icon: LucideIcon;
};

type Props = {
  items: SettingsHubItem[];
  onSelect: (id: SettingsSectionId) => void;
};

type GroupedProps = Props & {
  title?: string;
};

export function SettingsHubList({ items, onSelect, title }: GroupedProps) {
  return (
    <div className="w-full min-w-0">
      {title ? (
        <p className="mb-2 px-0.5 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]">
          {title}
        </p>
      ) : null}
      <ul className="w-full divide-y divide-[var(--color-border)] overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelect(item.id)}
                className={cn(
                  'flex w-full min-h-12 items-start gap-3 px-3.5 py-3 text-left transition sm:items-center',
                  'hover:bg-[var(--color-surface-soft)] focus-visible:outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--color-primary)]',
                )}
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] text-[var(--color-primary)] sm:mt-0">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-[var(--color-ink)]">
                    {item.label}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-[var(--color-muted)]">
                    {item.description}
                  </span>
                </span>
                <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-[var(--color-muted)] sm:mt-0" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}