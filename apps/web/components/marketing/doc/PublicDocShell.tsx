'use client';

import Link from 'next/link';
import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { PublicDocContent } from '@/content/public/types';
import { PublicPageLayout } from '@/components/marketing/PublicPageLayout';
import { DocBlocks } from '@/components/marketing/doc/DocBlocks';
import { useScrollSpy } from '@/lib/useScrollSpy';
import { cn } from '@/lib/utils';

type PublicDocShellProps = {
  content: PublicDocContent;
  /** Show canonical-language notice for non-English locales. */
  translationNotice?: string | null;
  children?: ReactNode;
};

export function PublicDocShell({ content, translationNotice, children }: PublicDocShellProps) {
  const { t } = useTranslation(['marketing', 'common']);

  const toc = useMemo(
    () =>
      content.sections.map((s) => ({
        id: s.id,
        title: s.tocTitle ?? s.title,
      })),
    [content.sections],
  );
  const sectionIds = useMemo(() => toc.map((item) => item.id), [toc]);
  const activeId = useScrollSpy(sectionIds);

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
          <h1 className="mt-3 max-w-4xl text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl">
            {content.title}
          </h1>
          <p className="mt-4 max-w-3xl text-lg leading-relaxed text-[var(--color-body)]">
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
          {/*
            Developer-only: content.unresolvedNote / incomplete-address banners are
            intentionally not rendered for end users. Track gaps in
            apps/web/config/site-public-info.ts (notices + listMissingPublicInfoFields).
          */}
        </div>
      </div>

      <div className="mx-auto grid max-w-[var(--max-width-content,1600px)] gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(240px,300px)_minmax(0,1fr)] lg:gap-16 lg:px-8 lg:py-14">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-[var(--color-muted)] uppercase">
            {t('marketing:onThisPage')}
          </p>
          <nav aria-label={t('marketing:onThisPage')} className="hidden lg:block">
            <ul className="space-y-0.5 border-l border-[var(--color-border)]">
              {toc.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    aria-current={activeId === item.id ? 'true' : undefined}
                    className={cn(
                      'block border-l-2 py-1.5 pl-3 text-sm leading-snug transition',
                      activeId === item.id
                        ? '-ml-px border-[var(--color-primary)] font-semibold text-[var(--color-primary)]'
                        : 'border-transparent text-[var(--color-body)] hover:text-[var(--color-ink)]',
                    )}
                  >
                    {item.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <details className="lg:hidden">
            <summary className="cursor-pointer text-sm font-semibold text-[var(--color-ink)]">
              {t('marketing:onThisPage')}
            </summary>
            <ul className="mt-3 space-y-2">
              {toc.map((item) => (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    aria-current={activeId === item.id ? 'true' : undefined}
                    className={cn(
                      'text-sm',
                      activeId === item.id
                        ? 'font-semibold text-[var(--color-primary)]'
                        : 'text-[var(--color-body)] hover:text-[var(--color-primary)]',
                    )}
                  >
                    {item.title}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        </aside>

        <article className="min-w-0 max-w-[54rem]">
          {content.sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-28 border-b border-[var(--color-border)]/50 py-10 first:pt-0 last:border-b-0"
            >
              <h2 className="text-xl font-bold tracking-tight text-[var(--color-ink)] sm:text-2xl">
                {section.title}
              </h2>
              <div className="mt-5 space-y-4">
                <DocBlocks blocks={section.blocks} />
              </div>
            </section>
          ))}

          {children}
        </article>
      </div>
    </PublicPageLayout>
  );
}
