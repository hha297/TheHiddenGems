'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  ModerationActionDialog,
  type ModerationDialogMode,
} from '@/components/admin/ModerationActionDialog';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/components/ui/user-avatar';
import type { EnrichedReport } from '@/lib/admin/enrich-reports';
import {
  canHideContent,
  canRestoreContent,
  toContentVisibilityLabel,
  type ContentAction,
  type ContentVisibilityLabel,
  type ReportAction,
} from '@/lib/admin/moderation-lifecycle';
import { formatRelativeTime } from '@/lib/format-relative-time';
import { cn } from '@/lib/utils';

type Props = {
  report: EnrichedReport;
  saving: boolean;
  onContentModerated: (
    reportId: string,
    next: {
      moderationStatus: string;
      contentStatus: ContentVisibilityLabel;
    },
  ) => void;
  onReportFinalized: (reportId: string, status: string) => void;
  onError: (message: string) => void;
  onSuccess: (message: string) => void;
};

function reportStatusChipClass(status: string) {
  switch (status) {
    case 'reviewing':
      return 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]';
    case 'resolved':
      return 'bg-[var(--color-success-soft)] text-[var(--color-success)]';
    case 'dismissed':
      return 'bg-[var(--color-surface-muted)] text-[var(--color-muted)]';
    default:
      return 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]';
  }
}

function contentStatusChipClass(status: ContentVisibilityLabel) {
  switch (status) {
    case 'hidden':
    case 'deleted':
      return 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]';
    case 'pending':
      return 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]';
    case 'published':
      return 'bg-[var(--color-success-soft)] text-[var(--color-success)]';
    default:
      return 'bg-[var(--color-surface-muted)] text-[var(--color-muted)]';
  }
}

