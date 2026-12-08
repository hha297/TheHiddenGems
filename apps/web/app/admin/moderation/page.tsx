'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { ModerationReportCard } from '@/components/admin/ModerationReportCard';
import { PlaceSuggestionsPanel } from '@/components/admin/PlaceSuggestionsPanel';
import { PlaceVerificationQueuePanel } from '@/components/admin/PlaceVerificationQueuePanel';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/toast';
import type { EnrichedReport } from '@/lib/admin/enrich-reports';
import {
  canHideContent,
  canRestoreContent,
} from '@/lib/admin/moderation-lifecycle';

type StatusFilter = 'all' | 'open' | 'reviewing';
type TypeFilter = 'all' | 'place' | 'post' | 'comment' | 'user';
type MainTab = 'reports' | 'suggestions' | 'verification';

function tabFromParam(value: string | null): MainTab {
  if (value === 'suggestions' || value === 'verification' || value === 'reports') {
    return value;
  }
  return 'reports';
}

export default function ModerationPage() {
  return (
    <Suspense fallback={null}>
      <ModerationPageInner />
    </Suspense>
  );
}

function ModerationPageInner() {
  const { t } = useTranslation(['social', 'places', 'common']);
  const searchParams = useSearchParams();
  const { user, ready } = useAuth();
  const { pushToast } = useToast();
  const [reports, setReports] = useState<EnrichedReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [mainTab, setMainTab] = useState<MainTab>(() =>
    tabFromParam(searchParams.get('tab')),
  );

  useEffect(() => {
    setMainTab(tabFromParam(searchParams.get('tab')));
  }, [searchParams]);

  const load = useCallback(async () => {
    setLoading(true);
    setForbidden(false);
    try {
      const params = new URLSearchParams();
      if (typeFilter !== 'all') params.set('targetType', typeFilter);
      const res = await fetch(`/api/admin/reports?${params.toString()}`);
      if (res.status === 403 || res.status === 401) {
        setForbidden(true);
        setReports([]);
        return;
      }
      if (!res.ok) throw new Error('load_failed');
      const json = (await res.json()) as { reports?: EnrichedReport[] };
      setReports(json.reports ?? []);
    } catch {
      setReports([]);
      pushToast({
        tone: 'error',
        title: t('social:moderationLoadError'),
      });
    } finally {
      setLoading(false);
    }
  }, [pushToast, t, typeFilter]);

  useEffect(() => {
    if (!ready || !user) {
      setLoading(false);
      return;
    }
    void load();
  }, [ready, user, load]);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return reports;
    return reports.filter((report) => report.status === statusFilter);
  }, [statusFilter, reports]);

  const counts = useMemo(
    () => ({
      all: reports.length,
      open: reports.filter((r) => r.status === 'open').length,
      reviewing: reports.filter((r) => r.status === 'reviewing').length,
    }),
    [reports],
  );

  const statusFilters: { id: StatusFilter; label: string; count: number }[] = [
    { id: 'all', label: t('social:moderationFilterAll'), count: counts.all },
    { id: 'open', label: t('social:moderationFilterOpen'), count: counts.open },
    {
      id: 'reviewing',
      label: t('social:moderationFilterReviewing'),
      count: counts.reviewing,
    },
  ];

  const typeFilters: { id: TypeFilter; label: string }[] = [
    { id: 'all', label: t('social:moderationFilterAll') },
    { id: 'place', label: t('social:moderationTarget_place') },
    { id: 'post', label: t('social:moderationTarget_post') },
    { id: 'comment', label: t('social:moderationTarget_comment') },
    { id: 'user', label: t('social:moderationTarget_user') },
  ];

  return (
    <>
      <SiteHeader contextLabel={t('social:moderationTitle')} />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-ink)]">
            {t('social:moderationTitle')}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            {t('social:moderationSubtitle')}
          </p>
        </div>

        {!ready ? (
          <p className="mt-6 text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
        ) : !user ? (
          <p className="mt-6 text-sm text-[var(--color-muted)]">
            {t('social:moderationUnauthorized')}
          </p>
        ) : forbidden ? (
          <p className="mt-6 text-sm text-[var(--color-danger)]">
            {t('social:moderationUnauthorized')}
          </p>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap gap-2">
              {(
                [
                  { id: 'reports' as const, label: t('social:moderationTabReports') },
                  { id: 'suggestions' as const, label: t('social:moderationTabSuggestions') },
                  {
                    id: 'verification' as const,
                    label: t('places:moderationTabVerification'),
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMainTab(tab.id)}
                  className={
                    mainTab === tab.id
                      ? 'rounded-[var(--radius-sm)] bg-[var(--color-ink)] px-3 py-1.5 text-xs font-semibold text-[var(--color-canvas)]'
                      : 'rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-body)]'
                  }
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {mainTab === 'suggestions' ? (
              <div className="mt-6">
                <PlaceSuggestionsPanel />
              </div>
            ) : mainTab === 'verification' ? (
              <div className="mt-6">
                <PlaceVerificationQueuePanel />
              </div>
            ) : loading ? (
          <p className="mt-6 text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap gap-2">
              {statusFilters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={
                    statusFilter === item.id
                      ? 'rounded-[var(--radius-sm)] bg-[var(--color-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--color-on-primary)]'
                      : 'rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-body)] hover:bg-[var(--color-surface-muted)]'
                  }
                >
                  {item.label} ({item.count})
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {typeFilters.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTypeFilter(item.id)}
                  className={
                    typeFilter === item.id
                      ? 'rounded-[var(--radius-sm)] border border-[var(--color-primary)] bg-[var(--color-primary-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-primary)]'
                      : 'rounded-[var(--radius-sm)] border border-transparent bg-[var(--color-surface-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-body)] hover:bg-[var(--color-surface-muted)]'
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>

            {filtered.length === 0 ? (
              <p className="mt-8 text-sm text-[var(--color-muted)]">
                {t('social:moderationEmpty')}
              </p>
            ) : (
              <ul className="mt-6 space-y-4">
                {filtered.map((report) => (
                  <ModerationReportCard
                    key={report.id}
                    report={report}
                    saving={savingId === report.id}
                    onContentModerated={(reportId, next) => {
                      setReports((prev) =>
                        prev.map((row) => {
                          if (row.id !== reportId) return row;
                          const moderationStatus = next.moderationStatus;
                          return {
                            ...row,
                            target: {
                              ...row.target,
                              moderationStatus,
                              contentStatus: next.contentStatus,
                              canHide: canHideContent(moderationStatus),
                              canRestore: canRestoreContent(moderationStatus),
                            },
                          };
                        }),
                      );
                    }}
                    onReportFinalized={(reportId, status) => {
                      setSavingId(null);
                      if (status === 'resolved' || status === 'dismissed') {
                        setReports((prev) => prev.filter((row) => row.id !== reportId));
                        return;
                      }
                      setReports((prev) =>
                        prev.map((row) =>
                          row.id === reportId ? { ...row, status } : row,
                        ),
                      );
                    }}
                    onError={(message) =>
                      pushToast({ tone: 'error', title: message })
                    }
                    onSuccess={(message) =>
                      pushToast({ tone: 'success', title: message })
                    }
                  />
                ))}
              </ul>
            )}
          </>
            )}
          </>
        )}
      </main>
    </>
  );
}
