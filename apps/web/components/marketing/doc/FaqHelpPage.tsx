'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FaqContent } from '@/content/public/types';
import { PublicPageLayout } from '@/components/marketing/PublicPageLayout';
import { useScrollSpy } from '@/lib/useScrollSpy';
import { cn } from '@/lib/utils';

type FaqHelpPageProps = {
  content: FaqContent;
  translationNotice?: string | null;
};

export function FaqHelpPage({ content, translationNotice }: FaqHelpPageProps) {
  const { t } = useTranslation(['marketing']);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return content.categories
      .map((category) => ({
        ...category,
        items: category.items.filter((item) => {
          if (!q) return true;
          const hay = `${item.question} ${item.answer.join(' ')}`.toLowerCase();
          return hay.includes(q);
        }),
      }))
      .filter((c) => c.items.length > 0);
  }, [content.categories, query]);

  const spyIds = useMemo(() => filtered.map((c) => c.id), [filtered]);
  const activeId = useScrollSpy(spyIds);
  const visibleIdSet = useMemo(() => new Set(spyIds), [spyIds]);

  return (
    <PublicPageLayout>
      <div className="border-b border-[var(--color-border)]/70 bg-[var(--color-surface)]">
        <div className="mx-auto max-w-[var(--max-width-content,1600px)] px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          <nav aria-label="Breadcrumb" className="text-xs text-[var(--color-muted)]">
            <Link href="/" className="hover:text-[var(--color-primary)]">
              {t('marketing:navExplore')}
            </Link>
            <span className="mx-2" aria-hidden>
              /
            </span>
            <span className="text-[var(--color-body)]">{content.title}</span>
          </nav>
          <p className="mt-4 text-xs font-semibold tracking-[0.1em] text-[var(--color-primary)] uppercase">
            {content.eyebrow}
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl">
            {content.title}
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-[var(--color-body)]">
            {content.intro}
          </p>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--color-muted)]">
            {content.updated ? <span>{content.updated}</span> : null}
            {content.version ? <span>{content.version}</span> : null}
          </div>
          {translationNotice ? (
            <p className="mt-4 rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] px-3 py-2 text-sm text-[var(--color-body)]">
              {translationNotice}
            </p>
          ) : null}
          <label className="mt-6 block max-w-xl">
            <span className="sr-only">{content.searchPlaceholder}</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={content.searchPlaceholder}
              className="h-11 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] outline-none focus:border-[var(--color-border-strong)] focus:shadow-[var(--focus-ring)]"
            />
          </label>
        </div>
      </div>

      <div className="mx-auto grid max-w-[var(--max-width-content,1600px)] gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(240px,300px)_minmax(0,1fr)] lg:gap-16 lg:px-8 lg:py-14">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-[var(--color-muted)] uppercase">
            {t('marketing:helpTopics')}
          </p>
          <nav aria-label={t('marketing:helpTopics')} className="hidden lg:block">
            <ul className="space-y-0.5 border-l border-[var(--color-border)]">
              {content.categories.map((c) => {
                const visible = !query.trim() || visibleIdSet.has(c.id);
                return (
                  <li key={c.id}>
                    <a
                      href={`#${c.id}`}
                      aria-current={activeId === c.id ? 'true' : undefined}
                      className={cn(
                        'block border-l-2 py-1.5 pl-3 text-sm transition',
                        !visible && 'pointer-events-none opacity-40',
                        activeId === c.id
                          ? '-ml-px border-[var(--color-primary)] font-semibold text-[var(--color-primary)]'
                          : 'border-transparent text-[var(--color-body)] hover:text-[var(--color-ink)]',
                      )}
                    >
                      {c.title}
                    </a>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="flex flex-wrap gap-2 lg:hidden">
            {content.categories.map((c) => (
              <a
                key={c.id}
                href={`#${c.id}`}
                className={cn(
                  'rounded-[var(--radius-sm)] px-3 py-2 text-sm transition',
                  activeId === c.id
                    ? 'bg-[var(--color-primary-soft)] font-semibold text-[var(--color-primary)]'
                    : 'bg-[var(--color-surface-soft)] text-[var(--color-body)]',
                )}
              >
                {c.title}
              </a>
            ))}
          </div>
        </aside>

        <div className="min-w-0 max-w-[54rem] space-y-10">
          {filtered.length === 0 ? (
            <p className="text-base text-[var(--color-muted)]">{content.emptySearch}</p>
          ) : (
            filtered.map((category) => (
              <section key={category.id} id={category.id} className="scroll-mt-28">
                <h2 className="text-xl font-bold text-[var(--color-ink)]">{category.title}</h2>
                <div className="mt-4 divide-y divide-[var(--color-border)] border-y border-[var(--color-border)]">
                  {category.items.map((item) => {
                    const open = openId === item.id;
                    return (
                      <div key={item.id}>
                        <h3>
                          <button
                            type="button"
                            aria-expanded={open}
                            className="flex w-full items-start justify-between gap-4 py-4 text-left text-base font-semibold text-[var(--color-ink)]"
                            onClick={() => setOpenId(open ? null : item.id)}
                          >
                            <span>{item.question}</span>
                            <span aria-hidden className="text-[var(--color-muted)]">
                              {open ? '−' : '+'}
                            </span>
                          </button>
                        </h3>
                        {open ? (
                          <div className="space-y-3 pb-4 text-sm leading-relaxed text-[var(--color-body)]">
                            {item.answer.map((p) => (
                              <p key={p}>{p}</p>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}

        </div>
      </div>
    </PublicPageLayout>
  );
}