export function ModerationReportCard({
  report,
  saving,
  onContentModerated,
  onReportFinalized,
  onError,
  onSuccess,
}: Props) {
  const { t, i18n } = useTranslation(['social', 'places', 'common']);
  const { target, reporter } = report;
  const [busy, setBusy] = useState(false);
  const [dialogMode, setDialogMode] = useState<ModerationDialogMode | null>(null);
  const [localModerationStatus, setLocalModerationStatus] = useState(
    target.moderationStatus,
  );

  useEffect(() => {
    setLocalModerationStatus(target.moderationStatus);
  }, [target.moderationStatus]);

  const contentStatus = toContentVisibilityLabel(localModerationStatus);
  const showHide = canHideContent(localModerationStatus);
  const showRestore = canRestoreContent(localModerationStatus);
  const canModerateContent = ['place', 'post', 'comment'].includes(report.targetType);
  const contentMissing = target.kind === 'unknown' || contentStatus === 'deleted';

  const relative = formatRelativeTime(report.createdAt, i18n.language);
  const reasonLabel = t(`places:reportReason_${report.reason}`, {
    defaultValue: report.reason,
  });
  const typeLabel = t(`social:moderationTarget_${report.targetType}`, {
    defaultValue: report.targetType,
  });
  const ownerName =
    target.owner?.displayName?.trim() ||
    (target.owner?.username ? `@${target.owner.username}` : null);
  const reporterName =
    reporter?.displayName?.trim() ||
    (reporter?.username ? `@${reporter.username}` : t('social:moderationUnknownReporter'));

  async function runContentAction(action: ContentAction, message: string) {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/moderation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType: report.targetType,
          targetId: report.targetId,
          action,
          messageToOwner: message,
          reportId: report.id,
        }),
      });
      const json = (await res.json()) as {
        moderationStatus?: string;
        contentStatus?: ContentVisibilityLabel;
        error?: string;
      };
      if (!res.ok) throw new Error(json.error || 'moderation_failed');
      const nextStatus = json.moderationStatus ?? localModerationStatus ?? 'flagged';
      const nextLabel = json.contentStatus ?? toContentVisibilityLabel(nextStatus);
      setLocalModerationStatus(nextStatus);
      onContentModerated(report.id, {
        moderationStatus: nextStatus,
        contentStatus: nextLabel,
      });
      setDialogMode(null);
      onSuccess(
        action === 'hide'
          ? t('social:moderationHideSuccess')
          : t('social:moderationRestoreSuccess'),
      );
    } catch {
      onError(t('social:moderationUpdateError'));
    } finally {
      setBusy(false);
    }
  }

  async function runReportAction(action: ReportAction, message: string) {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/reports', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: report.id,
          action,
          messageToReporter: message || undefined,
        }),
      });
      const json = (await res.json()) as { status?: string; error?: string };
      if (!res.ok) throw new Error(json.error || 'report_failed');
      onReportFinalized(report.id, json.status ?? report.status);
      setDialogMode(null);
      onSuccess(t('social:moderationUpdateSuccess'));
    } catch {
      onError(t('social:moderationUpdateError'));
    } finally {
      setBusy(false);
    }
  }

  const disabled = saving || busy;

  return (
    <li className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="flex flex-col sm:flex-row">
        <div className="relative aspect-[16/10] w-full shrink-0 bg-[var(--color-surface-soft)] sm:aspect-auto sm:w-44 sm:self-stretch">
          {target.coverUrl && !contentMissing ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={target.coverUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full min-h-28 items-center justify-center px-4 text-center text-xs text-[var(--color-muted)] sm:min-h-full">
              {contentMissing
                ? t('social:moderationContentDeleted')
                : t('social:moderationNoImage')}
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-body)]">
                  {typeLabel}
                </span>
              </div>
              <h2 className="mt-2 truncate text-base font-semibold text-[var(--color-ink)]">
                {contentMissing ? (
                  t('social:moderationContentDeleted')
                ) : target.href ? (
                  <Link
                    href={target.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 hover:text-[var(--color-primary)]"
                  >
                    <span className="truncate">{target.title}</span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
                  </Link>
                ) : (
                  target.title
                )}
              </h2>
              {!contentMissing && target.subtitle ? (
                <p className="mt-0.5 flex items-center gap-1 text-sm text-[var(--color-muted)]">
                  {target.kind === 'place' || target.locality ? (
                    <MapPin className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden />
                  ) : null}
                  <span className="truncate">{target.subtitle}</span>
                </p>
              ) : null}
            </div>
            {relative ? (
              <time dateTime={report.createdAt} className="shrink-0 text-xs text-[var(--color-muted)]">
                {relative}
              </time>
            ) : null}
          </div>

          <div className="grid gap-2 rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] p-3 sm:grid-cols-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                {t('social:moderationReportStatusLabel')}
              </p>
              <span
                className={cn(
                  'mt-1 inline-flex rounded-[var(--radius-sm)] px-2 py-0.5 text-[11px] font-semibold capitalize',
                  reportStatusChipClass(report.status),
                )}
              >
                {t(`social:moderationReportStatus_${report.status}`, {
                  defaultValue: report.status,
                })}
              </span>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                {t('social:moderationContentStatusLabel')}
              </p>
              <span
                className={cn(
                  'mt-1 inline-flex rounded-[var(--radius-sm)] px-2 py-0.5 text-[11px] font-semibold capitalize',
                  contentStatusChipClass(contentStatus),
                )}
              >
                {t(`social:moderationContentLabel_${contentStatus}`)}
              </span>
            </div>
          </div>

          {!contentMissing && target.body ? (
            <p className="line-clamp-3 text-sm text-[var(--color-body)]">{target.body}</p>
          ) : null}

          <div className="rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 py-2">
            <p className="text-xs font-semibold text-[var(--color-muted)]">
              {t('social:moderationReportReason')}
            </p>
            <p className="mt-0.5 text-sm font-medium text-[var(--color-ink)]">{reasonLabel}</p>
            {report.details ? (
              <p className="mt-1 text-sm text-[var(--color-body)]">{report.details}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-4 text-sm">
            <div className="flex min-w-0 items-center gap-2">
              <UserAvatar name={reporterName} imageUrl={reporter?.avatarUrl} size="sm" />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                  {t('social:moderationReporter')}
                </p>
                {reporter?.username ? (
                  <Link
                    href={`/users/${reporter.username}`}
                    className="truncate text-[var(--color-ink)] hover:text-[var(--color-primary)]"
                  >
                    {reporterName}
                  </Link>
                ) : (
                  <p className="truncate text-[var(--color-ink)]">{reporterName}</p>
                )}
              </div>
            </div>
            {ownerName ? (
              <div className="flex min-w-0 items-center gap-2">
                <UserAvatar name={ownerName} imageUrl={target.owner?.avatarUrl} size="sm" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-muted)]">
                    {t('social:moderationOwner')}
                  </p>
                  {target.owner?.username ? (
                    <Link
                      href={`/users/${target.owner.username}`}
                      className="truncate text-[var(--color-ink)] hover:text-[var(--color-primary)]"
                    >
                      {ownerName}
                    </Link>
                  ) : (
                    <p className="truncate text-[var(--color-ink)]">{ownerName}</p>
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-2 border-t border-[var(--color-border)] pt-3">
            {canModerateContent && showHide ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                onClick={() => setDialogMode({ kind: 'content', action: 'hide' })}
              >
                {t('social:moderationHide')}
              </Button>
            ) : null}
            {canModerateContent && showRestore ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={disabled}
                onClick={() => setDialogMode({ kind: 'content', action: 'restore' })}
              >
                {t('social:moderationRestore')}
              </Button>
            ) : null}
            {report.status !== 'reviewing' ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={disabled}
                onClick={() => setDialogMode({ kind: 'report', action: 'reviewing' })}
              >
                {t('social:moderationPending')}
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              disabled={disabled}
              onClick={() => setDialogMode({ kind: 'report', action: 'resolved' })}
            >
              {t('social:moderationResolved')}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={disabled}
              onClick={() => setDialogMode({ kind: 'report', action: 'dismissed' })}
            >
              {t('social:moderationDismissed')}
            </Button>
          </div>
        </div>
      </div>

      <ModerationActionDialog
        open={dialogMode != null}
        onOpenChange={(open) => {
          if (!open && !busy) setDialogMode(null);
        }}
        mode={dialogMode}
        contentTitle={target.title}
        contentTypeLabel={typeLabel}
        confirming={busy}
        onConfirm={async ({ message }) => {
          if (!dialogMode) return;
          if (dialogMode.kind === 'content') {
            await runContentAction(dialogMode.action, message);
            return;
          }
          await runReportAction(dialogMode.action, message);
        }}
      />
    </li>
  );
}
