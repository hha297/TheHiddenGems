'use client';

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/components/providers/AuthProvider';

type ReportRow = {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string;
};

export default function ModerationPage() {
  const { t } = useTranslation(['social', 'common']);
  const { user, ready } = useAuth();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setForbidden(false);
    try {
      const res = await fetch('/api/admin/reports');
      if (res.status === 403 || res.status === 401) {
        setForbidden(true);
        setReports([]);
        return;
      }
      if (!res.ok) throw new Error('load_failed');
      const json = (await res.json()) as { reports?: ReportRow[] };
      setReports(json.reports ?? []);
    } catch {
      setReports([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!ready || !user) {
      setLoading(false);
      return;
    }
    void load();
  }, [ready, user, load]);

  async function updateReport(id: string, status: string) {
    setSavingId(id);
    try {
      const res = await fetch('/api/admin/reports', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status, notes: notes[id] }),
      });
      if (!res.ok) throw new Error('save_failed');
      await load();
    } finally {
      setSavingId(null);
    }
  }

  return (
    <>
      <SiteHeader contextLabel={t('social:moderationTitle')} />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-semibold text-[var(--color-ink)]">{t('social:moderationTitle')}</h1>

        {!ready ? (
          <p className="mt-6 text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
        ) : !user ? (
          <p className="mt-6 text-sm text-[var(--color-muted)]">{t('social:moderationUnauthorized')}</p>
        ) : forbidden ? (
          <p className="mt-6 text-sm text-[var(--color-danger)]">{t('social:moderationUnauthorized')}</p>
        ) : loading ? (
          <p className="mt-6 text-sm text-[var(--color-muted)]">{t('common:loading')}</p>
        ) : reports.length === 0 ? (
          <p className="mt-6 text-sm text-[var(--color-muted)]">{t('social:moderationEmpty')}</p>
        ) : (
          <ul className="mt-8 space-y-4">
            {reports.map((report) => (
              <li
                key={report.id}
                className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-[var(--color-ink)]">
                    {report.target_type} · {report.reason}
                  </p>
                  <span className="text-xs text-[var(--color-muted)]">{report.status}</span>
                </div>
                <p className="mt-1 font-mono text-xs text-[var(--color-muted)]">{report.target_id}</p>
                {report.details ? (
                  <p className="mt-2 text-sm text-[var(--color-body)]">{report.details}</p>
                ) : null}
                <label className="mt-3 block text-xs font-semibold text-[var(--color-muted)]">
                  {t('social:moderationNotes')}
                  <textarea
                    value={notes[report.id] ?? ''}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [report.id]: e.target.value }))}
                    rows={2}
                    className="mt-1 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-surface-soft)] px-3 py-2 text-sm text-[var(--color-ink)]"
                  />
                </label>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingId === report.id}
                    onClick={() => void updateReport(report.id, 'reviewing')}
                  >
                    {t('social:moderationPending')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={savingId === report.id}
                    onClick={() => void updateReport(report.id, 'resolved')}
                  >
                    {t('social:moderationResolved')}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={savingId === report.id}
                    onClick={() => void updateReport(report.id, 'dismissed')}
                  >
                    {t('social:moderationDismissed')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  );
}