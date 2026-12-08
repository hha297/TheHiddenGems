'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import type { AdminVerificationQueueItem } from '@/app/api/admin/place-field-verification/route';
import { COMMUNITY_CONFIRMATION_THRESHOLD } from '@/lib/place-verification-policy';
import { cn } from '@/lib/utils';

type Filter = 'needs_review' | 'unverified' | 'verified' | 'all';

function fieldLabelKey(field: string): string {
  switch (field) {
    case 'name':
      return 'places:name';
    case 'address':
      return 'places:address';
    case 'location':
      return 'places:verificationFieldLocation';
    case 'description':
      return 'places:description';
    case 'category':
      return 'places:category';
    case 'operational':
      return 'places:verificationFieldOperational';
    default:
      return field;
  }
}

function statusChipClass(status: string) {
  switch (status) {
    case 'verified':
      return 'bg-[var(--color-success-soft,rgba(40,140,80,0.14))] text-[var(--color-success,#1f7a45)]';
    case 'needs_review':
      return 'bg-[var(--color-warning-soft,rgba(180,120,20,0.12))] text-[var(--color-warning,#8a5a00)]';
    default:
      return 'bg-[var(--color-surface-muted)] text-[var(--color-muted)]';
  }
}

function statusLabel(
  status: string,
  verified: string,
  needsReview: string,
  unverified: string,
) {
  if (status === 'verified') return verified;
  if (status === 'needs_review') return needsReview;
  return unverified;
}

export function PlaceVerificationQueuePanel() {
  const { t } = useTranslation(['places', 'social', 'common']);
  const { pushToast } = useToast();
  const [filter, setFilter] = useState<Filter>('needs_review');
  const [items, setItems] = useState<AdminVerificationQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [noteByKey, setNoteByKey] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/admin/place-field-verification?filter=${encodeURIComponent(filter)}`,
      );
      if (!res.ok) throw new Error('load_failed');
      const json = (await res.json()) as { items?: AdminVerificationQueueItem[] };
      setItems(json.items ?? []);
    } catch {
      setItems([]);
      pushToast({ tone: 'error', title: t('social:moderationLoadError') });
    } finally {
      setLoading(false);
    }
  }, [filter, pushToast, t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(placeId: string, fieldKey: string, action: 'verify' | 'revoke' | 'needs_review') {
    const key = `${placeId}:${fieldKey}`;
    setBusyKey(key);
    try {
      const res = await fetch('/api/admin/place-field-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placeId,
          fieldKey,
          action,
          note: noteByKey[key]?.trim() || undefined,
        }),
      });
      if (!res.ok) throw new Error('failed');
      pushToast({ tone: 'success', title: t('common:saved') });
      await load();
    } catch {
      pushToast({ tone: 'error', title: t('social:moderationLoadError') });
    } finally {
      setBusyKey(null);
    }
  }

  const filters: { id: Filter; label: string }[] = [
    { id: 'needs_review', label: t('places:verificationNeedsReview') },
    { id: 'unverified', label: t('places:verificationUnverified') },
    { id: 'verified', label: t('places:verificationVerified') },
    { id: 'all', label: t('social:moderationFilterAll') },
  ];

  if (loading) {
    return <p className="text-sm text-[var(--color-muted)]">{t('common:loading')}</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {filters.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={
              filter === item.id
                ? 'rounded-[var(--radius-sm)] bg-[var(--color-ink)] px-3 py-1.5 text-xs font-semibold text-[var(--color-canvas)]'
                : 'rounded-[var(--radius-sm)] bg-[var(--color-surface-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--color-body)]'
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-[var(--color-muted)]">{t('places:verificationQueueEmpty')}</p>
      ) : (
        <ul className="space-y-4">
          {items.map((item) => {
            const location = [item.locality, item.region, item.countryCode]
              .filter(Boolean)
              .join(', ');
            return (
              <li
                key={item.placeId}
                className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/places/${item.slug}`}
                        className="text-sm font-semibold text-[var(--color-ink)] hover:underline"
                      >
                        {item.name}
                      </Link>
                      <span
                        className={cn(
                          'inline-flex rounded-[var(--radius-sm)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide',
                          statusChipClass(item.overallStatus),
                        )}
                      >
                        {statusLabel(
                          item.overallStatus,
                          t('places:verificationVerified'),
                          t('places:verificationNeedsReview'),
                          t('places:verificationUnverified'),
                        )}
                      </span>
                      <span className="text-[11px] text-[var(--color-muted)]">
                        risk {item.riskScore}
                      </span>
                    </div>
                    {location ? (
                      <p className="mt-1 flex items-center gap-1 text-xs text-[var(--color-muted)]">
                        <MapPin className="size-3.5" aria-hidden />
                        {location}
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-[var(--color-muted)]">
                      {t('places:verificationOutdatedReports', {
                        count: item.openOutdatedReportCount,
                      })}{' '}
                      ·{' '}
                      {t('places:verificationRecentEvents', {
                        count: item.recentEventCount,
                      })}
                    </p>
                  </div>
                  <Link
                    href={`/places/${item.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)]"
                  >
                    <ExternalLink className="size-3.5" aria-hidden />
                    Open
                  </Link>
                </div>

                <ul className="mt-3 space-y-2">
                  {item.fields.length === 0 ? (
                    <li className="text-xs text-[var(--color-muted)]">
                      No field rows yet — community confirmations will create them.
                    </li>
                  ) : (
                    item.fields.map((field) => {
                      const key = `${item.placeId}:${field.fieldKey}`;
                      const busy = busyKey === key;
                      return (
                        <li
                          key={field.fieldKey}
                          className="rounded-[var(--radius-sm)] border border-[var(--color-border)]/70 bg-[var(--color-surface-soft)]/50 px-3 py-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-medium text-[var(--color-ink)]">
                                {t(fieldLabelKey(field.fieldKey))}
                              </p>
                              <p className="text-xs text-[var(--color-muted)]">
                                {field.eligibleConfirmCount}/{COMMUNITY_CONFIRMATION_THRESHOLD}{' '}
                                confirms · {field.disagreeCount} disagree
                                {field.adminOverride
                                  ? ` · admin override: ${field.adminOverride}`
                                  : ''}
                              </p>
                            </div>
                            <span
                              className={cn(
                                'rounded-[var(--radius-sm)] px-1.5 py-0.5 text-[10px] font-semibold uppercase',
                                statusChipClass(field.status),
                              )}
                            >
                              {statusLabel(
                                field.status,
                                t('places:verificationVerified'),
                                t('places:verificationNeedsReview'),
                                t('places:verificationUnverified'),
                              )}
                            </span>
                          </div>
                          <input
                            type="text"
                            value={noteByKey[key] ?? ''}
                            onChange={(e) =>
                              setNoteByKey((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            placeholder={t('places:verificationAdminNotePlaceholder')}
                            className="mt-2 w-full rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-2 py-1.5 text-xs text-[var(--color-ink)]"
                          />
                          <div className="mt-2 flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              disabled={busy}
                              onClick={() => void act(item.placeId, field.fieldKey, 'verify')}
                            >
                              {t('places:verificationAdminVerifyField')}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => void act(item.placeId, field.fieldKey, 'revoke')}
                            >
                              {t('places:verificationAdminRevokeField')}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() =>
                                void act(item.placeId, field.fieldKey, 'needs_review')
                              }
                            >
                              {t('places:verificationNeedsReview')}
                            </Button>
                          </div>
                        </li>
                      );
                    })
                  )}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
