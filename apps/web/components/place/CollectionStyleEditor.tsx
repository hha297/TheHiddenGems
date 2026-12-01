'use client';

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Search } from 'lucide-react';
import {
  COLLECTION_COLOR_KEYS,
  COLLECTION_COLORS,
  COLLECTION_ICON_CATEGORIES,
  iconsForCategory,
  resolveCollectionColor,
  resolveCollectionForeground,
  resolveCollectionIcon,
  type CollectionColorKey,
  type CollectionIconCategoryId,
  type CollectionIconKey,
} from '@/lib/collection-style';
import { cn } from '@/lib/utils';

export type CollectionStyleValue = {
  name: string;
  iconKey: CollectionIconKey;
  colorKey: CollectionColorKey;
};

type CollectionStyleEditorProps = {
  value: CollectionStyleValue;
  onChange: (next: CollectionStyleValue) => void;
  nameDisabled?: boolean;
  namePlaceholder?: string;
  onNameKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
};

export function CollectionStyleEditor({
  value,
  onChange,
  nameDisabled,
  namePlaceholder,
  onNameKeyDown,
}: CollectionStyleEditorProps) {
  const { t } = useTranslation(['places', 'common']);
  const [query, setQuery] = useState('');
  const [categoryId, setCategoryId] = useState<CollectionIconCategoryId>('all');

  const PreviewIcon = resolveCollectionIcon(value.iconKey);
  const previewBg = resolveCollectionColor(value.colorKey);
  const previewFg = resolveCollectionForeground(value.colorKey);
  const previewName = value.name.trim() || t('places:newCollectionPlaceholder');

  const visibleIcons = useMemo(() => {
    const q = query.trim().toLowerCase();
    const source = iconsForCategory(categoryId);
    if (!q) return source;
    return source.filter((key) => key.includes(q));
  }, [categoryId, query]);

  return (
    <div className="space-y-3">
      <div
        className="flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-3"
        style={{ backgroundColor: `${previewBg}22` }}
      >
        <span
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[0.7rem] shadow-[var(--shadow-low)]"
          style={{ backgroundColor: previewBg, color: previewFg }}
          aria-hidden
        >
          <PreviewIcon className="h-5 w-5" strokeWidth={2.25} />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-muted)] uppercase">
            {t('places:collectionPreview')}
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-[var(--color-ink)]">{previewName}</p>
        </div>
      </div>

      <input
        id="collection-style-name"
        value={value.name}
        onChange={(e) => onChange({ ...value, name: e.target.value })}
        placeholder={namePlaceholder}
        maxLength={80}
        disabled={nameDisabled}
        onKeyDown={onNameKeyDown}
        className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5 text-sm outline-none focus:border-[var(--color-border-strong)] disabled:opacity-60"
      />

      <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-soft)] p-3 sm:p-4">
        <div className="space-y-2.5">
          <p className="text-[11px] font-semibold tracking-wide text-[var(--color-muted)] uppercase">
            {t('places:collectionIcon')}
          </p>

          <div
            className="inline-flex w-full gap-0.5 overflow-x-auto rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] p-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="tablist"
            aria-label={t('places:collectionIcon')}
          >
            {COLLECTION_ICON_CATEGORIES.map((category) => {
              const TabIcon = resolveCollectionIcon(category.tabIcon);
              const active = categoryId === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  title={t(`places:collectionIconCategory.${category.id}`)}
                  aria-label={t(`places:collectionIconCategory.${category.id}`)}
                  onClick={() => setCategoryId(category.id)}
                  className={cn(
                    'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition',
                    active
                      ? 'bg-[var(--color-primary)] text-[var(--color-on-primary)] shadow-[var(--shadow-low)]'
                      : 'text-[var(--color-body)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]',
                  )}
                >
                  <TabIcon className="h-4 w-4" />
                </button>
              );
            })}
          </div>

          <label className="relative block">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-muted)]"
              aria-hidden
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('places:searchIcons')}
              className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] py-2.5 pr-3 pl-10 text-sm outline-none focus:border-[var(--color-border-strong)]"
            />
          </label>

          <div className="h-48 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 sm:h-56">
            {visibleIcons.length === 0 ? (
              <p className="px-1 py-8 text-center text-xs text-[var(--color-muted)]">
                {t('places:noIconsFound')}
              </p>
            ) : (
              <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-10 md:grid-cols-12">
                {visibleIcons.map((key) => {
                  const Icon = resolveCollectionIcon(key);
                  const active = value.iconKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      title={key}
                      aria-label={key}
                      aria-pressed={active}
                      onClick={() => onChange({ ...value, iconKey: key })}
                      className={cn(
                        'inline-flex h-11 w-11 items-center justify-center rounded-[0.55rem] border transition',
                        active
                          ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                          : 'border-transparent text-[var(--color-body)] hover:border-[var(--color-border)] hover:bg-[var(--color-surface-soft)]',
                      )}
                    >
                      <Icon className="h-5 w-5" strokeWidth={2} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2.5 border-t border-[var(--color-border)] pt-3">
          <p className="text-[11px] font-semibold tracking-wide text-[var(--color-muted)] uppercase">
            {t('places:collectionColor')}
          </p>
          <div className="flex flex-wrap gap-2">
            {COLLECTION_COLOR_KEYS.map((key) => {
              const active = value.colorKey === key;
              const bg = COLLECTION_COLORS[key];
              const fg = resolveCollectionForeground(key);
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={key}
                  aria-pressed={active}
                  onClick={() => onChange({ ...value, colorKey: key })}
                  className={cn(
                    'inline-flex h-8 w-8 items-center justify-center rounded-full border-2 transition',
                    active ? 'border-[var(--color-ink)]' : 'border-[var(--color-border)]',
                    (key === 'white' || key === 'cream') && 'shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08)]',
                  )}
                  style={{ backgroundColor: bg }}
                >
                  {active ? <Check className="h-3.5 w-3.5" style={{ color: fg }} strokeWidth={3} /> : null}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
