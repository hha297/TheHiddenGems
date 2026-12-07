'use client';

import { cn } from '@/lib/utils';

export type SettingsSectionId =
  | 'account'
  | 'security'
  | 'social'
  | 'notifications'
  | 'appearance'
  | 'map'
  | 'content'
  | 'data'
  | 'help';

type Props = {
  sections: { id: SettingsSectionId; label: string }[];
  active: SettingsSectionId;
  onSelect: (id: SettingsSectionId) => void;
};

export function SettingsNav({ sections, active, onSelect }: Props) {
  return (
    <>
      <nav
        aria-label="Settings sections"
        className="flex gap-1 overflow-x-auto pb-1 lg:hidden"
      >
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            onClick={() => onSelect(section.id)}
            className={cn(
              'shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition',
              active === section.id
                ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)]'
                : 'bg-[var(--color-surface-soft)] text-[var(--color-body)] hover:bg-[var(--color-surface-muted)]',
            )}
          >
            {section.label}
          </button>
        ))}
      </nav>

      <nav
        aria-label="Settings sections"
        className="sticky top-6 hidden w-48 shrink-0 self-start lg:block"
      >
        <ul className="space-y-0.5">
          {sections.map((section) => (
            <li key={section.id}>
              <button
                type="button"
                onClick={() => onSelect(section.id)}
                className={cn(
                  'w-full rounded-[var(--radius-sm)] px-3 py-2 text-left text-sm font-medium transition',
                  active === section.id
                    ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'text-[var(--color-body)] hover:bg-[var(--color-surface-soft)] hover:text-[var(--color-ink)]',
                )}
              >
                {section.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
